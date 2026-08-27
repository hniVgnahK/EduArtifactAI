package com.fabulous.edu_minigame.dto.Response;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MatchingPairResponse {
    @NotNull
    private Integer id;

    @NotBlank
    private String term;

    @NotBlank
    private String definition;
}
