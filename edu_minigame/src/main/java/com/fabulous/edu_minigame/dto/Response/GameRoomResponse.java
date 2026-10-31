package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameRoomResponse {
    private java.util.UUID id;
    private java.time.Instant deadline;
    private String contentVersion;
    private boolean legacy;
    private String roomCode;
    private String status;
    private String artifactTitle;
    private String artifactType;
    private Integer participantCount;
    private Integer maxPlayers;
    private Integer timeLimitSeconds;
    private String hostUserId;
    private List<ParticipantInfo> participants;
}
