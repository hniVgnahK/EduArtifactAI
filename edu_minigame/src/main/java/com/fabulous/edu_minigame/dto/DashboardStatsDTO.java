package com.fabulous.edu_minigame.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * DTO cho Dashboard Statistics (tổng quan giáo viên)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardStatsDTO {
    private Integer totalGamesCreated;           // Tổng số game đã tạo
    private Integer totalSessionsPlayed;         // Tổng số phiên chơi
    private Integer totalStudentsParticipated;   // Tổng số học sinh đã tham gia
    private Double averageScore;                 // Điểm trung bình
    private Map<String, Integer> gameTypeDistribution; // Phân bố theo loại game
    private Map<String, Double> averageScoreByGameType; // Điểm trung bình riêng theo từng loại game
}
