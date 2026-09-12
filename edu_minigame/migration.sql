-- Migration: Thêm field time_spent vào bảng participant_scores
-- Date: 2026-09-12
-- Purpose: Lưu thời gian hoàn thành (giây) cho Crossword game

ALTER TABLE participant_scores ADD COLUMN time_spent INTEGER;

-- Lưu ý: Field này nullable để backward compatible với SpeedQuiz/Matching
