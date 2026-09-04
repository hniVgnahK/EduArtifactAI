package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Response.DashboardStatsResponse;
import com.fabulous.edu_minigame.dto.Response.GameSessionHistoryResponse;
import com.fabulous.edu_minigame.dto.Response.QuestionAnalysisResponse;

import java.util.List;
import java.util.UUID;

/**
 * Service cung cap cac thong ke va phan tich cho Teacher Dashboard.
 * Tuong thich voi SOLID principles: Interface-based design.
 */
public interface AnalyticsService {

    /**
     * Lay thong ke tong quan cho dashboard cua giao vien hien tai.
     *
     * @param teacherId ID cua giao vien
     * @return DashboardStatsResponse chua cac metrics tong hop
     */
    DashboardStatsResponse getDashboardStats(UUID teacherId);

    /**
     * Lay lich su cac game session ma giao vien da tao.
     *
     * @param teacherId ID cua giao vien
     * @return Danh sach GameSessionHistoryResponse
     */
    List<GameSessionHistoryResponse> getGameSessionHistory(UUID teacherId);

    /**
     * Phan tich cac cau hoi kho (correct rate thap) cua mot artifact.
     *
     * @param artifactId ID cua game artifact
     * @param teacherId ID cua giao vien (de verify ownership)
     * @return Danh sach QuestionAnalysisResponse
     */
    List<QuestionAnalysisResponse> getDifficultQuestions(UUID artifactId, UUID teacherId);
}
