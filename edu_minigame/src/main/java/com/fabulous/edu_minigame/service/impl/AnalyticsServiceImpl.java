package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.DashboardStatsDTO;
import com.fabulous.edu_minigame.dto.GameSessionHistoryDTO;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.GameRoomRepository;
import com.fabulous.edu_minigame.repository.ParticipantScoreRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.service.AnalyticsService;
import com.fabulous.edu_minigame.service.ExportService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Implementation của AnalyticsService
 * Xử lý logic tính toán thống kê, phân tích dữ liệu
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AnalyticsServiceImpl implements AnalyticsService {

    private final GameArtifactRepository artifactRepository;
    private final GameRoomRepository roomRepository;
    private final ParticipantScoreRepository participantScoreRepository;
    private final UserRepository userRepository;
    private final ExportService exportService;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional(readOnly = true)
    public DashboardStatsDTO getDashboardStatsByUsername(String username) {
        log.info("[AnalyticsService] Calculating dashboard stats for user: {}", username);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID teacherId = user.getId();

        // Lấy tất cả artifacts của user
        List<GameArtifact> artifacts = artifactRepository.findByLectureUserOrderByCreatedAtDesc(user);
        
        // Lấy tất cả rooms của user
        List<GameRoom> rooms = roomRepository.findAllRoomsByTeacher(teacherId);
        
        // Tính toán game type distribution
        Map<String, Integer> gameTypeDistribution = artifacts.stream()
                .collect(Collectors.groupingBy(
                        GameArtifact::getArtifactType,
                        Collectors.collectingAndThen(Collectors.counting(), Long::intValue)
                ));

        // Lấy tất cả participants từ các rooms
        List<UUID> roomIds = rooms.stream().map(GameRoom::getId).collect(Collectors.toList());
        List<ParticipantScore> allParticipants = roomIds.isEmpty() ? 
                Collections.emptyList() : 
                participantScoreRepository.findByRoomIdIn(roomIds);

        // Tính average score
        Double averageScore = allParticipants.stream()
                .mapToInt(ParticipantScore::getScore)
                .average()
                .orElse(0.0);

        // Đếm unique students
        Set<String> uniqueStudents = allParticipants.stream()
                .map(ParticipantScore::getStudentName)
                .collect(Collectors.toSet());

        return DashboardStatsDTO.builder()
                .totalGamesCreated(artifacts.size())
                .totalSessionsPlayed(rooms.size())
                .totalStudentsParticipated(uniqueStudents.size())
                .averageScore(Math.round(averageScore * 100.0) / 100.0)
                .gameTypeDistribution(gameTypeDistribution)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<GameSessionHistoryDTO> getSessionHistoryByUsername(String username) {
        log.info("[AnalyticsService] Getting session history for user: {}", username);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID teacherId = user.getId();
        List<GameRoom> rooms = roomRepository.findAllRoomsByTeacher(teacherId);

        return rooms.stream().map(room -> {
            // Lấy participants của room
            List<ParticipantScore> participants = participantScoreRepository.findByGameRoom(room);
            
            // Tính average score
            Double avgScore = participants.stream()
                    .mapToInt(ParticipantScore::getScore)
                    .average()
                    .orElse(0.0);

            return GameSessionHistoryDTO.builder()
                    .roomCode(room.getRoomCode())
                    .artifactId(room.getGameArtifact().getId().toString())
                    .artifactTitle(room.getGameArtifact().getTitle())
                    .gameType(room.getGameArtifact().getArtifactType())
                    .createdAt(room.getCreatedAt())
                    .participantCount(participants.size())
                    .averageScore(Math.round(avgScore * 100.0) / 100.0)
                    .hasStarted(room.getStatus().name().equals("IN_PROGRESS") || room.getStatus().name().equals("FINISHED"))
                    .hasEnded(room.getStatus().name().equals("FINISHED"))
                    .build();
        }).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<QuestionAnalysisDTO> getQuestionAnalysisByUsername(String artifactId, String username) {
        log.info("[AnalyticsService] Analyzing questions for artifact: {}", artifactId);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID artifactUUID = UUID.fromString(artifactId);
        UUID teacherUUID = user.getId();

        // Verify ownership
        GameArtifact artifact = artifactRepository.findById(artifactUUID)
                .orElseThrow(() -> new ResourceNotFoundException("Artifact not found"));
        
        if (!artifact.getLecture().getUser().getId().equals(teacherUUID)) {
            throw new ResourceNotFoundException("Artifact not found");
        }

        // Parse content JSON để lấy danh sách câu hỏi
        List<QuestionAnalysisDTO> analysis = new ArrayList<>();
        
        try {
            JsonNode contentNode = objectMapper.readTree(artifact.getContentJson());
            JsonNode questionsNode = null;

            // Xử lý các format khác nhau
            if (contentNode.isArray()) {
                questionsNode = contentNode; // Speed Quiz format cũ
            } else if (contentNode.has("questions")) {
                questionsNode = contentNode.get("questions");
            } else if (contentNode.has("pairs")) {
                // Matching game - skip for now
                return analysis;
            } else if (contentNode.has("clues")) {
                // Crossword - skip for now
                return analysis;
            }

            if (questionsNode == null || !questionsNode.isArray()) {
                return analysis;
            }

            // Phân tích từng câu hỏi
            for (int i = 0; i < questionsNode.size(); i++) {
                JsonNode questionNode = questionsNode.get(i);
                String questionText = questionNode.has("question") ? 
                        questionNode.get("question").asText() : 
                        questionNode.get("questionText").asText("");
                
                // TODO: Implement answer tracking logic
                
                analysis.add(QuestionAnalysisDTO.builder()
                        .questionIndex(i)
                        .questionText(questionText)
                        .correctRate(0.0)
                        .totalAnswers(0)
                        .answerDistribution(new HashMap<>())
                        .build());
            }

        } catch (Exception e) {
            log.error("[AnalyticsService] Error parsing content JSON", e);
        }

        return analysis;
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportArtifactAnalysisExcelByUsername(String artifactId, String username) {
        log.info("[AnalyticsService] Exporting Excel for artifact: {}", artifactId);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID artifactUUID = UUID.fromString(artifactId);
        UUID teacherUUID = user.getId();

        // Verify ownership
        GameArtifact artifact = artifactRepository.findById(artifactUUID)
                .orElseThrow(() -> new ResourceNotFoundException("Artifact not found"));
        
        if (!artifact.getLecture().getUser().getId().equals(teacherUUID)) {
            throw new ResourceNotFoundException("Artifact not found");
        }

        // Lấy analysis data
        List<QuestionAnalysisDTO> questionAnalysis = getQuestionAnalysisByUsername(artifactId, username);
        
        // Lấy room statistics
        List<GameRoom> rooms = roomRepository.findByArtifactId(artifactUUID);
        List<GameSessionHistoryDTO> sessions = rooms.stream().map(room -> {
            List<ParticipantScore> participants = participantScoreRepository.findByGameRoom(room);
            Double avgScore = participants.stream()
                    .mapToInt(ParticipantScore::getScore)
                    .average()
                    .orElse(0.0);

            return GameSessionHistoryDTO.builder()
                    .roomCode(room.getRoomCode())
                    .artifactId(artifact.getId().toString())
                    .artifactTitle(artifact.getTitle())
                    .gameType(artifact.getArtifactType())
                    .createdAt(room.getCreatedAt())
                    .participantCount(participants.size())
                    .averageScore(avgScore)
                    .hasStarted(room.getStatus().name().equals("IN_PROGRESS") || room.getStatus().name().equals("FINISHED"))
                    .hasEnded(room.getStatus().name().equals("FINISHED"))
                    .build();
        }).collect(Collectors.toList());

        // Delegate to ExportService
        return exportService.generateArtifactAnalysisExcel(artifact, sessions, questionAnalysis);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getLeaderboardHistory(String roomCode) {
        log.info("[AnalyticsService] Getting leaderboard history for room: {}", roomCode);

        GameRoom room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));

        List<ParticipantScore> participants = participantScoreRepository.findByRoomIdOrderByScoreDesc(room.getId());

        // Build leaderboard snapshot
        List<Map<String, Object>> history = new ArrayList<>();
        int rank = 1;
        for (ParticipantScore p : participants) {
            Map<String, Object> entry = new HashMap<>();
            entry.put("rank", rank++);
            entry.put("playerName", p.getStudentName());
            entry.put("score", p.getScore());
            entry.put("createdAt", p.getCreatedAt());
            history.add(entry);
        }

        return history;
    }
}
