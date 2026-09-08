package com.fabulous.edu_minigame.service.impl;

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
import com.fabulous.edu_minigame.service.GameArtifactService;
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

/**
 * Game artifact service implementation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GameArtifactServiceImpl implements GameArtifactService {
    private final LectureRepository lectureRepository;
    private final GameArtifactRepository gameArtifactRepository;
    private final UserRepository userRepository;
    private final WebClient webClient;

    @Value("${file.upload-dir}")
    private String uploadDir;

    @Value("${python.api.url}")
    private String pythonApiUrl;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public GameArtifact generateGameFromLecture(
            MultipartFile file, String title, String artifactType, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        log.info("Bat dau tao game tu file bai giang: title={}, artifactType={}, numQuestions={}, difficulty={}, language={}",
                title, artifactType, numQuestions, difficulty, language);

        Lecture savedLecture = saveLectureLocally(file, title);
        log.info("Da luu lecture: id={}, filePath={}", savedLecture.getId(), savedLecture.getFilePath());

        AiGameResponse aiResponse = callPythonAiService(
                savedLecture.getFilePath(), file.getOriginalFilename(), artifactType,
                numQuestions, timePerQuestion, difficulty, language, focusArea);
        log.info("AI tra ve ket qua: title={}, artifactType={}",
                aiResponse.getTitle(), aiResponse.getArtifactType());

        GameArtifact gameArtifact = new GameArtifact();
        gameArtifact.setTitle(aiResponse.getTitle());
        gameArtifact.setArtifactType(aiResponse.getArtifactType());
        gameArtifact.setContentJson(aiResponse.getContentJson());
        gameArtifact.setLecture(savedLecture);

        GameArtifact savedArtifact = gameArtifactRepository.save(gameArtifact);
        log.info("Tao game thanh cong - artifact ID: {}", savedArtifact.getId());

        return savedArtifact;
    }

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

    private AiGameResponse callPythonAiService(
            String filePath, String originalFileName, String artifactType, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // Xac dinh endpoint Python dua tren artifactType
        String pythonEndpoint;
        if ("MATCHING_PAIR".equals(artifactType)) {
            pythonEndpoint = "http://localhost:8000/api/ai/generate/matching";
            log.info("Routing to Matching Game endpoint: {}", pythonEndpoint);
        } else if ("CROSSWORD".equals(artifactType)) {
            pythonEndpoint = "http://localhost:8000/api/ai/generate/crossword";
            log.info("Routing to Crossword Game endpoint: {}", pythonEndpoint);
        } else {
            pythonEndpoint = pythonApiUrl; // Default: Speed Quiz
            log.info("Routing to Speed Quiz endpoint: {}", pythonEndpoint);
        }

        byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));

        org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return originalFileName;
            }
        };

        org.springframework.http.client.MultipartBodyBuilder builder = new org.springframework.http.client.MultipartBodyBuilder();
        builder.part("file", resource);
        
        // Route parameters dua tren artifactType
        if ("MATCHING_PAIR".equals(artifactType)) {
            builder.part("num_pairs", numQuestions); // numQuestions duoc dung cho num_pairs
            builder.part("difficulty", difficulty);
            builder.part("language", language);
            builder.part("focus_area", focusArea);
        } else if ("CROSSWORD".equals(artifactType)) {
            // grid_size duoc tinh tu numQuestions: 5-8 -> 10, 9-11 -> 12, 12+ -> 15
            int gridSize = numQuestions <= 8 ? 10 : (numQuestions <= 11 ? 12 : 15);
            builder.part("grid_size", gridSize);
            builder.part("difficulty", difficulty);
            builder.part("language", language);
            builder.part("focus_area", focusArea);
        } else {
            // Speed Quiz
            builder.part("num_questions", numQuestions);
            builder.part("time_per_question", timePerQuestion);
            builder.part("difficulty", difficulty);
            builder.part("language", language);
            builder.part("focus_area", focusArea);
        }

        try {
            return webClient.post()
                    .uri(pythonEndpoint)
                    .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                    .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(AiGameResponse.class)
                    .block();
        } catch (Exception e) {
            log.error("Loi khi goi Python AI Service tai URL={}: {}", pythonEndpoint, e.getMessage(), e);
            throw e;
        }
    }

    @Override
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

    @Override
    @Transactional(readOnly = true)
    public ArtifactDetailResponse getArtifactById(UUID artifactId) {
        log.info("Lay chi tiet artifact ID: {}", artifactId);

        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + artifactId));

        return mapToDetailResponse(artifact);
    }

    @Override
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

    @Override
    @Transactional
    public void deleteArtifact(UUID artifactId) {
        log.info("Xoa artifact ID: {}", artifactId);

        if (!gameArtifactRepository.existsById(artifactId)) {
            throw new ResourceNotFoundException("Khong tim thay artifact voi ID: " + artifactId);
        }

        gameArtifactRepository.deleteById(artifactId);
        log.info("Xoa artifact thanh cong - ID: {}", artifactId);
    }

    @Override
    @Transactional
    public ArtifactDetailResponse regenerateSingleQuestion(UUID artifactId, int questionIndex, RegenerateQuestionRequest request) {
        log.info("Sinh lai cau hoi {} cho artifact ID: {}", questionIndex, artifactId);

        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Khong tim thay artifact voi ID: " + artifactId));

        try {
            AiGameResponse newQuestionResponse = callPythonAiServiceForRegenerate(
                    artifact.getLecture().getFilePath(),
                    artifact.getLecture().getTitle(),
                    1,
                    15,
                    request.getDifficulty() != null ? request.getDifficulty() : "Trung binh",
                    request.getLanguage() != null ? request.getLanguage() : "Tieng Viet",
                    request.getQuestionContext() != null ? request.getQuestionContext() : ""
            );

            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            com.fasterxml.jackson.databind.JsonNode contentNode = mapper.readTree(artifact.getContentJson());
            log.debug("[DEBUG] contentJson hien tai: {}", artifact.getContentJson());
            log.debug("[DEBUG] contentNode.isArray(): {}", contentNode.isArray());
            log.debug("[DEBUG] artifactType: {}", artifact.getArtifactType());

            com.fasterxml.jackson.databind.JsonNode newQuestionNode = mapper.readTree(newQuestionResponse.getContentJson());
            log.debug("[DEBUG] AI response contentJson: {}", newQuestionResponse.getContentJson());
            log.debug("[DEBUG] newQuestionNode.isArray(): {}", newQuestionNode.isArray());

            if ("SPEED_QUIZ".equals(artifact.getArtifactType())) {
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

    private AiGameResponse callPythonAiServiceForRegenerate(
            String filePath, String title, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // Default: Speed Quiz endpoint cho regenerate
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
