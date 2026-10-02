package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.AnswerDetail;
import com.fabulous.edu_minigame.dto.Request.CreateRoomRequest;
import com.fabulous.edu_minigame.dto.Request.JoinRoomRequest;
import com.fabulous.edu_minigame.dto.Response.GameRoomResponse;
import com.fabulous.edu_minigame.dto.Response.JoinRoomResponse;
import com.fabulous.edu_minigame.dto.Response.LeaderboardResponse;
import com.fabulous.edu_minigame.dto.Response.ParticipantScoreResponse;
import com.fabulous.edu_minigame.dto.Response.RoomQuestionsResponse;

import java.util.List;
import java.util.UUID;

/**
 * Interface for game room service.
 * Implementations: GameRoomServiceImpl
 */
public interface GameRoomService {

    /**
     * Create a new game room with random PIN code and optional config.
     */
    GameRoomResponse createRoom(CreateRoomRequest request);

    /**
     * Get room info by PIN code.
     */
    GameRoomResponse getRoomByCode(String roomCode);

    /**
     * Student joins a game room.
     */
    JoinRoomResponse joinRoom(String roomCode, JoinRoomRequest request);

    /**
     * Teacher starts the game.
     */
    GameRoomResponse startGame(String roomCode);

    /**
     * End the game.
     */
    GameRoomResponse endGame(String roomCode);

    /**
     * Get room leaderboard.
     */
    LeaderboardResponse getLeaderboard(String roomCode);

    /**
     * Get game content for player.
     */
    RoomQuestionsResponse getRoomQuestions(String roomCode);

    /**
     * Update player score.
     */
    ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak);

    /**
     * Update player score with optional timeSpent.
     */
    ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak, Integer timeSpent);

    /**
     * Update player score with optional timeSpent and answer details for Question Analysis tracking.
     */
    ParticipantScoreResponse updateScore(UUID participantId, int scoreIncrease, int newStreak, Integer timeSpent, List<AnswerDetail> answers);
}
