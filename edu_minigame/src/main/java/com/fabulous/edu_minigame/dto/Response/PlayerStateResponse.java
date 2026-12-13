package com.fabulous.edu_minigame.dto.Response;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;

public record PlayerStateResponse(UUID participantId,String title,String artifactType,String roomCode,
        String roomStatus,boolean completed,int score,int streak,int currentIndex,int totalItems,
        Instant serverNow,Instant deadline,Instant availableAt,JsonNode content,JsonNode progress,Boolean lastCorrect) {}
