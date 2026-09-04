package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * Response DTO cho phan tich cau hoi kho (Question Analysis).
 * Hien thi ty le tra loi dung va phan bo dap an cho tung cau hoi.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuestionAnalysisResponse {
    
    /**
     * Chi so cau hoi (0-indexed).
     */
    private Integer questionIndex;
    
    /**
     * Noi dung cau hoi.
     */
    private String questionText;
    
    /**
     * Ty le tra loi dung (0.0 - 1.0).
     * VD: 0.75 = 75% nguoi choi tra loi dung.
     */
    private Double correctRate;
    
    /**
     * Tong so lan tra loi cau nay.
     */
    private Integer totalAnswers;
    
    /**
     * So lan tra loi dung.
     */
    private Integer correctAnswers;
    
    /**
     * Phan bo dap an: Map<answerIndex, count>
     * VD: {0: 5, 1: 12, 2: 8, 3: 3} nghia la:
     *   - Option 0: 5 nguoi chon
     *   - Option 1: 12 nguoi chon (correct)
     *   - Option 2: 8 nguoi chon
     *   - Option 3: 3 nguoi chon
     */
    private Map<Integer, Integer> answerDistribution;
    
    /**
     * Chi so dap an dung (0-3).
     */
    private Integer correctAnswerIndex;
}
