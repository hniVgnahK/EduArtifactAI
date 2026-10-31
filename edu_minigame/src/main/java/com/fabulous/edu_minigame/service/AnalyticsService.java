package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.DashboardStatsDTO;
import com.fabulous.edu_minigame.dto.GameSessionHistoryDTO;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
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
     * Lấy lịch sử các phiên chơi by username, có phân trang và filter theo loại game / khoảng thời gian.
     */
    Page<GameSessionHistoryDTO> getSessionHistoryByUsername(
            String username, String gameType, LocalDateTime fromDate, LocalDateTime toDate, Pageable pageable);

    /**
     * Lấy dữ liệu nhẹ (không phân trang, tối đa 100 phiên gần nhất) cho biểu đồ xu hướng.
     */
    List<GameSessionHistoryDTO> getSessionTrendByUsername(String username);
    
    /**
     * Phân tích chi tiết từng câu hỏi của một artifact by username
     */
    List<QuestionAnalysisDTO> getQuestionAnalysisByUsername(String artifactId, String username);
    
    /**
     * Phân tích chi tiết từng câu hỏi của một session cụ thể (theo roomCode) by username
     */
    List<QuestionAnalysisDTO> getQuestionAnalysisByRoomCode(String roomCode, String username);
    
    /**
     * Xuất báo cáo Excel cho một artifact by username
     */
    byte[] exportArtifactAnalysisExcelByUsername(String artifactId, String username);
    
    /**
     * Xuất báo cáo Excel cho một session cụ thể (theo roomCode) by username
     */
    byte[] exportSessionAnalysisExcel(String roomCode, String username);
    
    /**
     * Lấy lịch sử leaderboard theo thời gian
     */
    List<Map<String, Object>> getLeaderboardHistory(String roomCode);

    /** Export one session as UTF-8 CSV. */
    byte[] exportSessionCsv(String roomCode,String dataset);
}
