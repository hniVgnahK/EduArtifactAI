package com.fabulous.edu_minigame.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

/**
 * DTO cho phân tích từng câu hỏi (Question-level Analysis)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuestionAnalysisDTO {
    private String contentVersion;
    private Integer unanswered;
    private Integer totalParticipants;
    private boolean legacy;
    private Integer questionIndex;               // Thứ tự câu hỏi (0-indexed)
    private String questionText;                 // Nội dung câu hỏi
    private Double correctRate;                  // Tỷ lệ đúng (0.0 - 1.0), null khi chưa có câu trả lời
    private Double incorrectRate;
    private Integer correctAnswers;
    private Integer incorrectAnswers;
    private Integer totalAnswers;                // Tổng số câu trả lời
    private Map<String, Integer> answerDistribution; // Phân bố câu trả lời theo option
    private List<AnswerChoice> answerBreakdown;

    public record AnswerChoice(String label, int count, boolean correct) {}
}
