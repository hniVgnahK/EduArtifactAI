package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.RegenerateQuestionRequest;
import com.fabulous.edu_minigame.dto.Request.UpdateArtifactRequest;
import com.fabulous.edu_minigame.dto.Response.ArtifactDetailResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactListResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/**
 * Interface for game artifact service.
 * Implementations: GameArtifactServiceImpl
 */
public interface GameArtifactService {

    /**
     * Process lecture file -> Call AI Gemini -> Save GameArtifact.
     */
    ArtifactDetailResponse generateGameFromLecture(
            org.springframework.web.multipart.MultipartFile file,
            String title,
            String artifactType,
            int numQuestions,
            int timePerQuestion,
            String difficulty,
            String language,
            String focusArea) throws IOException;

    /**
     * Get all artifacts for current user.
     */
    List<ArtifactListResponse> getArtifactsByCurrentUser();

    /**
     * Get artifact detail by ID.
     */
    ArtifactDetailResponse getArtifactById(UUID artifactId);

    /**
     * Update artifact content (manual edit).
     */
    ArtifactDetailResponse updateArtifact(UUID artifactId, UpdateArtifactRequest request);

    /** Validate and render an unsaved draft without changing the stored artifact. */
    ArtifactDetailResponse previewArtifact(UUID artifactId, UpdateArtifactRequest request);

    /**
     * Delete artifact.
     */
    void deleteArtifact(UUID artifactId);

    /**
     * Regenerate a single question (AI Regenerate).
     */
    ArtifactDetailResponse regenerateSingleQuestion(UUID artifactId, int questionIndex, RegenerateQuestionRequest request);
}
