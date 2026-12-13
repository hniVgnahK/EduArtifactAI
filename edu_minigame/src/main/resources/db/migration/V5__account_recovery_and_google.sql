BEGIN;

-- Resolve duplicates before creating the case-insensitive index. Never merge accounts automatically.
DO $$
BEGIN
    IF EXISTS (SELECT lower(email) FROM users GROUP BY lower(email) HAVING count(*) > 1) THEN
        RAISE EXCEPTION 'Resolve case-insensitive duplicate account emails before applying V5';
    END IF;
END $$;

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_subject varchar(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS has_local_password boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version bigint NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_google_subject_idx ON users (google_subject);

CREATE TABLE IF NOT EXISTS account_tokens (
    digest varchar(64) PRIMARY KEY,
    kind varchar(24) NOT NULL,
    user_id uuid REFERENCES users (id) ON DELETE CASCADE,
    recipient varchar(255),
    expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS account_tokens_user_kind_idx ON account_tokens (user_id, kind);
CREATE INDEX IF NOT EXISTS account_tokens_expiry_idx ON account_tokens (expires_at);

CREATE TABLE IF NOT EXISTS account_rate_buckets (
    bucket varchar(64) PRIMARY KEY,
    window_end timestamptz NOT NULL,
    attempts integer NOT NULL
);
CREATE INDEX IF NOT EXISTS account_rate_expiry_idx ON account_rate_buckets (window_end);

COMMIT;
