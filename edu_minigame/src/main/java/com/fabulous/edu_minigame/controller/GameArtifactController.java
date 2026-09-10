package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Request.RegenerateQuestionRequest;
import com.fabulous.edu_minigame.dto.Request.UpdateArtifactRequest;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactDetailResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactListResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.service.GameArtifactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/artifacts")
@RequiredArgsConstructor
@Slf4j
public class GameArtifactController {
    private final GameArtifactService gameArtifactService;

    /**
     * API tai file bai giang len va tao minigame tu dong bang AI (Gemini).
     */
    @PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<GameArtifact>> generateGame(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(value = "artifactType", defaultValue = "SPEED_QUIZ") String artifactType,
            @RequestParam(value = "numQuestions", defaultValue = "5") int numQuestions,
            @RequestParam(value = "timePerQuestion", defaultValue = "15") int timePerQuestion,
            @RequestParam(value = "difficulty", defaultValue = "Trung binh") String difficulty,
            @RequestParam(value = "language", defaultValue = "Tieng Viet") String language,
            @RequestParam(value = "focusArea", defaultValue = "Tong hop kien thuc cot loi") String focusArea
    ) {
        log.info("Nhan yeu cau tao game - file={}, title={}, artifactType={}, numQuestions={}, difficulty={}, language={}",
                file.getOriginalFilename(), title, artifactType, numQuestions, difficulty, language);

        try {
            GameArtifact artifact = gameArtifactService.generateGameFromLecture(
                    file, title, artifactType, numQuestions, timePerQuestion, difficulty, language, focusArea);
            return ResponseEntity.ok(ApiResponse.success("Tao game thanh cong", artifact));

        } catch (IOException e) {
            log.error("Loi khi luu file bai giang vao may chu: {}", e.getMessage(), e);
            throw new RuntimeException("Loi khi luu file bai giang vao may chu: " + e.getMessage());
        }
    }

    /**
     * Lay danh sach tat ca artifact cua nguoi dung hien tai.
     */
    @GetMapping
    public ResponseEntity<ApiResponse<List<ArtifactListResponse>>> getMyArtifacts() {
        log.info("Yeu cau lay danh sach artifacts");
        List<ArtifactListResponse> artifacts = gameArtifactService.getArtifactsByCurrentUser();
        return ResponseEntity.ok(ApiResponse.success("Lay danh sach artifacts thanh cong", artifacts));
    }

    /**
     * Lay chi tiet mot artifact theo ID.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ArtifactDetailResponse>> getArtifactById(@PathVariable UUID id) {
        log.info("Yeu cau lay chi tiet artifact ID: {}", id);
        ArtifactDetailResponse artifact = gameArtifactService.getArtifactById(id);
        return ResponseEntity.ok(ApiResponse.success("Lay chi tiet artifact thanh cong", artifact));
    }

    /**
     * Cap nhat artifact (Human-in-the-Loop Editor - Edit thu cong).
     */
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ArtifactDetailResponse>> updateArtifact(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateArtifactRequest request) {
        log.info("Yeu cau cap nhat artifact ID: {}", id);
        ArtifactDetailResponse updated = gameArtifactService.updateArtifact(id, request);
        return ResponseEntity.ok(ApiResponse.success("Cap nhat artifact thanh cong", updated));
    }

    /**
     * Xoa artifact.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteArtifact(@PathVariable UUID id) {
        log.info("Yeu cau xoa artifact ID: {}", id);
        gameArtifactService.deleteArtifact(id);
        return ResponseEntity.ok(ApiResponse.success("Xoa artifact thanh cong", null));
    }

    /**
     * Sinh lai mot cau hoi cu the (AI Regenerate - Human-in-the-Loop Editor).
     */
    @PostMapping("/{id}/regenerate/{questionIndex}")
    public ResponseEntity<ApiResponse<ArtifactDetailResponse>> regenerateQuestion(
            @PathVariable UUID id,
            @PathVariable int questionIndex,
            @Valid @RequestBody(required = false) RegenerateQuestionRequest request) {
        log.info("Yeu cau sinh lai cau hoi {} cho artifact ID: {}", questionIndex, id);
        if (request == null) {
            request = new RegenerateQuestionRequest();
        }
        ArtifactDetailResponse updated = gameArtifactService.regenerateSingleQuestion(id, questionIndex, request);
        return ResponseEntity.ok(ApiResponse.success("Sinh lai cau hoi thanh cong", updated));
    }
}
