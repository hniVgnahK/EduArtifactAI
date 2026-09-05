package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Response.DashboardStatsResponse;
import com.fabulous.edu_minigame.dto.Response.GameSessionHistoryResponse;
import com.fabulous.edu_minigame.dto.Response.QuestionAnalysisResponse;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.GameRoomRepository;
import com.fabulous.edu_minigame.repository.ParticipantScoreRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class AnalyticsServiceImpl implements AnalyticsService {

    private final GameArtifactRepository gameArtifactRepository;
    private final GameRoomRepository gameRoomRepository;
    private final ParticipantScoreRepository participantScoreRepository;
    private final ObjectMapper objectMapper;

    @Override
    public DashboardStatsResponse getDashboardStats(UUID teacherId) {
        log.info("Lay thong ke dashboard cho giao vien: {}", teacherId);

        // Tong so game artifacts da tao - count manually
        long totalGamesCreated = gameRoomRepository.countTotalRoomsByTeacher(teacherId);

        // Tong so session da choi
        long totalSessionsPlayed = gameRoomRepository.countPlayedSessionsByTeacher(teacherId);

        // Tong so hoc sinh tham gia
        long totalStudentsParticipated = participantScoreRepository.countTotalParticipantsByTeacher(teacherId);

        // Diem trung binh
        Double averageScore = participantScoreRepository.getAverageScoreByTeacher(teacherId);

        // Phan bo theo loai game
        List<Object[]> typeDistribution = gameArtifactRepository.countArtifactsByTypeForTeacher(teacherId);
        Map<String, Integer> gameTypeDistribution = new HashMap<>();
        for (Object[] row : typeDistribution) {
            String type = (String) row[0];
            Long count = (Long) row[1];
            gameTypeDistribution.put(type, count.intValue());
        }

        DashboardStatsResponse stats = new DashboardStatsResponse();
        stats.setTotalGamesCreated((int) totalGamesCreated);
        stats.setTotalSessionsPlayed((int) totalSessionsPlayed);
        stats.setTotalStudentsParticipated((int) totalStudentsParticipated);
        stats.setAverageScore(averageScore != null ? averageScore : 0.0);
        stats.setGameTypeDistribution(gameTypeDistribution);

        log.info("Dashboard stats: {} games, {} sessions, {} students, avg score: {}",
                totalGamesCreated, totalSessionsPlayed, totalStudentsParticipated, stats.getAverageScore());

        return stats;
    }

    @Override
    public List<GameSessionHistoryResponse> getGameSessionHistory(UUID teacherId) {
        log.info("Lay lich su session cho giao vien: {}", teacherId);

        List<GameRoom> rooms = gameRoomRepository.findAllRoomsByTeacher(teacherId);

        return rooms.stream()
                .map(room -> {
                    GameSessionHistoryResponse history = new GameSessionHistoryResponse();
                    history.setRoomCode(room.getRoomCode());
                    history.setArtifactTitle(room.getGameArtifact().getTitle());
                    history.setGameType(room.getGameArtifact().getArtifactType());
                    history.setCreatedAt(room.getCreatedAt());
                    history.setStatus(room.getStatus().name());
                    
                    // Check if game has started based on status
                    boolean hasStarted = room.getStatus().name().equals("PLAYING") 
                                      || room.getStatus().name().equals("FINISHED");

                    // Tinh so participant va diem trung binh
                    List<ParticipantScore> scores = room.getParticipantScores();
                    history.setParticipantCount(scores.size());

                    if (!scores.isEmpty()) {
                        double avgScore = scores.stream()
                                .mapToDouble(ParticipantScore::getScore)
                                .average()
                                .orElse(0.0);
                        history.setAverageScore(avgScore);
                    } else {
                        history.setAverageScore(0.0);
                    }

                    return history;
                })
                .collect(Collectors.toList());
    }

    @Override
    public List<QuestionAnalysisResponse> getDifficultQuestions(UUID artifactId, UUID teacherId) {
        log.info("Phan tich cau hoi cho artifact: {}", artifactId);

        // Tim tat ca rooms da choi artifact nay
        List<GameRoom> rooms = gameRoomRepository.findAllRoomsByTeacher(teacherId).stream()
                .filter(room -> room.getGameArtifact().getId().equals(artifactId))
                .collect(Collectors.toList());

        if (rooms.isEmpty()) {
            log.warn("Khong co room nao da choi artifact {}", artifactId);
            return Collections.emptyList();
        }

        // Lay tat ca participant scores
        List<ParticipantScore> allScores = rooms.stream()
                .flatMap(room -> room.getParticipantScores().stream())
                .collect(Collectors.toList());

        if (allScores.isEmpty()) {
            log.warn("Khong co participant score nao cho artifact {}", artifactId);
            return Collections.emptyList();
        }

        // Placeholder implementation - return empty for now
        // Real implementation would parse contentJson from GameArtifact and analyze participant answers
        log.info("Question analysis hien tai chua ho tro day du - can them answersJson field trong ParticipantScore");
        
        return Collections.emptyList();
    }

    /**
     * Inner class de luu tru thong ke tam thoi cho moi cau hoi.
     */
    private static class QuestionStats {
        private final int questionIndex;
        private int totalAnswers = 0;
        private int correctAnswers = 0;

        public QuestionStats(int questionIndex) {
            this.questionIndex = questionIndex;
        }

        public void incrementTotal() {
            this.totalAnswers++;
        }

        public void incrementCorrect() {
            this.correctAnswers++;
        }

        public int getQuestionIndex() {
            return questionIndex;
        }

        public int getTotalAnswers() {
            return totalAnswers;
        }

        public int getCorrectAnswers() {
            return correctAnswers;
        }
    }
}
