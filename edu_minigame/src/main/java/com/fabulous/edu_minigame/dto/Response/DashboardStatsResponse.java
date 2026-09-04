package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * Response DTO cho thong ke tong quan Dashboard.
 * Bao gom cac chi so: so game tao ra, so session da choi, so hoc sinh tham gia, diem trung binh.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardStatsResponse {
    
    /**
     * Tong so game artifacts ma giao vien da tao.
     */
    private int totalGamesCreated;
    
    /**
     * Tong so session (room) da duoc choi (started).
     */
    private int totalSessionsPlayed;
    
    /**
     * Tong so hoc sinh duy nhat da tham gia cac game cua giao vien nay.
     */
    private int totalStudentsParticipated;
    
    /**
     * Diem trung binh cua tat ca hoc sinh trong cac session.
     */
    private double averageScore;
    
    /**
     * Phan bo loai game: Key = artifactType (SPEED_QUIZ, MATCHING_PAIR, CROSSWORD), Value = count.
     */
    private Map<String, Integer> gameTypeDistribution;
}
