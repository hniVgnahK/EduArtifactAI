package com.fabulous.edu_minigame.dto.Request;

import lombok.Data;

@Data
public class RegenerateQuestionRequest {
    private String questionContext;
    private String difficulty;
    private String language;
}
