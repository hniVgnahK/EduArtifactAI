package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * Crossword draft used for AI regenerate; the selected entry may be empty.
 */
@Data
public class CrosswordRegenerateDraftRequest {
    @NotNull(message = "Crossword size khong duoc de trong")
    private Integer size;

    @NotNull(message = "Crossword entries khong duoc de trong")
    @Size(min = 2, message = "Crossword phai co it nhat 2 clue-answer")
    private List<CrosswordDraftEntryRequest> entries;

    @AssertTrue(message = "Crossword size phai la 10, 12 hoac 15")
    public boolean isSupportedSize() {
        return size == null || size == 10 || size == 12 || size == 15;
    }
}
