"""Check the additive migration on a disposable approximation of the old schema."""
import json
import logging
import uuid
from verification_runtime import ROOT, sql

LOGGER=logging.getLogger(__name__)


def run() -> None:
    schema='edu_migration_'+uuid.uuid4().hex
    migration=(ROOT/'edu_minigame/src/main/resources/db/migration/V4__authoritative_games_and_admin.sql').read_text(encoding='utf-8')
    sql(f'CREATE SCHEMA {schema}')
    try:
        sql(f'''SET search_path TO {schema};
CREATE TABLE users(id uuid PRIMARY KEY);
CREATE TABLE game_artifacts(id uuid PRIMARY KEY);
CREATE TABLE game_rooms(id uuid PRIMARY KEY,status varchar(20));
CREATE TABLE participant_scores(id uuid PRIMARY KEY,score integer);
CREATE TABLE question_answers(id uuid PRIMARY KEY,participant_id uuid REFERENCES participant_scores(id),question_index integer);
INSERT INTO users VALUES (gen_random_uuid());
INSERT INTO participant_scores VALUES (gen_random_uuid(),42);
''')
        sql(f'SET search_path TO {schema};\n'+migration)
        sql(f'SET search_path TO {schema};\n'+migration)
        values=sql(f'SELECT enabled FROM {schema}.users; SELECT score,server_verified FROM {schema}.participant_scores;')
        assert values.splitlines()==['t','42|f'], values
        report={'accepted':True,'idempotent':True,'legacyScorePreserved':42,'legacyServerVerified':False,'existingAccountsEnabled':True}
        (ROOT/'docs/checkpoints/migration-verification.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        LOGGER.info('Migration verified: old score and account access preserved')
    finally:
        if not __import__('re').fullmatch(r'edu_migration_[a-f0-9]{32}',schema):
            raise RuntimeError('Unsafe schema name')
        sql('DROP SCHEMA '+schema+' CASCADE')


if __name__=='__main__':
    logging.basicConfig(level=logging.INFO)
    run()
