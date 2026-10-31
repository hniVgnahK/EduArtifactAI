"""Verify persisted crossword drafts and deadlines across a Java service restart."""
import argparse
import json
import logging
from pathlib import Path
import uuid
import httpx
from verification_runtime import INFO, ROOT, sql, quoted

LOGGER=logging.getLogger(__name__)
FIXTURE=ROOT/'edu_minigame/target/verification/restart.json'


def prepare() -> None:
    info=json.loads(INFO.read_text(encoding='utf-8'))
    headers={'Authorization':'Bearer '+info['teacherToken']}
    with httpx.Client(base_url='http://127.0.0.1:18080/api',timeout=20,trust_env=False) as client:
        room=client.post('/rooms',headers=headers,json={'artifactId':info['artifacts']['CROSSWORD'],'maxPlayers':30,'timeLimitSeconds':120}).json()['data']
        code=room['roomCode']
        player=client.post(f'/rooms/{code}/join',json={'playerName':'Restart student'}).json()['data']
        client.post(f'/rooms/{code}/start',headers=headers).raise_for_status()
        guest={'X-Participant-Token':player['participantToken']}
        client.get(f"/rooms/participants/{player['participantId']}/state",headers=guest).raise_for_status()
        cells={f'5:{2+i}':letter for i,letter in enumerate('PYTHON')}
        cells.update({f'{5+i}:4':letter for i,letter in enumerate('TOAN') if i>0})
        client.put(f"/rooms/participants/{player['participantId']}/draft",headers=guest,json={'submissionId':str(uuid.uuid4()),'cells':cells}).raise_for_status()
    schema=info['schema']
    sql(f"UPDATE {schema}.game_rooms SET deadline=NOW()+INTERVAL '10 seconds' WHERE room_code={quoted(code)}; UPDATE {schema}.participant_scores SET deadline=(SELECT deadline FROM {schema}.game_rooms WHERE room_code={quoted(code)}) WHERE id={quoted(player['participantId'])}::uuid")
    FIXTURE.write_text(json.dumps({'code':code,'player':player}),encoding='utf-8')
    LOGGER.info('Prepared restart fixture with persisted draft and a ten-second deadline')


def verify() -> None:
    fixture=json.loads(FIXTURE.read_text(encoding='utf-8'))
    player=fixture['player']
    response=httpx.get(f"http://127.0.0.1:18080/api/rooms/participants/{player['participantId']}/state",headers={'X-Participant-Token':player['participantToken']},timeout=20,trust_env=False)
    response.raise_for_status()
    state=response.json()['data']
    assert state['completed'] and state['roomStatus']=='FINISHED' and state['score']==20, state
    result={'accepted':True,'completed':state['completed'],'roomStatus':state['roomStatus'],'score':state['score'],'deadline':state['deadline']}
    (ROOT/'docs/checkpoints/restart-verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    LOGGER.info('Restart verification passed score=%s',state['score'])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['prepare','verify'])
    args=parser.parse_args()
    logging.basicConfig(level=logging.INFO)
    logging.getLogger('httpx').setLevel(logging.WARNING)
    prepare() if args.action=='prepare' else verify()
