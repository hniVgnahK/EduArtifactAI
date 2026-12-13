package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.*;
import lombok.Data;
import org.springframework.web.multipart.MultipartFile;

@Data
public class GenerateArtifactRequest {
    @NotNull private MultipartFile file;
    @NotBlank @Size(max=200) private String title;
    @Pattern(regexp="SPEED_QUIZ|MATCHING_PAIR|CROSSWORD") private String artifactType="SPEED_QUIZ";
    @Min(1) @Max(50) private int numQuestions=5;
    @Min(5) @Max(120) private int timePerQuestion=15;
    @NotBlank private String difficulty="medium";
    @NotBlank private String language="vi";
    @NotBlank @Size(max=2000) private String focusArea="Tổng hợp kiến thức cốt lõi";
}
