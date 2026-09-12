-- Rollback Migration: Remove submission_time column from participant_scores table
-- Date: 2026-09-12
-- Purpose: Rollback changes if needed

-- Drop index first
DROP INDEX IF EXISTS idx_participant_scores_submission_time;

-- Remove submission_time column
ALTER TABLE participant_scores
DROP COLUMN IF EXISTS submission_time;
