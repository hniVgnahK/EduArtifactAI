package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.service.GameArtifactService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/artifacts")
@RequiredArgsConstructor
@Slf4j
public class GameArtifactController {
    private final GameArtifactService gameArtifactService;

    /**
     * API tai file bai giang len va tao minigame tu dong bang AI (Gemini).
     *
     * @param file File bai giang (PDF/PPTX)
     * @param title Tieu de bai giang do giang vien nhap
     * @return ApiResponse bao boc GameArtifact chua cau truc tro choi JSON
     */
    @PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<GameArtifact>> generateGame(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(value = "numQuestions", defaultValue = "5") int numQuestions,
            @RequestParam(value = "timePerQuestion", defaultValue = "15") int timePerQuestion,
            @RequestParam(value = "difficulty", defaultValue = "Trung binh") String difficulty,
            @RequestParam(value = "language", defaultValue = "Tieng Viet") String language,
            @RequestParam(value = "focusArea", defaultValue = "Tong hop kien thuc cot loi") String focusArea
    ) {
        log.info("Nhan yeu cau tao game - file={}, title={}, numQuestions={}, difficulty={}, language={}",
                file.getOriginalFilename(), title, numQuestions, difficulty, language);

        try {
            GameArtifact artifact = gameArtifactService.generateGameFromLecture(
                    file, title, numQuestions, timePerQuestion, difficulty, language, focusArea);
            return ResponseEntity.ok(ApiResponse.success("Tao game thanh cong", artifact));

        } catch (IOException e) {
            log.error("Loi khi luu file bai giang vao may chu: {}", e.getMessage(), e);
            throw new RuntimeException("Loi khi luu file bai giang vao may chu: " + e.getMessage());
        }
    }
}
