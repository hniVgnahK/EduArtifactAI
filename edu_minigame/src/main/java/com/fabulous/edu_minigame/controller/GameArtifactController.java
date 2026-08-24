package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.service.GameArtifactService;
import lombok.RequiredArgsConstructor;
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
public class GameArtifactController {
    private final GameArtifactService gameArtifactService;

    /**
     * API tải file bài giảng lên và tạo minigame tự động
     *
     * @param file File bài giảng (PDF/PPTX)
     * @param title Tên của bài giảng do giảng viên nhập
     * @return GameArtifact chứa toàn bộ cấu trúc trò chơi JSON
     */
    @PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<GameArtifact> generateGame(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,

            // Bổ sung 5 tham số cấu hình với giá trị mặc định để tránh lỗi nếu thiếu[cite: 3]
            @RequestParam(value = "numQuestions", defaultValue = "5") int numQuestions,
            @RequestParam(value = "timePerQuestion", defaultValue = "15") int timePerQuestion,
            @RequestParam(value = "difficulty", defaultValue = "Trung bình") String difficulty,
            @RequestParam(value = "language", defaultValue = "Tiếng Việt") String language,
            @RequestParam(value = "focusArea", defaultValue = "Tổng hợp kiến thức cốt lõi") String focusArea
    ) {
        try {
            // Gọi tầng Service để xử lý file và kết nối AI kèm theo các tham số mới[cite: 3]
            GameArtifact artifact = gameArtifactService.generateGameFromLecture(
                    file, title, numQuestions, timePerQuestion, difficulty, language, focusArea);
            return ResponseEntity.ok(artifact);

        } catch (IOException e) {
            // Bắt lỗi trong trường hợp không thể lưu file vào thư mục cục bộ[cite: 3]
            throw new RuntimeException("Lỗi khi lưu file bài giảng vào máy chủ: " + e.getMessage());
        }
    }
}