-- Migration: Add submission_time column to participant_scores table
-- Date: 2026-09-12
-- Purpose: Support ranking by submission time for Crossword game

-- Add submission_time column (nullable because existing records don't have this value)
ALTER TABLE participant_scores
ADD COLUMN submission_time TIMESTAMP;

-- Add comment for documentation
COMMENT ON COLUMN participant_scores.submission_time IS 'Thời điểm nộp bài (dùng cho Crossword game ranking)';

-- Create index for better performance when sorting by submission_time
CREATE INDEX idx_participant_scores_submission_time ON participant_scores(submission_time);

-- Note: Existing records will have NULL submission_time
-- Only new submissions after this migration will have the timestamp recorded
