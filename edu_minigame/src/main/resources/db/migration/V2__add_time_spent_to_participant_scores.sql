-- Migration: Add time_spent column to participant_scores table
-- Date: 2026-09-12
-- Purpose: Track completion time for Crossword game (used for ranking)

-- Add time_spent column (nullable for backward compatibility with SpeedQuiz/Matching)
ALTER TABLE participant_scores
ADD COLUMN time_spent INTEGER;

-- Add comment for documentation
COMMENT ON COLUMN participant_scores.time_spent IS 'Thời gian hoàn thành (giây) - dùng cho Crossword game ranking';

-- Create index for better performance when sorting by time_spent
CREATE INDEX idx_participant_scores_time_spent ON participant_scores(time_spent);

-- Note: 
-- - Existing records will have NULL time_spent
-- - Only Crossword game submissions will populate this field
-- - SpeedQuiz and Matching games will keep NULL value (not needed)
-- - Leaderboard sorts by: score DESC, time_spent ASC (nulls last), submission_time ASC
