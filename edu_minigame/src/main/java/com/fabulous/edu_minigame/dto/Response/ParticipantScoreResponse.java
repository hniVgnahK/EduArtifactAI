package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ParticipantScoreResponse {
    private boolean serverVerified;
    private UUID id;
    private String playerName;
    private Integer score;
    private Integer streak;
    private Integer rank;
    private LocalDateTime submissionTime;
    private Integer timeSpent;
}
