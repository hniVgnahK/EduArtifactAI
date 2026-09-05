package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.DashboardStatsResponse;
import com.fabulous.edu_minigame.dto.Response.GameSessionHistoryResponse;
import com.fabulous.edu_minigame.dto.Response.QuestionAnalysisResponse;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.service.AnalyticsService;
import com.fabulous.edu_minigame.service.ExportService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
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
    private final ExportService exportService;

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

    /**
     * GET /api/analytics/artifacts/{artifactId}/export
     * Export artifact analysis to Excel file.
     * Chi giao vien (owner) moi co quyen export.
     */
    @GetMapping("/artifacts/{artifactId}/export")
    public ResponseEntity<byte[]> exportArtifactAnalysis(
            @PathVariable UUID artifactId,
            Authentication authentication
    ) {
        log.info("Yeu cau export phan tich artifact - artifactId={}", artifactId);
        
        User currentUser = (User) authentication.getPrincipal();
        
        try {
            byte[] excelFile = exportService.exportArtifactAnalysis(artifactId, currentUser.getId());
            
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_OCTET_STREAM);
            headers.setContentDispositionFormData("attachment", "artifact_" + artifactId + "_analysis.xlsx");
            headers.setContentLength(excelFile.length);
            
            log.info("Export thanh cong artifact {} - file size: {} bytes", artifactId, excelFile.length);
            return ResponseEntity.ok()
                    .headers(headers)
                    .body(excelFile);
                    
        } catch (IOException e) {
            log.error("Loi khi export artifact ", artifactId, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}
