package com.fabulous.edu_minigame.dto.Response.profile;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserPreferencesResponse {
    private String defaultDifficulty;
    private Integer defaultNumQuestions;
    private String defaultLanguage;
}
