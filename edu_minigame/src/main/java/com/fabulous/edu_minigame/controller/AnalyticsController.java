package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.DashboardStatsResponse;
import com.fabulous.edu_minigame.dto.Response.GameSessionHistoryResponse;
import com.fabulous.edu_minigame.dto.Response.QuestionAnalysisResponse;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Controller xu ly cac yeu cau analytics cho giao vien.
 * Cung cap dashboard stats, game session history, va question analysis.
 */
@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
@Slf4j
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    /**
     * GET /api/analytics/dashboard
     * Lay thong ke tong quan cho dashboard cua giao vien.
     */
    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<DashboardStatsResponse>> getDashboardStats(
            Authentication authentication
    ) {
        log.info("Yeu cau lay dashboard stats tu user: {}", authentication.getName());
        
        User currentUser = (User) authentication.getPrincipal();
        DashboardStatsResponse stats = analyticsService.getDashboardStats(currentUser.getId());
        
        return ResponseEntity.ok(ApiResponse.success("Lay thong ke dashboard thanh cong", stats));
    }

    /**
     * GET /api/analytics/sessions
     * Lay lich su cac game session cua giao vien.
     */
    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<GameSessionHistoryResponse>>> getGameSessionHistory(
            Authentication authentication
    ) {
        log.info("Yeu cau lay lich su session tu user: {}", authentication.getName());
        
        User currentUser = (User) authentication.getPrincipal();
        List<GameSessionHistoryResponse> history = analyticsService.getGameSessionHistory(currentUser.getId());
        
        return ResponseEntity.ok(ApiResponse.success(
                "Lay lich su session thanh cong", 
                history
        ));
    }

    /**
     * GET /api/analytics/artifacts/{artifactId}/questions
     * Phan tich cau hoi kho cua mot artifact cu the.
     */
    @GetMapping("/artifacts/{artifactId}/questions")
    public ResponseEntity<ApiResponse<List<QuestionAnalysisResponse>>> getQuestionAnalysis(
            @PathVariable UUID artifactId,
            Authentication authentication
    ) {
        log.info("Yeu cau phan tich cau hoi cho artifact {}", artifactId);
        
        User currentUser = (User) authentication.getPrincipal();
        List<QuestionAnalysisResponse> analysis = analyticsService.getDifficultQuestions(
                artifactId, 
                currentUser.getId()
        );
        
        return ResponseEntity.ok(ApiResponse.success(
                "Phan tich cau hoi thanh cong", 
                analysis
        ));
    }
}
