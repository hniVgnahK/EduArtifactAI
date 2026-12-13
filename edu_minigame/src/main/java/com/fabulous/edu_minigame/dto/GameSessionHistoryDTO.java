package com.fabulous.edu_minigame.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * DTO cho lịch sử phiên chơi (Game Session History)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameSessionHistoryDTO {
    private String contentVersion;
    private boolean legacy;
    private String roomCode;
    private String artifactId;
    private String artifactTitle;
    private String gameType;
    private LocalDateTime createdAt;
    private Integer participantCount;
    private Double averageScore;
    private Boolean hasStarted;
    private Boolean hasEnded;
}
