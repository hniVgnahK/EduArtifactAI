-- Migration script for UserPreferences table
-- EduArtifact AI - User Profile Feature

CREATE TABLE IF NOT EXISTS user_preferences (
    id BINARY(16) PRIMARY KEY,
    user_id BINARY(16) NOT NULL UNIQUE,
    default_difficulty VARCHAR(10) DEFAULT 'medium',
    default_num_questions INT DEFAULT 10,
    default_language VARCHAR(5) DEFAULT 'vi',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_preferences_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Index for faster lookups
CREATE INDEX idx_user_preferences_user_id ON user_preferences(user_id);
