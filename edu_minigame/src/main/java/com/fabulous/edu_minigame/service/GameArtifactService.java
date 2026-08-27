package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.RegenerateQuestionRequest;
import com.fabulous.edu_minigame.dto.Request.UpdateArtifactRequest;
import com.fabulous.edu_minigame.dto.Response.AiGameResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactDetailResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactListResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.Lecture;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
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
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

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

    /**
     * Lay danh sach tat ca artifact cua nguoi dung hien tai.
     */
    @Transactional(readOnly = true)
    public List<ArtifactListResponse> getArtifactsByCurrentUser() {
        String currentEmail = getCurrentUserEmail();
        User currentUser = userRepository.findByEmail(currentEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay nguoi dung"));

        List<GameArtifact> artifacts = gameArtifactRepository.findByLectureUserOrderByCreatedAtDesc(currentUser);
        log.info("Lay {} artifacts cho nguoi dung {}", artifacts.size(), currentEmail);

        return artifacts.stream()
                .map(this::mapToListResponse)
                .collect(Collectors.toList());
    }

    /**
     * Lay chi tiet mot artifact theo ID.
     */
    @Transactional(readOnly = true)
    public ArtifactDetailResponse getArtifactById(UUID artifactId) {
        log.info("Lay chi tiet artifact ID: {}", artifactId);

        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + artifactId));

        return mapToDetailResponse(artifact);
    }

    /**
     * Cap nhat noi dung artifact (Edit thu cong).
     */
    @Transactional
    public ArtifactDetailResponse updateArtifact(UUID artifactId, UpdateArtifactRequest request) {
        log.info("Cap nhat artifact ID: {}", artifactId);

        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + artifactId));

        artifact.setTitle(request.getTitle());
        artifact.setContentJson(request.getContentJson());

        GameArtifact saved = gameArtifactRepository.save(artifact);
        log.info("Cap nhat artifact thanh cong - ID: {}", artifactId);

        return mapToDetailResponse(saved);
    }

    /**
     * Xoa artifact.
     */
    @Transactional
    public void deleteArtifact(UUID artifactId) {
        log.info("Xoa artifact ID: {}", artifactId);

        if (!gameArtifactRepository.existsById(artifactId)) {
            throw new ResourceNotFoundException("Khong tim thay artifact voi ID: " + artifactId);
        }

        gameArtifactRepository.deleteById(artifactId);
        log.info("Xoa artifact thanh cong - ID: {}", artifactId);
    }

    /**
     * Sinh lai mot cau hoi cu the (AI Regenerate).
     */
    @Transactional
    public ArtifactDetailResponse regenerateSingleQuestion(UUID artifactId, int questionIndex, RegenerateQuestionRequest request) {
        log.info("Sinh lai cau hoi {} cho artifact ID: {}", questionIndex, artifactId);

        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + artifactId));

        try {
            // Goi Python AI de sinh cau hoi moi
            AiGameResponse newQuestionResponse = callPythonAiServiceForRegenerate(
                    artifact.getLecture().getFilePath(),
                    artifact.getLecture().getTitle(),
                    1,
                    15,
                    request.getDifficulty() != null ? request.getDifficulty() : "Trung binh",
                    request.getLanguage() != null ? request.getLanguage() : "Tieng Viet",
                    request.getQuestionContext() != null ? request.getQuestionContext() : ""
            );

            // Parse contentJson hien tai va thay the cau hoi
            // AI Service tra ve contentJson khong nhat quat:
            // - Speed Quiz: [array] - KHONG co key "questions"
            // - Matching Pair: {pairs: [...]} - co key "pairs"
            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            com.fasterxml.jackson.databind.JsonNode contentNode = mapper.readTree(artifact.getContentJson());
            log.debug("[DEBUG] contentJson hien tai: {}", artifact.getContentJson());
            log.debug("[DEBUG] contentNode.isArray(): {}", contentNode.isArray());
            log.debug("[DEBUG] artifactType: {}", artifact.getArtifactType());

            // Parse cau hoi moi tu AI response
            com.fasterxml.jackson.databind.JsonNode newQuestionNode = mapper.readTree(newQuestionResponse.getContentJson());
            log.debug("[DEBUG] AI response contentJson: {}", newQuestionResponse.getContentJson());
            log.debug("[DEBUG] newQuestionNode.isArray(): {}", newQuestionNode.isArray());

            if ("SPEED_QUIZ".equals(artifact.getArtifactType())) {
                // Speed Quiz contentJson la raw array []
                com.fasterxml.jackson.databind.node.ArrayNode questionsArray;
                if (contentNode.isArray()) {
                    questionsArray = (com.fasterxml.jackson.databind.node.ArrayNode) contentNode;
                    log.debug("[DEBUG] Su dung contentNode truc tiep (raw array), size: {}", questionsArray.size());
                } else if (contentNode.has("questions") && contentNode.get("questions").isArray()) {
                    questionsArray = (com.fasterxml.jackson.databind.node.ArrayNode) contentNode.get("questions");
                    log.debug("[DEBUG] Su dung contentNode.questions, size: {}", questionsArray.size());
                } else {
                    log.error("[DEBUG] Khong tim thay mang cau hoi - contentJson format khong hop le");
                    throw new RuntimeException("Khong tim thay mang cau hoi trong contentJson");
                }

                if (questionIndex >= 0 && questionIndex < questionsArray.size()) {
                    log.debug("[DEBUG] questionIndex {} hop le, bat dau thay the", questionIndex);
                    // Lay cau hoi moi - AI tra ve {questions: [...]} hoac raw array
                    com.fasterxml.jackson.databind.JsonNode newQ;
                    if (newQuestionNode.isArray()) {
                        newQ = newQuestionNode.get(0);
                        log.debug("[DEBUG] Lay tu newQuestionNode[0]");
                    } else if (newQuestionNode.has("questions")) {
                        newQ = newQuestionNode.get("questions").get(0);
                        log.debug("[DEBUG] Lay tu newQuestionNode.questions[0]");
                    } else {
                        newQ = newQuestionNode;
                        log.debug("[DEBUG] Lay newQuestionNode truc tiep");
                    }
                    log.debug("[DEBUG] Cau hoi moi: {}", newQ);
                    questionsArray.set(questionIndex, newQ);
                    log.debug("[DEBUG] Da set cau hoi moi tai index {}", questionIndex);
                } else {
                    log.warn("[DEBUG] questionIndex {} khong hop le (size: {})", questionIndex, questionsArray.size());
                }
            } else if ("MATCHING_PAIR".equals(artifact.getArtifactType())) {
                // Matching Pair contentJson la {pairs: [...]}
                if (contentNode.has("pairs") && contentNode.get("pairs").isArray()) {
                    com.fasterxml.jackson.databind.node.ArrayNode pairsArray =
                            (com.fasterxml.jackson.databind.node.ArrayNode) contentNode.get("pairs");
                    if (questionIndex >= 0 && questionIndex < pairsArray.size()) {
                        com.fasterxml.jackson.databind.JsonNode newPair = newQuestionNode.has("pairs")
                                ? newQuestionNode.get("pairs").get(0)
                                : newQuestionNode;
                        pairsArray.set(questionIndex, newPair);
                    }
                }
            }

            artifact.setContentJson(mapper.writeValueAsString(contentNode));
            GameArtifact saved = gameArtifactRepository.save(artifact);
            log.info("Sinh lai cau hoi thanh cong - artifact ID: {}, questionIndex: {}", artifactId, questionIndex);

            return mapToDetailResponse(saved);
        } catch (Exception e) {
            log.error("Loi khi parse/update contentJson: {}", e.getMessage(), e);
            throw new RuntimeException("Loi khi cap nhat cau hoi: " + e.getMessage());
        }
    }

    /**
     * Goi AI de tao cau hoi moi (dung chung cho regenerate).
     */
    private AiGameResponse callPythonAiServiceForRegenerate(
            String filePath, String title, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));

        org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return Paths.get(filePath).getFileName().toString();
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
            log.error("Loi khi goi Python AI Service cho regenerate: {}", e.getMessage(), e);
            throw e;
        }
    }

    private String getCurrentUserEmail() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication.getName();
    }

    private ArtifactDetailResponse mapToDetailResponse(GameArtifact artifact) {
        return ArtifactDetailResponse.builder()
                .id(artifact.getId())
                .title(artifact.getTitle())
                .artifactType(artifact.getArtifactType())
                .contentJson(artifact.getContentJson())
                .lectureTitle(artifact.getLecture().getTitle())
                .createdAt(artifact.getCreatedAt())
                .updatedAt(artifact.getUpdatedAt())
                .build();
    }

    private ArtifactListResponse mapToListResponse(GameArtifact artifact) {
        return ArtifactListResponse.builder()
                .id(artifact.getId())
                .title(artifact.getTitle())
                .artifactType(artifact.getArtifactType())
                .lectureTitle(artifact.getLecture().getTitle())
                .createdAt(artifact.getCreatedAt())
                .build();
    }
}
