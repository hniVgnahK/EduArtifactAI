-- Run once during a maintenance window, after V1-V3, with a database backup.
-- Additive changes preserve old scores; historical rows are not server verified.
BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;
ALTER TABLE game_artifacts ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS snapshot_content text;
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS snapshot_title varchar(255);
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS snapshot_type varchar(255);
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS content_version varchar(255);
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS deadline timestamptz;
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS ended_at timestamptz;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS token_hash varchar(255);
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS progress_json text DEFAULT '{}';
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS question_started_at timestamptz;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS available_at timestamptz;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS deadline timestamptz;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS current_index integer NOT NULL DEFAULT 0;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS completed boolean NOT NULL DEFAULT false;
ALTER TABLE participant_scores ADD COLUMN IF NOT EXISTS server_verified boolean NOT NULL DEFAULT false;
ALTER TABLE question_answers ADD COLUMN IF NOT EXISTS raw_answer text;
CREATE TABLE IF NOT EXISTS answer_submissions (
    id uuid PRIMARY KEY,
    participant_id uuid NOT NULL REFERENCES participant_scores(id),
    submission_id uuid NOT NULL,
    request_hash varchar(255) NOT NULL,
    response_json text NOT NULL,
    created_at timestamp NOT NULL,
    updated_at timestamp,
    CONSTRAINT uk_answer_submission UNIQUE(participant_id, submission_id)
);
CREATE TABLE IF NOT EXISTS template_settings (
    id uuid PRIMARY KEY,
    artifact_type varchar(255) NOT NULL UNIQUE,
    enabled boolean NOT NULL DEFAULT true,
    default_count integer NOT NULL DEFAULT 10,
    default_seconds integer NOT NULL DEFAULT 15,
    created_at timestamp NOT NULL,
    updated_at timestamp
);
CREATE INDEX IF NOT EXISTS idx_question_participant ON question_answers(participant_id,question_index);
CREATE INDEX IF NOT EXISTS idx_room_deadline ON game_rooms(status,deadline);
COMMIT;
