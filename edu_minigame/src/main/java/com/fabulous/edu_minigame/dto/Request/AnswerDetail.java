package com.fabulous.edu_minigame.dto.Request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO cho chi tiết câu trả lời của học sinh.
 * Dùng khi submit score kèm theo thông tin câu trả lời để tracking Question Analysis.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnswerDetail {
    
    /**
     * Chỉ số câu hỏi/cặp/từ (0-indexed).
     */
    private Integer questionIndex;
    
    /**
     * Đáp án học sinh chọn (nullable).
     * CHỈ dùng cho Speed Quiz (0, 1, 2, 3 hoặc -1 nếu hết giờ).
     * NULL cho Matching và Crossword.
     */
    private Integer selectedAnswer;
    
    /**
     * Câu trả lời đúng hay sai.
     */
    private Boolean isCorrect;
}
