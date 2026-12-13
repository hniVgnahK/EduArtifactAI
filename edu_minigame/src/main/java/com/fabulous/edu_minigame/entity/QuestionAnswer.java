package com.fabulous.edu_minigame.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Entity lưu từng câu trả lời của học sinh cho Question Analysis.
 * Áp dụng cho cả 3 loại game: Speed Quiz, Matching Pair, Crossword.
 */
@Entity
@Table(name = "question_answers", indexes = {
    @Index(name = "idx_artifact_question", columnList = "artifact_id, question_index")
})
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class QuestionAnswer extends BaseEntity {
    @Column(columnDefinition="TEXT") private String rawAnswer;
    
    /**
     * Participant nào trả lời (FK đến participant_scores).
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "participant_id", nullable = false)
    private ParticipantScore participantScore;
    
    /**
     * Artifact nào (FK đến game_artifacts) - để query nhanh theo artifact.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "artifact_id", nullable = false)
    private GameArtifact gameArtifact;
    
    /**
     * Chỉ số câu hỏi/cặp/từ (0-indexed).
     * - Speed Quiz: 0, 1, 2... (thứ tự câu hỏi)
     * - Matching Pair: id của pair
     * - Crossword: id của clue
     */
    @Column(name = "question_index", nullable = false)
    private Integer questionIndex;
    
    /**
     * Đáp án học sinh chọn (nullable).
     * CHỈ dùng cho Speed Quiz (0, 1, 2, 3 hoặc -1 nếu hết giờ).
     * NULL cho Matching và Crossword (vì không có concept option A/B/C/D).
     */
    @Column(name = "selected_answer")
    private Integer selectedAnswer;
    
    /**
     * Câu trả lời đúng hay sai.
     */
    @Column(name = "is_correct", nullable = false)
    private Boolean isCorrect;
    
    /**
     * Thời điểm trả lời.
     */
    @Column(name = "answered_at", nullable = false)
    private LocalDateTime answeredAt;
}
