package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Response.AiGameResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.Lecture;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.LectureRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource; // Import mới để đọc file từ ổ cứng
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional; // Import mới cho Rollback
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class GameArtifactService {
    private final LectureRepository lectureRepository;
    private final GameArtifactRepository gameArtifactRepository;
    private final UserRepository userRepository;
    private final WebClient webClient;

    @Value("${file.upload-dir}")
    private String uploadDir;

    @Value("${python.api.url}")
    private String pythonApiUrl;

    /**
     * Hàm chính xử lý nghiệp vụ: Nhận file -> Gọi AI -> Lưu Database
     */
    // THÊM @Transactional: Đảm bảo Rollback toàn bộ DB nếu có bất kỳ lỗi (Exception) nào xảy ra
    @Transactional(rollbackFor = Exception.class)
    public GameArtifact generateGameFromLecture(
            MultipartFile file, String title, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // 1. Lưu file bài giảng vào máy chủ và lưu thông tin Lecture vào DB
        Lecture savedLecture = saveLectureLocally(file, title);

        // 2. Gửi file (đã lưu trên ổ cứng) sang Python FastAPI
        // Truyền đường dẫn file vật lý (savedLecture.getFilePath()) thay vì biến file gốc
        AiGameResponse aiResponse = callPythonAiService(
                savedLecture.getFilePath(), file.getOriginalFilename(),
                numQuestions, timePerQuestion, difficulty, language, focusArea);

        // 3. Lưu kết quả Game Artifact do AI trả về vào Database
        GameArtifact gameArtifact = new GameArtifact();
        gameArtifact.setTitle(aiResponse.getTitle());
        gameArtifact.setArtifactType(aiResponse.getArtifactType());
        gameArtifact.setContentJson(aiResponse.getContentJson());
        gameArtifact.setLecture(savedLecture);

        return gameArtifactRepository.save(gameArtifact);
    }

    /**
     * Hàm phụ trợ 1: Lưu file vật lý và tạo bản ghi Lecture (Không thay đổi)
     */
    private Lecture saveLectureLocally(MultipartFile file, String title) throws IOException {
        Path uploadPath = Paths.get(uploadDir);
        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
        }

        String uniqueFileName = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
        Path filePath = uploadPath.resolve(uniqueFileName);

        file.transferTo(new File(filePath.toAbsolutePath().toString()));

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String currentEmail = authentication.getName();
        User currentUser = userRepository.findByEmail(currentEmail)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng hiện tại"));

        Lecture lecture = new Lecture();
        lecture.setTitle(title);
        lecture.setFilePath(filePath.toString());
        lecture.setUser(currentUser);

        return lectureRepository.save(lecture);
    }

    /**
     * Hàm phụ trợ 2: Giao tiếp với Python FastAPI bằng WebClient
     */
    private AiGameResponse callPythonAiService(
            String filePath, String originalFileName, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // CÁCH MỚI: Đọc file thành mảng byte để tránh lỗi chia sẻ bộ nhớ của Java NIO trên Windows
        byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));

        // Tạo một ByteArrayResource và ghi đè tên file để Python có thể nhận diện được đuôi file
        org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return originalFileName;
            }
        };

        org.springframework.http.client.MultipartBodyBuilder builder = new org.springframework.http.client.MultipartBodyBuilder();

        // Đính kèm mảng byte an toàn vào gói gửi đi
        builder.part("file", resource);
        builder.part("num_questions", numQuestions);
        builder.part("time_per_question", timePerQuestion);
        builder.part("difficulty", difficulty);
        builder.part("language", language);
        builder.part("focus_area", focusArea);

        return webClient.post()
                .uri(pythonApiUrl)
                .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                .retrieve()
                .bodyToMono(AiGameResponse.class)
                .block();
    }
}