package com.fabulous.edu_minigame.websocket;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * WebSocket event wrapper cho tat ca cac su kien game.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WebSocketEvent {
    private String eventType;
    private Map<String, Object> data;
    private String roomCode;

    @Builder.Default
    private LocalDateTime timestamp = LocalDateTime.now();

    // Event types
    public static final String PARTICIPANT_JOINED = "participant_joined";
    public static final String PARTICIPANT_LEFT = "participant_left";
    public static final String GAME_STARTED = "game_started";
    public static final String GAME_ENDED = "game_ended";
    public static final String SCORE_UPDATE = "score_update";
    public static final String QUESTION_CHANGED = "question_changed";
    public static final String LEADERBOARD_UPDATE = "leaderboard_update";
    public static final String ERROR = "error";
}
