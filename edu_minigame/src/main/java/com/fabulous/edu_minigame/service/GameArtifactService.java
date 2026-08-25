package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Response.AiGameResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.Lecture;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.LectureRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.client.WebClient;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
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
     * Xu ly nghiep vu chinh: Nhan file bai giang -> Goi AI Gemini -> Luu GameArtifact vao DB.
     * Transaction dam bao rollback neu co bat ky loi nao xay ra.
     */
    @Transactional(rollbackFor = Exception.class)
    public GameArtifact generateGameFromLecture(
            MultipartFile file, String title, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        log.info("Bat dau tao game tu file bai giang: title={}, numQuestions={}, difficulty={}, language={}",
                title, numQuestions, difficulty, language);

        // 1. Luu file bai giang vao may chu, luu thong tin Lecture vao DB
        Lecture savedLecture = saveLectureLocally(file, title);
        log.info("Da luu lecture: id={}, filePath={}", savedLecture.getId(), savedLecture.getFilePath());

        // 2. Goi Python AI Service (Gemini) de sinh noi dung game
        AiGameResponse aiResponse = callPythonAiService(
                savedLecture.getFilePath(), file.getOriginalFilename(),
                numQuestions, timePerQuestion, difficulty, language, focusArea);
        log.info("AI tra ve ket qua: title={}, artifactType={}",
                aiResponse.getTitle(), aiResponse.getArtifactType());

        // 3. Luu GameArtifact vao Database
        GameArtifact gameArtifact = new GameArtifact();
        gameArtifact.setTitle(aiResponse.getTitle());
        gameArtifact.setArtifactType(aiResponse.getArtifactType());
        gameArtifact.setContentJson(aiResponse.getContentJson());
        gameArtifact.setLecture(savedLecture);

        GameArtifact savedArtifact = gameArtifactRepository.save(gameArtifact);
        log.info("Tao game thanh cong - artifact ID: {}", savedArtifact.getId());

        return savedArtifact;
    }

    /**
     * Luu file vat ly vao thu muc upload va tao ban ghi Lecture.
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
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay nguoi dung hien tai"));

        Lecture lecture = new Lecture();
        lecture.setTitle(title);
        lecture.setFilePath(filePath.toString());
        lecture.setUser(currentUser);

        return lectureRepository.save(lecture);
    }

    /**
     * Giao tiep voi Python FastAPI qua WebClient (multipart/form-data).
     */
    private AiGameResponse callPythonAiService(
            String filePath, String originalFileName, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // Doc file thanh mang byte de tranh loi chia se bo nho Java NIO tren Windows
        byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));

        // ByteArrayResource kem filename de Python nhan dien duoi file
        org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return originalFileName;
            }
        };

        org.springframework.http.client.MultipartBodyBuilder builder = new org.springframework.http.client.MultipartBodyBuilder();
        builder.part("file", resource);
        builder.part("num_questions", numQuestions);
        builder.part("time_per_question", timePerQuestion);
        builder.part("difficulty", difficulty);
        builder.part("language", language);
        builder.part("focus_area", focusArea);

        try {
            return webClient.post()
                    .uri(pythonApiUrl)
                    .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                    .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(AiGameResponse.class)
                    .block();
        } catch (Exception e) {
            log.error("Loi khi goi Python AI Service tai URL={}: {}", pythonApiUrl, e.getMessage(), e);
            throw e;
        }
    }
}
