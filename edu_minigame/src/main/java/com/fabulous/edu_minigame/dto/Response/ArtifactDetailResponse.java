package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ArtifactDetailResponse {
    private UUID id;
    private String title;
    private String artifactType;
    private String contentJson;
    private String lectureTitle;
    private String sourceFormat;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
