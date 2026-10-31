package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UpdateArtifactRequest {
    @NotBlank(message = "Title khong duoc de trong")
    @jakarta.validation.constraints.Size(max=200)
    private String title;

    @NotBlank(message = "Content JSON khong duoc de trong")
    @jakarta.validation.constraints.Size(max=2000000)
    private String contentJson;

    @Valid
    private CrosswordRebuildRequest crossword;
}
