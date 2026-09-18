package com.fabulous.edu_minigame.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * WebSocket Handler cho real-time game events.
 * - Quan ly ket noi theo room
 * - Broadcast message den tat ca participant trong room
 * - Xu ly disconnect
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class GameWebSocketHandler extends TextWebSocketHandler {

    /**
     * Map<roomCode, List<WebSocketSession>> - tat ca session theo phong
     */
    private final Map<String, List<WebSocketSession>> roomSessions = new ConcurrentHashMap<>();

    /**
     * Map<sessionId, roomCode> - session thuoc phong nao
     */
    private final Map<String, String> sessionRooms = new ConcurrentHashMap<>();

    private final ObjectMapper objectMapper; // ✅ Inject từ JacksonConfig

    /**
     * WebSocket message format:
     * {
     *   "action": "subscribe|unsubscribe|broadcast",
     *   "roomCode": "ABC123",
     *   "event": { ... }
     * }
     */
    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        try {
            WebSocketMessage wsMessage = objectMapper.readValue(message.getPayload(), WebSocketMessage.class);

            switch (wsMessage.action.toLowerCase()) {
                case "subscribe":
                    subscribeToRoom(session, wsMessage.roomCode);
                    break;
                case "unsubscribe":
                    unsubscribeFromRoom(session);
                    break;
                case "broadcast":
                    // Client gui broadcast (vd: score update)
                    broadcastToRoom(wsMessage.roomCode, wsMessage.event);
                    break;
                default:
                    log.warn("Unknown WebSocket action: {}", wsMessage.action);
            }
        } catch (Exception e) {
            log.error("Error processing WebSocket message: {}", e.getMessage(), e);
            sendError(session, "Invalid message format");
        }
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        log.info("WebSocket connection established: sessionId={}", session.getId());
        sendMessage(session, WebSocketEvent.builder()
                .eventType("connected")
                .data(Map.of("sessionId", session.getId()))
                .build());
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        log.info("WebSocket connection closed: sessionId={}, status={}", session.getId(), status);
        unsubscribeFromRoom(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.error("WebSocket transport error: sessionId={}, error={}", session.getId(), exception.getMessage());
        unsubscribeFromRoom(session);
    }

    /**
     * Subscribe session vao room.
     */
    private void subscribeToRoom(WebSocketSession session, String roomCode) {
        if (roomCode == null || roomCode.isBlank()) {
            sendError(session, "Room code is required");
            return;
        }

        // Remove from current room if exists
        unsubscribeFromRoom(session);

        // Add to new room
        sessionRooms.put(session.getId(), roomCode);
        roomSessions.computeIfAbsent(roomCode, k -> new java.util.concurrent.CopyOnWriteArrayList<>())
                .add(session);

        log.info("Session {} subscribed to room {}", session.getId(), roomCode);

        // Notify client
        sendMessage(session, WebSocketEvent.builder()
                .eventType("subscribed")
                .data(Map.of("roomCode", roomCode))
                .build());

        // Broadcast to room that someone joined
        broadcastToRoom(roomCode, WebSocketEvent.builder()
                .eventType("participant_joined")
                .data(Map.of("sessionId", session.getId()))
                .build());
    }

    /**
     * Unsubscribe session khoi room hien tai.
     */
    private void unsubscribeFromRoom(WebSocketSession session) {
        String roomCode = sessionRooms.remove(session.getId());
        if (roomCode != null) {
            List<WebSocketSession> sessions = roomSessions.get(roomCode);
            if (sessions != null) {
                sessions.removeIf(s -> s.getId().equals(session.getId()));
                if (sessions.isEmpty()) {
                    roomSessions.remove(roomCode);
                }
            }
            log.info("Session {} unsubscribed from room {}", session.getId(), roomCode);

            // Broadcast to room that someone left
            broadcastToRoom(roomCode, WebSocketEvent.builder()
                    .eventType("participant_left")
                    .data(Map.of("sessionId", session.getId()))
                    .build());
        }
    }

    /**
     * Broadcast event den tat ca session trong room (tru sender).
     */
    public void broadcastToRoom(String roomCode, WebSocketEvent event) {
        broadcastToRoom(roomCode, event, null);
    }

    /**
     * Broadcast event den tat ca session trong room (co the exclude sender).
     */
    public void broadcastToRoom(String roomCode, WebSocketEvent event, String excludeSessionId) {
        List<WebSocketSession> sessions = roomSessions.get(roomCode);
        if (sessions == null || sessions.isEmpty()) {
            log.debug("No sessions in room {} for broadcast", roomCode);
            return;
        }

        String eventJson;
        try {
            eventJson = objectMapper.writeValueAsString(event);
        } catch (Exception e) {
            log.error("Error serializing event: {}", e.getMessage());
            return;
        }

        for (WebSocketSession session : sessions) {
            if (excludeSessionId != null && session.getId().equals(excludeSessionId)) {
                continue;
            }
            try {
                session.sendMessage(new TextMessage(eventJson));
            } catch (IOException e) {
                log.error("Error sending message to session {}: {}", session.getId(), e.getMessage());
            }
        }

        log.debug("Broadcasted {} event to {} sessions in room {}",
                event.getEventType(),
                sessions.size(),
                roomCode);
    }

    /**
     * Send message den mot session cu the.
     */
    private void sendMessage(WebSocketSession session, WebSocketEvent event) {
        try {
            String json = objectMapper.writeValueAsString(event);
            session.sendMessage(new TextMessage(json));
        } catch (IOException e) {
            log.error("Error sending message to session {}: {}", session.getId(), e.getMessage());
        }
    }

    /**
     * Send error message.
     */
    private void sendError(WebSocketSession session, String error) {
        sendMessage(session, WebSocketEvent.builder()
                .eventType("error")
                .data(Map.of("message", error))
                .build());
    }

    /**
     * Get so luong participant trong room.
     */
    public int getParticipantCount(String roomCode) {
        List<WebSocketSession> sessions = roomSessions.get(roomCode);
        return sessions != null ? sessions.size() : 0;
    }

    // Inner classes for message parsing
    private static class WebSocketMessage {
        public String action;
        public String roomCode;
        public WebSocketEvent event;
    }
}
