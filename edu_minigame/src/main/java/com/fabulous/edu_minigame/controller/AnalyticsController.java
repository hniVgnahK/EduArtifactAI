package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.*;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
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
     * Lấy lịch sử các phiên chơi (game sessions) của giáo viên, có phân trang (10/trang mặc định)
     * và filter theo loại game / khoảng thời gian tạo phòng.
     */
    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<Page<GameSessionHistoryDTO>>> getSessionHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String gameType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            Authentication auth) {
        log.info("[Analytics] Getting session history for user: {}, page={}, size={}, gameType={}, fromDate={}, toDate={}",
                auth.getName(), page, size, gameType, fromDate, toDate);

        Pageable pageable = PageRequest.of(Math.max(0,page), Math.max(1,Math.min(size,100)));
        LocalDateTime fromDateTime = fromDate != null ? fromDate.atStartOfDay() : null;
        LocalDateTime toDateTime = toDate != null ? toDate.atTime(23, 59, 59) : null;

        Page<GameSessionHistoryDTO> history = analyticsService.getSessionHistoryByUsername(
                auth.getName(), gameType, fromDateTime, toDateTime, pageable);

        return ResponseEntity.ok(ApiResponse.success("Session history retrieved successfully", history));
    }

    /**
     * GET /api/analytics/sessions/trend
     * Lấy dữ liệu nhẹ (không phân trang, tối đa 100 phiên gần nhất) để vẽ biểu đồ xu hướng theo loại game.
     */
    @GetMapping("/sessions/trend")
    public ResponseEntity<ApiResponse<List<GameSessionHistoryDTO>>> getSessionTrend(Authentication auth) {
        log.info("[Analytics] Getting session trend for user: {}", auth.getName());

        List<GameSessionHistoryDTO> trend = analyticsService.getSessionTrendByUsername(auth.getName());

        return ResponseEntity.ok(ApiResponse.success("Session trend retrieved successfully", trend));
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
     * GET /api/analytics/sessions/{roomCode}/questions
     * Phân tích chi tiết từng câu hỏi của một session cụ thể (theo roomCode)
     * - Tỷ lệ trả lời đúng
     * - Phân bố câu trả lời
     */
    @GetMapping("/sessions/{roomCode}/questions")
    public ResponseEntity<ApiResponse<List<QuestionAnalysisDTO>>> getQuestionAnalysisBySession(
            @PathVariable String roomCode,
            Authentication auth) {
        log.info("[Analytics] Getting question analysis for session: {}, user: {}", 
                roomCode, auth.getName());
        
        List<QuestionAnalysisDTO> analysis = analyticsService.getQuestionAnalysisByRoomCode(
                roomCode, auth.getName());
        
        return ResponseEntity.ok(ApiResponse.success("Question analysis retrieved successfully", analysis));
    }

    /**
     * GET /api/analytics/artifacts/{artifactId}/export/excel
     * Xuất báo cáo Excel cho một artifact
     */
    @GetMapping("/artifacts/{artifactId}/export/excel")
    public ResponseEntity<ApiResponse<com.fabulous.edu_minigame.dto.Response.FileDownloadResponse>> exportArtifactAnalysisExcel(@PathVariable String artifactId,Authentication auth) {
        log.info("Export artifact={}",artifactId);
        byte[] bytes=analyticsService.exportArtifactAnalysisExcelByUsername(artifactId,auth.getName());
        return ResponseEntity.ok(ApiResponse.success("Báo cáo Excel",com.fabulous.edu_minigame.dto.Response.FileDownloadResponse.of("artifact_"+artifactId+".xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",bytes)));
    }

    /** Export a room with its frozen questions, player scores and item statistics. */
    @GetMapping("/sessions/{roomCode}/export/excel")
    public ResponseEntity<ApiResponse<com.fabulous.edu_minigame.dto.Response.FileDownloadResponse>> exportSessionAnalysisExcel(@PathVariable String roomCode,Authentication auth) {
        log.info("Export session={}",roomCode);
        byte[] bytes=analyticsService.exportSessionAnalysisExcel(roomCode,auth.getName());
        return ResponseEntity.ok(ApiResponse.success("Báo cáo Excel",com.fabulous.edu_minigame.dto.Response.FileDownloadResponse.of("session_"+roomCode+".xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",bytes)));
    }

    /** Export either player results or question statistics as UTF-8 CSV. */
    @GetMapping("/sessions/{roomCode}/export/csv")
    public ResponseEntity<ApiResponse<com.fabulous.edu_minigame.dto.Response.FileDownloadResponse>> exportSessionCsv(@PathVariable String roomCode,@RequestParam(defaultValue="players")String dataset) {
        log.info("Export CSV session={} dataset={}",roomCode,dataset);
        return ResponseEntity.ok(ApiResponse.success("Báo cáo CSV",com.fabulous.edu_minigame.dto.Response.FileDownloadResponse.of("session_"+roomCode+"_"+dataset+".csv","text/csv;charset=UTF-8",analyticsService.exportSessionCsv(roomCode,dataset))));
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
