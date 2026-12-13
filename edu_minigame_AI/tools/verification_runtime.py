"""Disposable local demo runtime: separate schema, ports and synthetic data only."""
import argparse
import base64
import json
import logging
import os
from pathlib import Path
import secrets
import signal
import subprocess
import time
import uuid
import httpx
from dotenv import dotenv_values
import pymupdf

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'edu_minigame' / 'target' / 'verification'
INFO = OUTPUT / 'runtime.json'
LOGGER = logging.getLogger(__name__)
PSQL = Path('C:/Program Files/PostgreSQL/18/bin/psql.exe')


def database_env() -> dict[str, str]:
    values = {key: value for key, value in dotenv_values(ROOT / 'edu_minigame' / '.env').items() if value is not None}
    return {**values, **os.environ}


def sql(query: str) -> str:
    env = database_env()
    result = subprocess.run([str(PSQL), '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-h', env.get('DB_HOST', 'localhost'), '-p', env.get('DB_PORT', '5432'), '-U', env.get('DB_USERNAME', 'postgres'), '-d', env.get('TEST_DB_NAME', 'postgres')], input=query, text=True, capture_output=True, env={**env, 'PGPASSWORD': env.get('DB_PASSWORD', '')}, check=True)
    return result.stdout.strip()


def quoted(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def spawn(command: list[str], directory: Path, env: dict[str, str], name: str) -> int:
    with (OUTPUT / f'{name}.log').open('w', encoding='utf-8') as output:
        process = subprocess.Popen(command, cwd=directory, env=env, stdout=output, stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW)
    return process.pid


def wait_ready(url: str) -> None:
    for _ in range(90):
        try:
            if httpx.get(url, timeout=2, trust_env=False).status_code < 500:
                return
        except httpx.HTTPError:
            pass
        time.sleep(1)
    raise RuntimeError(f'Service did not start: {url}')


def seed(info: dict[str, object]) -> None:
    api = 'http://127.0.0.1:18080/api'
    with httpx.Client(base_url=api, timeout=20, trust_env=False) as client:
        for role in ('teacher', 'admin'):
            email = f'{role}-{uuid.uuid4().hex[:8]}@verification.local'
            password = secrets.token_urlsafe(18)
            response = client.post('/auth/register', json={'email': email, 'username': email.split('@')[0], 'password': password})
            response.raise_for_status()
            account = response.json()['data']
            info[role] = {'email': email, 'password': password, 'userId': account['userId']}
            if role == 'admin':
                sql(f"UPDATE {info['schema']}.users SET role='ADMIN' WHERE id={quoted(account['userId'])}::uuid")
        login = client.post('/auth/login', json={'email': info['teacher']['email'], 'password': info['teacher']['password']})
        login.raise_for_status()
        info['teacherToken'] = login.json()['data']['token']
    with pymupdf.open() as document:
        document.new_page().insert_textbox((40, 40, 550, 780), 'TCP provides reliable ordered communication. UDP carries connectionless datagrams. PYTHON is a programming language. TOAN is Vietnamese for mathematics. A SERVER serves a CLIENT over a NETWORK.')
        lecture_file = OUTPUT / 'lecture.pdf'
        document.save(lecture_file)
    lecture_id = str(uuid.uuid4())
    schema = str(info['schema'])
    sql(f"INSERT INTO {schema}.lectures(id,title,file_path,user_id,created_at) VALUES ({quoted(lecture_id)}::uuid,'Verification lecture',{quoted(str(lecture_file))},{quoted(info['teacher']['userId'])}::uuid,NOW())")
    questions = [{'question': 'Which protocol is reliable?', 'options': ['TCP', 'UDP', 'DNS', 'IP'], 'answer_index': 0, 'source_refs': [1]}, {'question': 'Which protocol uses datagrams?', 'options': ['TCP', 'UDP', 'HTTP', 'FTP'], 'answer_index': 1, 'source_refs': [1]}]
    grid = [{'row': 5, 'col': 2 + i, 'letter': letter, 'is_start': i == 0} for i, letter in enumerate('PYTHON')]
    grid += [{'row': 5 + i, 'col': 4, 'letter': letter, 'is_start': i == 0} for i, letter in enumerate('TOAN') if i > 0]
    clues = [{'id': 1, 'number': 1, 'direction': 'ACROSS', 'answer': 'PYTHON', 'clue': 'Programming language', 'start_row': 5, 'start_col': 2, 'source_refs': [1]}, {'id': 2, 'number': 2, 'direction': 'DOWN', 'answer': 'TOAN', 'clue': 'Vietnamese name for mathematics', 'start_row': 5, 'start_col': 4, 'source_refs': [1]}]
    games = {
        'SPEED_QUIZ': {'questions': questions, 'timePerQuestion': 30},
        'MATCHING_PAIR': {'pairs': [{'id': 1, 'term': 'TCP', 'definition': 'Reliable ordered delivery', 'source_refs': [1]}, {'id': 2, 'term': 'UDP', 'definition': 'Connectionless datagrams', 'source_refs': [1]}], 'time_limit_seconds': 60},
        'CROSSWORD': {'grid': grid, 'clues': clues, 'size': 10, 'time_limit_seconds': 120},
    }
    artifact_ids: dict[str, str] = {}
    for kind, content in games.items():
        artifact_id = str(uuid.uuid4())
        artifact_ids[kind] = artifact_id
        sql(f"INSERT INTO {schema}.game_artifacts(id,title,artifact_type,content_json,lecture_id,archived,created_at) VALUES ({quoted(artifact_id)}::uuid,{quoted('Verification '+kind)},{quoted(kind)},{quoted(json.dumps(content))},{quoted(lecture_id)}::uuid,false,NOW())")
    info['artifacts'] = artifact_ids


def start() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    if INFO.exists() and not json.loads(INFO.read_text(encoding='utf-8')).get('stopped', False):
        raise RuntimeError('A verification runtime already exists; stop it before starting another')
    schema = 'edu_verify_' + uuid.uuid4().hex
    sql('CREATE SCHEMA ' + schema)
    env = database_env()
    env.update(DB_NAME=env.get('TEST_DB_NAME', 'postgres'), JWT_SECRET=base64.b64encode(secrets.token_bytes(32)).decode(), DB_DDL_AUTO='update', ALLOWED_ORIGINS='http://localhost:15173,http://127.0.0.1:15173', PYTHON_BASE_URL='http://localhost:18000')
    for key, path in {'PYTHON_API_URL': '/generate', 'PYTHON_MATCHING_API_URL': '/generate/matching', 'PYTHON_CROSSWORD_API_URL': '/generate/crossword', 'PYTHON_CROSSWORD_REBUILD_URL': '/crossword/rebuild', 'PYTHON_CROSSWORD_REGENERATE_URL': '/crossword/regenerate', 'PYTHON_SPEEDQUIZ_REGENERATE_URL': '/speedquiz/regenerate', 'PYTHON_MATCHING_REGENERATE_URL': '/matching/regenerate'}.items():
        env[key] = 'http://localhost:18000/api/ai' + path
    env.update(VITE_API_BASE_URL='http://localhost:18080/api', VITE_WS_BASE_URL='ws://localhost:18080', VITE_PUBLIC_URL='http://localhost:15173', PYTHONDONTWRITEBYTECODE='1')
    java = Path('C:/Program Files/Java/jdk-21/bin/java.exe')
    jar = ROOT / 'edu_minigame/target/edu_minigame-0.0.1-SNAPSHOT.jar'
    python = ROOT / 'edu_minigame_AI/.venv/Scripts/python.exe'
    vite = ROOT / 'edu_frontend/node_modules/vite/bin/vite.js'
    info: dict[str, object] = {'schema': schema, 'pids': {}, 'markers': {}, 'stopped': False, 'url': 'http://localhost:15173'}
    db_url = f"jdbc:postgresql://{env.get('DB_HOST','localhost')}:{env.get('DB_PORT','5432')}/{env['DB_NAME']}?currentSchema={schema}"
    commands = {
        'java': ([str(java), '-jar', str(jar), '--server.port=18080', '--spring.datasource.url=' + db_url, '--spring.jpa.properties.hibernate.default_schema=' + schema], ROOT / 'edu_minigame', str(jar)),
        'python': ([str(python), '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '18000'], ROOT / 'edu_minigame_AI', str(python)),
        'frontend': (['C:/Program Files/nodejs/node.exe', str(vite), '--host', '127.0.0.1', '--port', '15173', '--strictPort'], ROOT / 'edu_frontend', str(vite)),
    }
    for name, (command, directory, marker) in commands.items():
        info['pids'][name] = spawn(command, directory, env, name)
        info['markers'][name] = marker
    INFO.write_text(json.dumps(info, indent=2), encoding='utf-8')
    for url in ('http://127.0.0.1:18080/api/rooms/UNKNOWN', 'http://127.0.0.1:18000/', 'http://127.0.0.1:15173/'):
        wait_ready(url)
    seed(info)
    INFO.write_text(json.dumps(info, indent=2), encoding='utf-8')
    LOGGER.info('Verification runtime ready at http://localhost:15173; details in %s', INFO)


def stop_process(info: dict[str, object], name: str) -> None:
    pid = int(info['pids'][name])
    command = subprocess.run(['powershell', '-NoProfile', '-Command', f'(Get-CimInstance Win32_Process -Filter "ProcessId = {pid}").CommandLine'], text=True, capture_output=True).stdout
    if info['markers'][name].casefold().replace(chr(92), '/') in command.casefold().replace(chr(92), '/'):
        os.kill(pid, signal.SIGTERM)


def restart_ai() -> None:
    info = json.loads(INFO.read_text(encoding='utf-8'))
    stop_process(info, 'python')
    python = ROOT / 'edu_minigame_AI/.venv/Scripts/python.exe'
    info['pids']['python'] = spawn([str(python), '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '18000'], ROOT / 'edu_minigame_AI', {**os.environ, 'PYTHONDONTWRITEBYTECODE': '1'}, 'python')
    INFO.write_text(json.dumps(info, indent=2), encoding='utf-8')
    wait_ready('http://127.0.0.1:18000/')
    LOGGER.info('Verification AI service restarted')


def restart_java() -> None:
    info = json.loads(INFO.read_text(encoding='utf-8'))
    stop_process(info, 'java')
    env = database_env()
    env.update(DB_NAME=env.get('TEST_DB_NAME', 'postgres'), JWT_SECRET=base64.b64encode(secrets.token_bytes(32)).decode(), DB_DDL_AUTO='update', ALLOWED_ORIGINS='http://localhost:15173,http://127.0.0.1:15173', PYTHON_BASE_URL='http://localhost:18000')
    for key, path in {'PYTHON_API_URL': '/generate', 'PYTHON_MATCHING_API_URL': '/generate/matching', 'PYTHON_CROSSWORD_API_URL': '/generate/crossword', 'PYTHON_CROSSWORD_REBUILD_URL': '/crossword/rebuild', 'PYTHON_CROSSWORD_REGENERATE_URL': '/crossword/regenerate', 'PYTHON_SPEEDQUIZ_REGENERATE_URL': '/speedquiz/regenerate', 'PYTHON_MATCHING_REGENERATE_URL': '/matching/regenerate'}.items():
        env[key] = 'http://localhost:18000/api/ai' + path
    db_url = f"jdbc:postgresql://{env.get('DB_HOST','localhost')}:{env.get('DB_PORT','5432')}/{env['DB_NAME']}?currentSchema={info['schema']}"
    jar = ROOT / 'edu_minigame/target/edu_minigame-0.0.1-SNAPSHOT.jar'
    info['pids']['java'] = spawn(['C:/Program Files/Java/jdk-21/bin/java.exe', '-jar', str(jar), '--server.port=18080', '--spring.datasource.url=' + db_url, '--spring.jpa.properties.hibernate.default_schema=' + info['schema']], ROOT / 'edu_minigame', env, 'java')
    wait_ready('http://127.0.0.1:18080/api/rooms/UNKNOWN')
    with httpx.Client(base_url='http://127.0.0.1:18080/api', trust_env=False, timeout=20) as client:
        response = client.post('/auth/login', json={'email': info['teacher']['email'], 'password': info['teacher']['password']})
        response.raise_for_status()
        info['teacherToken'] = response.json()['data']['token']
    INFO.write_text(json.dumps(info, indent=2), encoding='utf-8')
    LOGGER.info('Verification Java service restarted')


def stop() -> None:
    info = json.loads(INFO.read_text(encoding='utf-8'))
    for name, pid in info['pids'].items():
        # Verify the executable command before touching a PID that Windows may have reused.
        command = subprocess.run(['powershell', '-NoProfile', '-Command', f'(Get-CimInstance Win32_Process -Filter "ProcessId = {int(pid)}").CommandLine'], text=True, capture_output=True).stdout
        marker = info['markers'][name]
        if marker.casefold().replace('\\', '/') in command.casefold().replace('\\', '/'):
            os.kill(int(pid), signal.SIGTERM)
    schema = info['schema']
    if not __import__('re').fullmatch(r'edu_verify_[a-f0-9]{32}', schema):
        raise RuntimeError('Unsafe schema name')
    sql('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE')
    info['stopped'] = True
    info.pop('teacherToken', None)
    for role in ('teacher', 'admin'):
        info.pop(role, None)
    INFO.write_text(json.dumps(info, indent=2), encoding='utf-8')
    LOGGER.info('Verification runtime stopped and its disposable schema removed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['start', 'stop', 'restart-ai', 'stop-java', 'restart-java'])
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO)
    logging.getLogger('httpx').setLevel(logging.WARNING)
    actions = {'start': start, 'stop': stop, 'restart-ai': restart_ai, 'restart-java': restart_java, 'stop-java': lambda: stop_process(json.loads(INFO.read_text(encoding='utf-8')), 'java')}
    actions[args.action]()
