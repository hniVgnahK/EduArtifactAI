"""Exercise real HTTP + WebSocket gameplay against the disposable verification runtime."""
import argparse
import asyncio
import json
import logging
from pathlib import Path
import random
import time
import uuid
from datetime import datetime
from typing import Any

import httpx
from websockets.asyncio.client import connect, ClientConnection
from verification_runtime import INFO, sql, quoted

LOGGER = logging.getLogger(__name__)


def percentile(values: list[float], ratio: float) -> float:
    return sorted(values)[min(len(values) - 1, int(len(values) * ratio))] if values else 0


async def run(count: int, duration: int, output: Path) -> dict[str, Any]:
    info = json.loads(INFO.read_text(encoding='utf-8'))
    token = info['teacherToken']
    timings: list[float] = []
    event_timings: list[float] = []
    failures: list[dict[str, Any]] = []
    sent_at: dict[str, float] = {}
    score_events = 0
    answers = 0
    retries = 0
    deadline = time.monotonic() + duration
    started = time.time()
    rounds = 0
    report: dict[str, Any] = {}
    artifact = str(uuid.uuid4())
    content = {'questions': [{'question': f'Protocol question {index + 1}: select TCP', 'options': ['TCP', 'UDP', 'DNS', 'IP'], 'answer_index': 0} for index in range(50)], 'timePerQuestion': 5}
    original = info['artifacts']['SPEED_QUIZ']
    schema = info['schema']
    if not __import__('re').fullmatch(r'edu_verify_[a-f0-9]{32}', schema):
        raise ValueError('Load tests may only use the disposable verification schema')
    sql(f"INSERT INTO {schema}.game_artifacts(id,title,artifact_type,content_json,lecture_id,archived,created_at) SELECT {quoted(artifact)}::uuid,'Load test','SPEED_QUIZ',{quoted(json.dumps(content))},lecture_id,false,NOW() FROM {schema}.game_artifacts WHERE id={quoted(original)}::uuid")

    def checkpoint(finished: bool) -> None:
        report.update(players=count, requestedDurationSeconds=duration, elapsedSeconds=round(time.time() - started, 2), rounds=rounds, answers=answers, replayChecks=retries, scoreEvents=score_events, failures=failures[:20], failureCount=len(failures), p95SubmitMs=round(percentile(timings, 0.95), 2), p95BroadcastMs=round(percentile(event_timings, 0.95), 2), finished=finished)
        report['accepted'] = finished and answers > 0 and not failures and report['p95SubmitMs'] < 1000 and report['p95BroadcastMs'] < 2000
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2), encoding='utf-8')

    async with httpx.AsyncClient(base_url='http://127.0.0.1:18080/api', timeout=15, trust_env=False, limits=httpx.Limits(max_connections=220, max_keepalive_connections=150)) as client:
        async def request(method: str, path: str, body: object = None, guest: str | None = None, host: bool = False) -> dict[str, Any]:
            headers = {'Authorization': 'Bearer ' + token} if host else {'X-Participant-Token': guest} if guest else {}
            response = await client.request(method, path, json=body, headers=headers)
            response.raise_for_status()
            return response.json()['data']

        async def consume(socket: ClientConnection, host: bool) -> None:
            nonlocal score_events
            async for raw in socket:
                event = json.loads(raw)
                if host and event.get('eventType') == 'score_update':
                    score_events += 1
                    sent = sent_at.get(event.get('data', {}).get('participantId', ''))
                    if sent is not None:
                        event_timings.append((time.monotonic() - sent) * 1000)

        async def play(code: str, player: dict[str, str]) -> None:
            nonlocal answers, retries
            participant = player['participantId']
            guest = player['participantToken']
            async with connect('ws://127.0.0.1:18080/ws/game', origin='http://localhost:15173', max_queue=256) as socket:
                await socket.send(json.dumps({'action': 'subscribe', 'roomCode': code, 'participantId': participant, 'participantToken': guest}))
                reader = asyncio.create_task(consume(socket, False))
                try:
                    while time.monotonic() < deadline:
                        state = await request('GET', f'/rooms/participants/{participant}/state', guest=guest)
                        if state['completed'] or state['roomStatus'] != 'PLAYING':
                            return
                        if not state['content'].get('question'):
                            await asyncio.sleep(0.25)
                            continue
                        await asyncio.sleep(random.uniform(0.05, 0.15))
                        payload = {'submissionId': str(uuid.uuid4()), 'questionIndex': state['currentIndex'], 'selectedAnswer': 0}
                        before = time.monotonic()
                        sent_at[participant] = before
                        result = await request('POST', f'/rooms/participants/{participant}/answers', payload, guest)
                        timings.append((time.monotonic() - before) * 1000)
                        answers += 1
                        if state['currentIndex'] % 10 == 0:
                            duplicate = await request('POST', f'/rooms/participants/{participant}/answers', payload, guest)
                            if duplicate != result:
                                failures.append({'kind': 'non_idempotent_submission'})
                            retries += 1
                        await asyncio.sleep(0.2)
                finally:
                    reader.cancel()
                    await asyncio.gather(reader, return_exceptions=True)

        async def heartbeat() -> None:
            while time.monotonic() < deadline:
                await asyncio.sleep(30)
                checkpoint(False)
                LOGGER.info('players=%d elapsed=%.0fs answers=%d errors=%d p95=%.1fms', count, time.time() - started, answers, len(failures), percentile(timings, 0.95))

        heartbeat_task = asyncio.create_task(heartbeat())
        try:
            while time.monotonic() < deadline:
                room = await request('POST', '/rooms', {'artifactId': artifact, 'maxPlayers': count, 'timeLimitSeconds': 600}, host=True)
                code = room['roomCode']
                players = await asyncio.gather(*(request('POST', f'/rooms/{code}/join', {'playerName': f'Load student {index + 1}'}) for index in range(count)))
                async with connect('ws://127.0.0.1:18080/ws/game', origin='http://localhost:15173', max_queue=2048) as socket:
                    await socket.send(json.dumps({'action': 'subscribe', 'roomCode': code, 'authToken': token}))
                    reader = asyncio.create_task(consume(socket, True))
                    await request('POST', f'/rooms/{code}/start', host=True)
                    results = await asyncio.gather(*(play(code, player) for player in players), return_exceptions=True)
                    for result in results:
                        if isinstance(result, Exception):
                            failures.append({'kind': type(result).__name__})
                    await request('POST', f'/rooms/{code}/end', host=True)
                    reader.cancel()
                    await asyncio.gather(reader, return_exceptions=True)
                rounds += 1
                checkpoint(False)
        finally:
            heartbeat_task.cancel()
            await asyncio.gather(heartbeat_task, return_exceptions=True)
        checkpoint(True)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--players', type=int, choices=[50, 100], required=True)
    parser.add_argument('--duration', type=int, default=900)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO)
    logging.getLogger('httpx').setLevel(logging.WARNING)
    result = asyncio.run(run(args.players, args.duration, args.output))
    LOGGER.info('Completed accepted=%s answers=%s failures=%s', result['accepted'], result['answers'], result['failureCount'])
