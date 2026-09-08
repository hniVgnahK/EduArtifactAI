package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class MatchingGameRequest {
    @NotNull(message = "Artifact ID khong duoc de trong")
    private Long artifactId;

    @NotBlank(message = "Game type khong duoc de trong")
    private String artifactType;

    private Integer numPairs;
    private String difficulty;
    private String language;
    private String focusArea;
}
