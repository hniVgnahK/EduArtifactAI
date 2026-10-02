package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.Request.AnswerDetail;
import com.fabulous.edu_minigame.dto.Request.CreateRoomRequest;
import com.fabulous.edu_minigame.dto.Request.JoinRoomRequest;
import com.fabulous.edu_minigame.dto.Response.GameRoomResponse;
import com.fabulous.edu_minigame.dto.Response.JoinRoomResponse;
import com.fabulous.edu_minigame.dto.Response.LeaderboardResponse;
import com.fabulous.edu_minigame.dto.Response.ParticipantInfo;
import com.fabulous.edu_minigame.dto.Response.ParticipantScoreResponse;
import com.fabulous.edu_minigame.dto.Response.RoomQuestionsResponse;
import com.fabulous.edu_minigame.entity.Enum.RoomStatus;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import com.fabulous.edu_minigame.entity.QuestionAnswer;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.exception.RoomException;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.GameRoomRepository;
import com.fabulous.edu_minigame.repository.ParticipantScoreRepository;
import com.fabulous.edu_minigame.repository.QuestionAnswerRepository;
import com.fabulous.edu_minigame.service.GameRoomService;
import com.fabulous.edu_minigame.websocket.GameWebSocketHandler;
import com.fabulous.edu_minigame.websocket.WebSocketEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

