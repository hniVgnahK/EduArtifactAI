package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Editable clue-answer pair submitted by the Crossword HITL editor.
 */
@Data
public class CrosswordDraftEntryRequest {
    @Size(max=50)
    private java.util.List<@jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(50) Integer> source_refs = new java.util.ArrayList<>();
    @NotBlank(message = "Answer khong duoc de trong")
    @Size(min = 3, max = 12, message = "Answer phai dai tu 3 den 12 ky tu")
    @Pattern(regexp = "^[\\p{L}]+$", message = "Answer chi duoc chua chu cai")
    private String answer;

    @NotBlank(message = "Clue khong duoc de trong")
    @Size(min = 5, message = "Clue phai co it nhat 5 ky tu")
    private String clue;
}
