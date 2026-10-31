package com.fabulous.edu_minigame.dto;

import jakarta.validation.constraints.*;

public record TemplateSettingDTO(@Pattern(regexp="SPEED_QUIZ|MATCHING_PAIR|CROSSWORD") String artifactType,
        @NotNull Boolean enabled,@Min(1) @Max(50) int defaultCount,@Min(5) @Max(600) int defaultSeconds) {}