/**
 * Game room service implementation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GameRoomServiceImpl implements GameRoomService {
    private final GameRoomRepository gameRoomRepository;
    private final GameArtifactRepository gameArtifactRepository;
    private final ParticipantScoreRepository participantScoreRepository;
    private final QuestionAnswerRepository questionAnswerRepository;
    private final GameWebSocketHandler webSocketHandler;
    private final com.fabulous.edu_minigame.repository.UserRepository userRepository;

    private static final String ROOM_CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int ROOM_CODE_LENGTH = 6;

    @Override
    @Transactional
    public GameRoomResponse createRoom(CreateRoomRequest request) {
        log.info("Tao phong choi moi cho artifact ID: {}", request.getArtifactId());

        GameArtifact artifact = gameArtifactRepository.findById(request.getArtifactId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + request.getArtifactId()));

        // Get current authenticated user from SecurityContext
        org.springframework.security.core.Authentication authentication = 
            org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        
        String userEmail = authentication.getName();
        com.fabulous.edu_minigame.entity.User currentUser = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Cannot find authenticated user"));

        String roomCode = generateUniqueRoomCode();

        GameRoom room = new GameRoom();
        room.setRoomCode(roomCode);
        room.setStatus(RoomStatus.WAITING);
        room.setGameArtifact(artifact);
        room.setHostUser(currentUser);

        if (request.getMaxPlayers() != null) {
            room.setMaxPlayers(request.getMaxPlayers());
        }
        if (request.getTimeLimitSeconds() != null) {
            room.setTimeLimitSeconds(request.getTimeLimitSeconds());
        }

        GameRoom savedRoom = gameRoomRepository.save(room);
        log.info("Da tao phong choi thanh cong - roomCode={}, roomId={}, hostUserId={}, maxPlayers={}, timeLimit={}",
                roomCode, savedRoom.getId(), savedRoom.getHostUser().getId(), savedRoom.getMaxPlayers(), savedRoom.getTimeLimitSeconds());

        return mapToResponse(savedRoom);
    }

    @Override
    @Transactional(readOnly = true)
    public GameRoomResponse getRoomByCode(String roomCode) {
        log.info("Tim phong choi theo ma: {}", roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        return mapToResponse(room);
    }

    @Override
    @Transactional
    public JoinRoomResponse joinRoom(String roomCode, JoinRoomRequest request) {
        log.info("Hoc sinh {} tham gia phong {}", request.getPlayerName(), roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        if (room.getStatus() == RoomStatus.FINISHED) {
            throw new RoomException("Phong choi da ket thuc, khong the tham gia.");
        }

        if (room.getStatus() == RoomStatus.PLAYING) {
            throw new RoomException("Game da dien ra, khong the gia nhap.");
        }

        ParticipantScore participant = new ParticipantScore();
        participant.setStudentName(request.getPlayerName());
        participant.setScore(0);
        participant.setStreak(0);
        participant.setGameRoom(room);

        ParticipantScore savedParticipant = participantScoreRepository.save(participant);
        log.info("Hoc sinh {} da tham gia phong {} thanh cong, participantId={}",
                request.getPlayerName(), roomCode, savedParticipant.getId());

        List<ParticipantInfo> participants = participantScoreRepository.findByGameRoom(room).stream()
                .map(ps -> ParticipantInfo.builder()
                        .id(ps.getId())
                        .playerName(ps.getStudentName())
                        .joinedAt(ps.getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        webSocketHandler.broadcastToRoom(roomCode, WebSocketEvent.builder()
                .eventType(WebSocketEvent.PARTICIPANT_JOINED)
                .roomCode(roomCode)
                .data(Map.of(
                        "participantId", savedParticipant.getId().toString(),
                        "playerName", savedParticipant.getStudentName(),
                        "participantCount", webSocketHandler.getParticipantCount(roomCode),
                        "participants", participants
                ))
                .build());

        return JoinRoomResponse.builder()
                .participantId(savedParticipant.getId())
                .playerName(savedParticipant.getStudentName())
                .roomCode(room.getRoomCode())
                .artifactTitle(room.getGameArtifact().getTitle())
                .artifactType(room.getGameArtifact().getArtifactType())
                .build();
    }

    @Override
    @Transactional
    public GameRoomResponse startGame(String roomCode) {
        log.info("Giang vien bat dau tro choi: {}", roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        if (room.getStatus() == RoomStatus.PLAYING) {
            throw new RoomException("Tro choi da duoc bat dau.");
        }

        if (room.getStatus() == RoomStatus.FINISHED) {
            throw new RoomException("Tro choi da ket thuc.");
        }

        room.setStatus(RoomStatus.PLAYING);
        GameRoom savedRoom = gameRoomRepository.save(room);
        log.info("Tro choi da bat dau - roomCode={}", roomCode);

        webSocketHandler.broadcastToRoom(roomCode, WebSocketEvent.builder()
                .eventType(WebSocketEvent.GAME_STARTED)
                .roomCode(roomCode)
                .data(Map.of(
                        "roomCode", roomCode,
                        "artifactTitle", room.getGameArtifact().getTitle(),
                        "artifactType", room.getGameArtifact().getArtifactType()
                ))
                .build());

        return mapToResponse(savedRoom);
    }

    @Override
    @Transactional
    public GameRoomResponse endGame(String roomCode) {
        log.info("Ket thuc tro choi: {}", roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        if (room.getStatus() == RoomStatus.FINISHED) {
            throw new RoomException("Tro choi da duoc ket thuc.");
        }

        room.setStatus(RoomStatus.FINISHED);
        GameRoom savedRoom = gameRoomRepository.save(room);
        log.info("Tro choi da ket thuc - roomCode={}", roomCode);

        LeaderboardResponse leaderboard = getLeaderboard(roomCode);
        webSocketHandler.broadcastToRoom(roomCode, WebSocketEvent.builder()
                .eventType(WebSocketEvent.GAME_ENDED)
                .roomCode(roomCode)
                .data(Map.of(
                        "roomCode", roomCode,
                        "leaderboard", leaderboard.getRankings()
                ))
                .build());

        return mapToResponse(savedRoom);
    }

    @Override
    @Transactional(readOnly = true)
    public LeaderboardResponse getLeaderboard(String roomCode) {
        log.info("Lay bang xep hang phong: {}", roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        List<ParticipantScore> scores = participantScoreRepository.findByGameRoom(room);

        List<ParticipantScoreResponse> rankings = scores.stream()
                .sorted(Comparator.comparingInt(ParticipantScore::getScore).reversed()
                        .thenComparing(Comparator.comparing(ParticipantScore::getTimeSpent,
                                Comparator.nullsLast(Comparator.naturalOrder())))
                        .thenComparing(Comparator.comparing(ParticipantScore::getSubmissionTime, 
                                Comparator.nullsLast(Comparator.naturalOrder()))))
                .map(ps -> ParticipantScoreResponse.builder()
                        .id(ps.getId())
                        .playerName(ps.getStudentName())
                        .score(ps.getScore())
                        .streak(ps.getStreak())
                        .submissionTime(ps.getSubmissionTime())
                        .timeSpent(ps.getTimeSpent())
                        .build())
                .toList();

        int rank = 1;
        for (ParticipantScoreResponse r : rankings) {
            r.setRank(rank++);
        }

        return LeaderboardResponse.builder()
                .roomCode(roomCode)
                .rankings(rankings)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public RoomQuestionsResponse getRoomQuestions(String roomCode) {
        log.info("Lay noi dung game cho phong: {}", roomCode);

        GameRoom room = gameRoomRepository.findByRoomCode(roomCode.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay phong choi voi ma: " + roomCode));

        return RoomQuestionsResponse.builder()
                .roomCode(room.getRoomCode())
                .artifactTitle(room.getGameArtifact().getTitle())
                .artifactType(room.getGameArtifact().getArtifactType())
                .contentJson(room.getGameArtifact().getContentJson())
                .build();
    }

    @Override
    @Transactional
    public ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak) {
        return updateScore(participantId, scoreIncrease, newStreak, null);
    }

    @Override
    @Transactional
    public ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak, Integer timeSpent) {
        return updateScore(participantId, scoreIncrease, newStreak, timeSpent, null);
    }

    @Override
    @Transactional
    public ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak, Integer timeSpent, List<AnswerDetail> answers) {
        ParticipantScore participant = participantScoreRepository.findById(participantId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay nguoi tham gia voi ID: " + participantId));

        participant.setScore(participant.getScore() + scoreIncrease);
        participant.setStreak(newStreak);
        participant.setSubmissionTime(java.time.LocalDateTime.now());
        
        if (timeSpent != null) {
            participant.setTimeSpent(timeSpent);
        }

        ParticipantScore saved = participantScoreRepository.save(participant);
        log.debug("Cap nhat diem nguoi choi {} - diem={}, streak={}, timeSpent={}, submissionTime={}",
                saved.getStudentName(), saved.getScore(), saved.getStreak(), saved.getTimeSpent(), saved.getSubmissionTime());

        // Lưu câu trả lời chi tiết cho Question Analysis (nếu có)
        if (answers != null && !answers.isEmpty()) {
            GameArtifact artifact = saved.getGameRoom().getGameArtifact();
            List<QuestionAnswer> questionAnswers = new ArrayList<>();
            LocalDateTime answeredAt = LocalDateTime.now();
            
            for (AnswerDetail detail : answers) {
                QuestionAnswer qa = new QuestionAnswer();
                qa.setParticipantScore(saved);
                qa.setGameArtifact(artifact);
                qa.setQuestionIndex(detail.getQuestionIndex());
                qa.setSelectedAnswer(detail.getSelectedAnswer());
                qa.setIsCorrect(detail.getIsCorrect());
                qa.setAnsweredAt(answeredAt);
                questionAnswers.add(qa);
            }
            
            questionAnswerRepository.saveAll(questionAnswers);
            log.debug("Luu {} cau tra loi cho Question Analysis - participantId={}, artifactId={}", 
                    questionAnswers.size(), participantId, artifact.getId());
        }

        webSocketHandler.broadcastToRoom(saved.getGameRoom().getRoomCode(), WebSocketEvent.builder()
                .eventType(WebSocketEvent.SCORE_UPDATE)
                .roomCode(saved.getGameRoom().getRoomCode())
                .data(Map.of(
                        "participantId", saved.getId().toString(),
                        "playerName", saved.getStudentName(),
                        "score", saved.getScore(),
                        "streak", saved.getStreak(),
                        "timeSpent", saved.getTimeSpent() != null ? saved.getTimeSpent() : 0
                ))
                .build());

        return ParticipantScoreResponse.builder()
                .id(saved.getId())
                .playerName(saved.getStudentName())
                .score(saved.getScore())
                .streak(saved.getStreak())
                .submissionTime(saved.getSubmissionTime())
                .timeSpent(saved.getTimeSpent())
                .build();
    }

    private String generateUniqueRoomCode() {
        String roomCode;
        int attempts = 0;
        do {
            StringBuilder code = new StringBuilder(ROOM_CODE_LENGTH);
            ThreadLocalRandom current = ThreadLocalRandom.current();
            for (int i = 0; i < ROOM_CODE_LENGTH; i++) {
                code.append(ROOM_CODE_CHARACTERS.charAt(current.nextInt(ROOM_CODE_CHARACTERS.length())));
            }
            roomCode = code.toString();
            attempts++;
            if (attempts > 10) {
                throw new RoomException("Khong the tao ma phong ngau nhien. Vui long thu lai.");
            }
        } while (gameRoomRepository.findByRoomCode(roomCode).isPresent());

        return roomCode;
    }

    private GameRoomResponse mapToResponse(GameRoom room) {
        List<ParticipantScore> scores = participantScoreRepository.findByGameRoom(room);
        int participantCount = scores.size();

        List<ParticipantInfo> participants = scores.stream()
                .map(ps -> ParticipantInfo.builder()
                        .id(ps.getId())
                        .playerName(ps.getStudentName())
                        .joinedAt(ps.getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        return GameRoomResponse.builder()
                .id(room.getId().getMostSignificantBits())
                .roomCode(room.getRoomCode())
                .status(room.getStatus().name())
                .artifactTitle(room.getGameArtifact().getTitle())
                .artifactType(room.getGameArtifact().getArtifactType())
                .participantCount(participantCount)
                .maxPlayers(room.getMaxPlayers())
                .timeLimitSeconds(room.getTimeLimitSeconds())
                .hostUserId(room.getHostUser() != null ? room.getHostUser().getId().toString() : null)
                .participants(participants)
                .build();
    }
}
