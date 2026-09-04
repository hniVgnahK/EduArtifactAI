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

        // Tong so game artifacts da tao
        long totalGamesCreated = gameArtifactRepository.countByLectureUserId(teacherId);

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
                    history.setArtifactType(room.getGameArtifact().getArtifactType());
                    history.setCreatedAt(room.getCreatedAt());
                    history.setStartedAt(room.getStartedAt());

                    // Tinh so participant va diem trung binh
                    List<ParticipantScore> scores = room.getParticipantScores();
                    history.setParticipantsCount(scores.size());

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
    public List<QuestionAnalysisResponse> getQuestionAnalysis(UUID artifactId) {
        log.info("Phan tich cau hoi cho artifact: {}", artifactId);

        // Tim tat ca rooms da choi artifact nay
        List<GameRoom> rooms = gameRoomRepository.findByGameArtifactId(artifactId);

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

        // Parse answers_json tu tat ca participants de phan tich
        Map<Integer, QuestionStats> questionStatsMap = new HashMap<>();

        for (ParticipantScore score : allScores) {
            String answersJson = score.getAnswersJson();
            if (answersJson == null || answersJson.isEmpty()) {
                continue;
            }

            try {
                JsonNode answersArray = objectMapper.readTree(answersJson);
                for (int i = 0; i < answersArray.size(); i++) {
                    JsonNode answerNode = answersArray.get(i);
                    int questionIndex = answerNode.get("questionIndex").asInt();
                    boolean isCorrect = answerNode.get("isCorrect").asBoolean();

                    questionStatsMap.putIfAbsent(questionIndex, new QuestionStats(questionIndex));
                    QuestionStats stats = questionStatsMap.get(questionIndex);
                    stats.incrementTotal();
                    if (isCorrect) {
                        stats.incrementCorrect();
                    }
                }
            } catch (Exception e) {
                log.error("Loi parse answersJson cho score {}: {}", score.getId(), e.getMessage());
            }
        }

        // Chuyen thanh list response
        List<QuestionAnalysisResponse> analysisResponses = new ArrayList<>();
        for (QuestionStats stats : questionStatsMap.values()) {
            QuestionAnalysisResponse response = new QuestionAnalysisResponse();
            response.setQuestionIndex(stats.getQuestionIndex());
            response.setQuestionText("Cau " + (stats.getQuestionIndex() + 1)); // Placeholder
            response.setTotalAnswers(stats.getTotalAnswers());
            response.setCorrectAnswers(stats.getCorrectAnswers());

            double correctRate = stats.getTotalAnswers() > 0
                    ? (double) stats.getCorrectAnswers() / stats.getTotalAnswers() * 100.0
                    : 0.0;
            response.setCorrectRate(correctRate);

            analysisResponses.add(response);
        }

        // Sort theo correct rate (thap nhat truoc - cau kho nhat)
        analysisResponses.sort(Comparator.comparingDouble(QuestionAnalysisResponse::getCorrectRate));

        log.info("Phan tich xong {} cau hoi cho artifact {}", analysisResponses.size(), artifactId);
        return analysisResponses;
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
