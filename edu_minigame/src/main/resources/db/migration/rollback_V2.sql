-- Rollback for V2: Remove time_spent column
-- Run this manually if you need to rollback the V2 migration

-- Drop the index first
DROP INDEX IF EXISTS idx_participant_scores_time_spent;

-- Drop the column
ALTER TABLE participant_scores
DROP COLUMN IF EXISTS time_spent;
