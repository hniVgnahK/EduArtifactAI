package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.DashboardStatsDTO;
import com.fabulous.edu_minigame.dto.GameSessionHistoryDTO;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import com.fabulous.edu_minigame.entity.QuestionAnswer;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.GameRoomRepository;
import com.fabulous.edu_minigame.repository.ParticipantScoreRepository;
import com.fabulous.edu_minigame.repository.QuestionAnswerRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.service.AnalyticsService;
import com.fabulous.edu_minigame.service.ExportService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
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
    private final QuestionAnswerRepository questionAnswerRepository;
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

        // Tính điểm trung bình riêng theo từng loại game (cho biểu đồ so sánh)
        Map<String, Double> averageScoreByGameType = allParticipants.stream()
                .collect(Collectors.groupingBy(
                        ps -> ps.getGameRoom().getGameArtifact().getArtifactType(),
                        Collectors.averagingInt(ParticipantScore::getScore)
                ));
        averageScoreByGameType.replaceAll((type, avg) -> Math.round(avg * 100.0) / 100.0);

        return DashboardStatsDTO.builder()
                .totalGamesCreated(artifacts.size())
                .totalSessionsPlayed(rooms.size())
                .totalStudentsParticipated(uniqueStudents.size())
                .averageScore(Math.round(averageScore * 100.0) / 100.0)
                .gameTypeDistribution(gameTypeDistribution)
                .averageScoreByGameType(averageScoreByGameType)
                .averageScore(Math.round(averageScore * 100.0) / 100.0)
                .gameTypeDistribution(gameTypeDistribution)
                .averageScoreByGameType(averageScoreByGameType)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<GameSessionHistoryDTO> getSessionHistoryByUsername(
            String username, String gameType, LocalDateTime fromDate, LocalDateTime toDate, Pageable pageable) {
        log.info("[AnalyticsService] Getting session history for user: {}, gameType={}, fromDate={}, toDate={}, page={}",
                username, gameType, fromDate, toDate, pageable);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UUID teacherId = user.getId();
        Page<GameRoom> roomsPage = roomRepository.findAllRoomsByTeacherFiltered(
                teacherId, gameType, fromDate, toDate, pageable);

        return roomsPage.map(this::mapRoomToSessionHistoryDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GameSessionHistoryDTO> getSessionTrendByUsername(String username) {
        log.info("[AnalyticsService] Getting session trend for user: {}", username);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UUID teacherId = user.getId();
        // Lấy tối đa 100 phiên gần nhất cho biểu đồ xu hướng (nhẹ, không phân trang)
        List<GameRoom> rooms = roomRepository.findAllRoomsByTeacher(teacherId);
        List<GameRoom> limitedRooms = rooms.size() > 100 ? rooms.subList(0, 100) : rooms;

        return limitedRooms.stream()
                .map(this::mapRoomToSessionHistoryDTO)
                .collect(Collectors.toList());
    }

    /**
     * Map GameRoom entity sang GameSessionHistoryDTO, tính average score cho room đó.
     */
    private GameSessionHistoryDTO mapRoomToSessionHistoryDTO(GameRoom room) {
        List<ParticipantScore> participants = participantScoreRepository.findByGameRoom(room);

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
                .hasStarted(room.getStatus().name().equals("PLAYING") || room.getStatus().name().equals("FINISHED"))
                .hasEnded(room.getStatus().name().equals("FINISHED"))
                .build();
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

        // Lấy tất cả câu trả lời thực tế của học sinh cho artifact này, group theo questionIndex
        List<QuestionAnswer> allAnswers = questionAnswerRepository.findByGameArtifactId(artifactUUID);
        Map<Integer, List<QuestionAnswer>> answersByQuestionIndex = allAnswers.stream()
                .collect(Collectors.groupingBy(QuestionAnswer::getQuestionIndex));

        // Parse content JSON để lấy danh sách câu hỏi/cặp/từ
        List<QuestionAnalysisDTO> analysis = new ArrayList<>();
        
        try {
            JsonNode contentNode = objectMapper.readTree(artifact.getContentJson());
            JsonNode itemsNode = null;
            String textField = "question";

            // Xử lý các format khác nhau theo loại game
            if (contentNode.isArray()) {
                itemsNode = contentNode; // Speed Quiz format cũ
            } else if (contentNode.has("questions")) {
                itemsNode = contentNode.get("questions"); // Speed Quiz
            } else if (contentNode.has("pairs")) {
                itemsNode = contentNode.get("pairs"); // Matching Pair
                textField = "term";
            } else if (contentNode.has("clues")) {
                itemsNode = contentNode.get("clues"); // Crossword
                textField = "clue";
            }

            if (itemsNode == null || !itemsNode.isArray()) {
                return analysis;
            }

            // Phân tích từng câu hỏi/cặp/từ dựa trên dữ liệu trả lời thực tế
            for (int i = 0; i < itemsNode.size(); i++) {
                JsonNode itemNode = itemsNode.get(i);

                // Matching/Crossword dùng "id" của item làm questionIndex, Speed Quiz dùng thứ tự i
                int questionIndex = itemNode.has("id") ? itemNode.get("id").asInt() : i;

                String questionText = resolveQuestionText(itemNode, textField);

                List<QuestionAnswer> questionAnswers = answersByQuestionIndex.getOrDefault(
                        questionIndex, Collections.emptyList());

                int totalAnswers = questionAnswers.size();
                int correctAnswers = (int) questionAnswers.stream()
                        .filter(qa -> Boolean.TRUE.equals(qa.getIsCorrect()))
                        .count();
                double correctRate = totalAnswers > 0 ? (double) correctAnswers / totalAnswers : 0.0;

                // answerDistribution chỉ có ý nghĩa với Speed Quiz (option A/B/C/D)
                // Matching/Crossword không có concept "chọn option" nên để rỗng
                Map<String, Integer> answerDistribution = questionAnswers.stream()
                        .filter(qa -> qa.getSelectedAnswer() != null)
                        .collect(Collectors.groupingBy(
                                qa -> String.valueOf(qa.getSelectedAnswer()),
                                Collectors.collectingAndThen(Collectors.counting(), Long::intValue)
                        ));

                analysis.add(QuestionAnalysisDTO.builder()
                        .questionIndex(questionIndex)
                        .questionText(questionText)
                        .correctRate(Math.round(correctRate * 10000.0) / 10000.0)
                        .totalAnswers(totalAnswers)
                        .answerDistribution(answerDistribution)
                        .build());
            }

        } catch (Exception e) {
            log.error("[AnalyticsService] Error parsing content JSON", e);
        }

        return analysis;
    }

    /**
     * Lấy nội dung text hiển thị cho câu hỏi/cặp/từ, ưu tiên field chính, fallback sang các field phổ biến khác.
     */
    private String resolveQuestionText(JsonNode itemNode, String primaryField) {
        if (itemNode.has(primaryField)) {
            return itemNode.get(primaryField).asText("");
        }
        if (itemNode.has("questionText")) {
            return itemNode.get("questionText").asText("");
        }
        return "";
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
    public List<QuestionAnalysisDTO> getQuestionAnalysisByRoomCode(String roomCode, String username) {
        log.info("[AnalyticsService] Analyzing questions for session: {}", roomCode);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID teacherUUID = user.getId();

        // Verify ownership: check xem room này có thuộc về giáo viên này không
        GameRoom room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));
        
        if (!room.getHostUser().getId().equals(teacherUUID)) {
            throw new ResourceNotFoundException("Room not found");
        }

        GameArtifact artifact = room.getGameArtifact();

        // Lấy câu trả lời CHỈ của session này (theo roomCode)
        List<QuestionAnswer> allAnswers = questionAnswerRepository.findByRoomCode(roomCode);
        Map<Integer, List<QuestionAnswer>> answersByQuestionIndex = allAnswers.stream()
                .collect(Collectors.groupingBy(QuestionAnswer::getQuestionIndex));

        // Parse content JSON để lấy danh sách câu hỏi/cặp/từ
        List<QuestionAnalysisDTO> analysis = new ArrayList<>();
        
        try {
            JsonNode contentNode = objectMapper.readTree(artifact.getContentJson());
            JsonNode itemsNode = null;
            String textField = "question";

            // Xử lý các format khác nhau theo loại game
            if (contentNode.isArray()) {
                itemsNode = contentNode; // Speed Quiz format cũ
            } else if (contentNode.has("questions")) {
                itemsNode = contentNode.get("questions"); // Speed Quiz
            } else if (contentNode.has("pairs")) {
                itemsNode = contentNode.get("pairs"); // Matching Pair
                textField = "term";
            } else if (contentNode.has("clues")) {
                itemsNode = contentNode.get("clues"); // Crossword
                textField = "clue";
            }

            if (itemsNode == null || !itemsNode.isArray()) {
                return analysis;
            }

            // Phân tích từng câu hỏi/cặp/từ dựa trên dữ liệu trả lời thực tế
            for (int i = 0; i < itemsNode.size(); i++) {
                JsonNode itemNode = itemsNode.get(i);

                // Matching/Crossword dùng "id" của item làm questionIndex, Speed Quiz dùng thứ tự i
                int questionIndex = itemNode.has("id") ? itemNode.get("id").asInt() : i;

                String questionText = resolveQuestionText(itemNode, textField);

                List<QuestionAnswer> questionAnswers = answersByQuestionIndex.getOrDefault(
                        questionIndex, Collections.emptyList());

                int totalAnswers = questionAnswers.size();
                int correctAnswers = (int) questionAnswers.stream()
                        .filter(qa -> Boolean.TRUE.equals(qa.getIsCorrect()))
                        .count();
                double correctRate = totalAnswers > 0 ? (double) correctAnswers / totalAnswers : 0.0;

                // answerDistribution chỉ có ý nghĩa với Speed Quiz (option A/B/C/D)
                Map<String, Integer> answerDistribution = questionAnswers.stream()
                        .filter(qa -> qa.getSelectedAnswer() != null)
                        .collect(Collectors.groupingBy(
                                qa -> String.valueOf(qa.getSelectedAnswer()),
                                Collectors.collectingAndThen(Collectors.counting(), Long::intValue)
                        ));

                analysis.add(QuestionAnalysisDTO.builder()
                        .questionIndex(questionIndex)
                        .questionText(questionText)
                        .correctRate(Math.round(correctRate * 10000.0) / 10000.0)
                        .totalAnswers(totalAnswers)
                        .answerDistribution(answerDistribution)
                        .build());
            }

        } catch (Exception e) {
            log.error("[AnalyticsService] Error parsing content JSON", e);
        }

        return analysis;
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportSessionAnalysisExcel(String roomCode, String username) {
        log.info("[AnalyticsService] Exporting Excel for session: {}", roomCode);

        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        UUID teacherUUID = user.getId();

        // Verify ownership
        GameRoom room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));
        
        if (!room.getHostUser().getId().equals(teacherUUID)) {
            throw new ResourceNotFoundException("Room not found");
        }

        GameArtifact artifact = room.getGameArtifact();

        // Lấy analysis data cho session này
        List<QuestionAnalysisDTO> questionAnalysis = getQuestionAnalysisByRoomCode(roomCode, username);
        
        // Lấy session info
        List<ParticipantScore> participants = participantScoreRepository.findByGameRoom(room);
        Double avgScore = participants.stream()
                .mapToInt(ParticipantScore::getScore)
                .average()
                .orElse(0.0);

        GameSessionHistoryDTO session = GameSessionHistoryDTO.builder()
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

        // Delegate to ExportService (pass single session as list)
        return exportService.generateArtifactAnalysisExcel(artifact, List.of(session), questionAnalysis);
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
