-- Migration V3: Tạo bảng question_answers để tracking câu trả lời cho Question Analysis
-- Áp dụng cho cả 3 loại game: Speed Quiz, Matching Pair, Crossword

CREATE TABLE question_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL,
    artifact_id UUID NOT NULL,
    question_index INTEGER NOT NULL,
    selected_answer INTEGER, -- nullable, chỉ dùng cho Speed Quiz
    is_correct BOOLEAN NOT NULL,
    answered_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_question_answers_participant
        FOREIGN KEY (participant_id) REFERENCES participant_scores(id) ON DELETE CASCADE,
    
    CONSTRAINT fk_question_answers_artifact
        FOREIGN KEY (artifact_id) REFERENCES game_artifacts(id) ON DELETE CASCADE
);

-- Index cho query nhanh theo artifact + question_index (dùng trong Question Analysis)
CREATE INDEX idx_artifact_question ON question_answers(artifact_id, question_index);

-- Index cho query theo participant (nếu cần phân tích từng học sinh)
CREATE INDEX idx_participant ON question_answers(participant_id);

-- Trigger tự động cập nhật updated_at
CREATE OR REPLACE FUNCTION update_question_answers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_question_answers_updated_at
    BEFORE UPDATE ON question_answers
    FOR EACH ROW
    EXECUTE FUNCTION update_question_answers_updated_at();
