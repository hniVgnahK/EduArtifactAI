package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.DashboardStatsDTO;
import com.fabulous.edu_minigame.dto.GameSessionHistoryDTO;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;

import java.util.List;
import java.util.Map;

/**
 * Service xử lý Analytics & Reporting
 */
public interface AnalyticsService {
    
    /**
     * Lấy dashboard statistics cho giáo viên by username
     */
    DashboardStatsDTO getDashboardStatsByUsername(String username);
    
    /**
     * Lấy lịch sử các phiên chơi by username
     */
    List<GameSessionHistoryDTO> getSessionHistoryByUsername(String username);
    
    /**
     * Phân tích chi tiết từng câu hỏi của một artifact by username
     */
    List<QuestionAnalysisDTO> getQuestionAnalysisByUsername(String artifactId, String username);
    
    /**
     * Xuất báo cáo Excel cho một artifact by username
     */
    byte[] exportArtifactAnalysisExcelByUsername(String artifactId, String username);
    
    /**
     * Lấy lịch sử leaderboard theo thời gian
     */
    List<Map<String, Object>> getLeaderboardHistory(String roomCode);
}
