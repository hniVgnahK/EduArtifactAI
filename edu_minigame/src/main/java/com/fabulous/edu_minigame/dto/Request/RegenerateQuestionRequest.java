package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.Valid;
import lombok.Data;

/**
 * Request to regenerate one editable item in the HITL editor.
 */
@Data
public class RegenerateQuestionRequest {
    @jakarta.validation.constraints.Size(max = 2000000)
    private String draftContentJson;
    private String questionContext;
    private String difficulty;
    private String language;

    @Valid
    private CrosswordRegenerateDraftRequest crossword;
}
