package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.*;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Controller xử lý các API Analytics & Reporting
 * - Dashboard statistics (tổng quan giáo viên)
 * - Session history (lịch sử phòng chơi)
 * - Question-level analysis (phân tích từng câu hỏi)
 * - Export Excel/PDF
 */
@Slf4j
@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    /**
     * GET /api/analytics/dashboard
     * Lấy tổng quan thống kê của giáo viên (dashboard)
     */
    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<DashboardStatsDTO>> getDashboardStats(Authentication auth) {
        log.info("[Analytics] Getting dashboard stats for user: {}", auth.getName());
        
        // auth.getName() returns username/email, need to get user ID
        DashboardStatsDTO stats = analyticsService.getDashboardStatsByUsername(auth.getName());
        
        return ResponseEntity.ok(ApiResponse.success("Dashboard stats retrieved successfully", stats));
    }

    /**
     * GET /api/analytics/sessions
     * Lấy lịch sử các phiên chơi (game sessions) của giáo viên
     */
    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<GameSessionHistoryDTO>>> getSessionHistory(Authentication auth) {
        log.info("[Analytics] Getting session history for user: {}", auth.getName());
        
        List<GameSessionHistoryDTO> history = analyticsService.getSessionHistoryByUsername(auth.getName());
        
        return ResponseEntity.ok(ApiResponse.success("Session history retrieved successfully", history));
    }

    /**
     * GET /api/analytics/artifacts/{artifactId}/questions
     * Phân tích chi tiết từng câu hỏi của một artifact
     * - Tỷ lệ trả lời đúng
     * - Phân bố câu trả lời
     */
    @GetMapping("/artifacts/{artifactId}/questions")
    public ResponseEntity<ApiResponse<List<QuestionAnalysisDTO>>> getQuestionAnalysis(
            @PathVariable String artifactId,
            Authentication auth) {
        log.info("[Analytics] Getting question analysis for artifact: {}, user: {}", 
                artifactId, auth.getName());
        
        List<QuestionAnalysisDTO> analysis = analyticsService.getQuestionAnalysisByUsername(
                artifactId, auth.getName());
        
        return ResponseEntity.ok(ApiResponse.success("Question analysis retrieved successfully", analysis));
    }

    /**
     * GET /api/analytics/artifacts/{artifactId}/export/excel
     * Xuất báo cáo Excel cho một artifact
     */
    @GetMapping("/artifacts/{artifactId}/export/excel")
    public ResponseEntity<byte[]> exportArtifactAnalysisExcel(
            @PathVariable String artifactId,
            Authentication auth) {
        log.info("[Analytics] Exporting Excel for artifact: {}, user: {}", 
                artifactId, auth.getName());
        
        byte[] excelData = analyticsService.exportArtifactAnalysisExcelByUsername(
                artifactId, auth.getName());
        
        return ResponseEntity.ok()
                .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                .header("Content-Disposition", "attachment; filename=artifact_" + artifactId + "_analysis.xlsx")
                .body(excelData);
    }

    /**
     * GET /api/analytics/rooms/{roomCode}/leaderboard-history
     * Lấy lịch sử leaderboard theo thời gian (để vẽ biểu đồ realtime)
     */
    @GetMapping("/rooms/{roomCode}/leaderboard-history")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getLeaderboardHistory(
            @PathVariable String roomCode,
            Authentication auth) {
        log.info("[Analytics] Getting leaderboard history for room: {}", roomCode);
        
        List<Map<String, Object>> history = analyticsService.getLeaderboardHistory(roomCode);
        
        return ResponseEntity.ok(ApiResponse.success("Leaderboard history retrieved successfully", history));
    }
}
