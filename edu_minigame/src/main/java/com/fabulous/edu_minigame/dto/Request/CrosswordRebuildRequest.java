package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * Draft data used to rebuild a Crossword without trusting client-side grid data.
 */
@Data
public class CrosswordRebuildRequest {
    @NotNull(message = "Crossword size khong duoc de trong")
    @Min(value = 10, message = "Crossword size toi thieu la 10")
    @Max(value = 15, message = "Crossword size toi da la 15")
    private Integer size;

    @NotNull(message = "Crossword entries khong duoc de trong")
    @Size(min = 2, message = "Crossword phai co it nhat 2 clue-answer")
    @Valid
    private List<CrosswordDraftEntryRequest> entries;

    @AssertTrue(message = "Crossword size phai la 10, 12 hoac 15")
    public boolean isSupportedSize() {
        return size == null || size == 10 || size == 12 || size == 15;
    }
}
