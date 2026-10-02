package com.fabulous.edu_minigame.dto.Request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Request DTO cho cập nhật điểm số.
 * Mở rộng để hỗ trợ tracking câu trả lời cho Question Analysis.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScoreUpdateRequest {
    
    /**
     * Điểm tăng thêm.
     */
    private Integer scoreIncrease;
    
    /**
     * Chuỗi trả lời đúng liên tiếp mới.
     */
    private Integer newStreak;
    
    /**
     * Thời gian hoàn thành (giây) - dùng cho Crossword.
     */
    private Integer timeSpent;
    
    /**
     * Danh sách câu trả lời chi tiết (optional).
     * NULL cho phép tương thích ngược với code cũ.
     */
    private List<AnswerDetail> answers;
}
