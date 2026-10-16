package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fabulous.edu_minigame.dto.Request.CrosswordDraftEntryRequest;
import com.fabulous.edu_minigame.dto.Request.CrosswordRegenerateDraftRequest;
import com.fabulous.edu_minigame.dto.Request.CrosswordRebuildRequest;
import com.fabulous.edu_minigame.dto.Request.RegenerateQuestionRequest;
import com.fabulous.edu_minigame.dto.Request.UpdateArtifactRequest;
import com.fabulous.edu_minigame.dto.Response.AiGameResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactDetailResponse;
import com.fabulous.edu_minigame.dto.Response.ArtifactListResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.Lecture;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.exception.CrosswordValidationException;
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
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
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
    private final ObjectMapper objectMapper;

    @Value("${file.upload-dir}")
    private String uploadDir;

    @Value("${python.api.url}")
    private String pythonApiUrl;

    @Value("${python.api.matching-url}")
    private String pythonMatchingApiUrl;

    @Value("${python.api.crossword-url}")
    private String pythonCrosswordApiUrl;

    @Value("${python.api.crossword-rebuild-url}")
    private String pythonCrosswordRebuildUrl;

    @Value("${python.api.crossword-regenerate-url}")
    private String pythonCrosswordRegenerateUrl;

    @Value("${python.api.speedquiz-regenerate-url}")
    private String pythonSpeedquizRegenerateUrl;

    @Value("${python.api.matching-regenerate-url}")
    private String pythonMatchingRegenerateUrl;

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
            pythonEndpoint = pythonMatchingApiUrl;
            log.info("Routing to Matching Game endpoint: {}", pythonEndpoint);
        } else if ("CROSSWORD".equals(artifactType)) {
            pythonEndpoint = pythonCrosswordApiUrl;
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

        String validatedContentJson = request.getContentJson();
        if ("CROSSWORD".equals(artifact.getArtifactType())) {
            if (request.getCrossword() == null) {
                throw new CrosswordValidationException("Du lieu ban nhap Crossword khong duoc de trong");
            }
            validatedContentJson = callPythonCrosswordRebuild(request.getCrossword());
        }

        artifact.setTitle(request.getTitle());
        artifact.setContentJson(validatedContentJson);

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

        if ("CROSSWORD".equals(artifact.getArtifactType())) {
            if (request.getCrossword() == null) {
                throw new CrosswordValidationException("Du lieu ban nhap Crossword khong duoc de trong");
            }
            validateCrosswordRegenerateDraft(request.getCrossword(), questionIndex);
            String previewContentJson = callPythonCrosswordRegenerate(
                    artifact.getLecture().getFilePath(), questionIndex, request);
            log.info(
                    "Regenerate preview Crossword thanh cong, khong ghi database - artifact ID: {}, index: {}",
                    artifactId, questionIndex);
            return mapToPreviewResponse(artifact, previewContentJson);
        }

        try {
            String newQuestionJson;
            
            // Goi endpoint regenerate tuong ung theo artifactType
            if ("SPEED_QUIZ".equals(artifact.getArtifactType())) {
                newQuestionJson = callPythonSpeedQuizRegenerate(
                        artifact.getLecture().getFilePath(),
                        questionIndex,
                        artifact.getContentJson(),
                        request
                );
            } else if ("MATCHING_PAIR".equals(artifact.getArtifactType())) {
                newQuestionJson = callPythonMatchingPairRegenerate(
                        artifact.getLecture().getFilePath(),
                        questionIndex,
                        artifact.getContentJson(),
                        request
                );
            } else {
                // Default fallback (khong nen xay ra)
                throw new RuntimeException("Unknown artifact type: " + artifact.getArtifactType());
            }

            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            com.fasterxml.jackson.databind.JsonNode contentNode = mapper.readTree(artifact.getContentJson());
            log.debug("[DEBUG] contentJson hien tai: {}", artifact.getContentJson());
            log.debug("[DEBUG] contentNode.isArray(): {}", contentNode.isArray());
            log.debug("[DEBUG] artifactType: {}", artifact.getArtifactType());

            // Python tra truc tiep 1 object (AIQuestion hoac MatchingPair), khong boc AiGameResponse
            com.fasterxml.jackson.databind.JsonNode newQuestionNode = mapper.readTree(newQuestionJson);
            log.debug("[DEBUG] AI response regenerate: {}", newQuestionJson);
            log.info("[DEBUG] newQuestionNode isArray={}, isObject={}", 
                newQuestionNode.isArray(), 
                newQuestionNode.isObject());
            if (newQuestionNode.isObject()) {
                java.util.List<String> fields = new java.util.ArrayList<>();
                newQuestionNode.fieldNames().forEachRemaining(fields::add);
                log.info("[DEBUG] newQuestionNode fields: {}", fields);
            }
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
                        log.debug("[DEBUG] Lay newQuestionNode truc tiep (raw object)");
                    }
                    log.debug("[DEBUG] Cau hoi moi: {}", newQ);
                    questionsArray.set(questionIndex, newQ);
                    log.debug("[DEBUG] Da set cau hoi moi tai index {}", questionIndex);
                } else {
                    log.warn("[DEBUG] questionIndex {} khong hop le (size: {})", questionIndex, questionsArray.size());
                }
            
            log.debug("[DEBUG] Final contentNode sau khi update: {}", mapper.writeValueAsString(contentNode));
            } else if ("MATCHING_PAIR".equals(artifact.getArtifactType())) {
                if (contentNode.has("pairs") && contentNode.get("pairs").isArray()) {
                    com.fasterxml.jackson.databind.node.ArrayNode pairsArray =
                            (com.fasterxml.jackson.databind.node.ArrayNode) contentNode.get("pairs");
                    if (questionIndex >= 0 && questionIndex < pairsArray.size()) {
                        com.fasterxml.jackson.databind.JsonNode newPair = newQuestionNode.has("pairs")
                                ? newQuestionNode.get("pairs").get(0)
                                : newQuestionNode;
                        // Python tra id tam (=1), giu id cu de khong lech thu tu/ID cua bo cap
                        com.fasterxml.jackson.databind.node.ObjectNode newPairObject =
                                ((com.fasterxml.jackson.databind.node.ObjectNode) newPair).deepCopy();
                        com.fasterxml.jackson.databind.JsonNode oldId = pairsArray.get(questionIndex).get("id");
                        if (oldId != null) {
                            newPairObject.set("id", oldId);
                        }
                        pairsArray.set(questionIndex, newPairObject);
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

    private void validateCrosswordRegenerateDraft(
            CrosswordRegenerateDraftRequest draft, int selectedIndex) {
        if (draft.getSize() == null || !Set.of(10, 12, 15).contains(draft.getSize())) {
            throw new CrosswordValidationException("Crossword size phai la 10, 12 hoac 15");
        }
        if (draft.getEntries() == null || draft.getEntries().size() < 2) {
            throw new CrosswordValidationException("Crossword phai co it nhat 2 clue-answer");
        }
        if (selectedIndex < 0 || selectedIndex >= draft.getEntries().size()) {
            throw new CrosswordValidationException("Vi tri clue-answer can regenerate khong hop le");
        }

        Set<String> answers = new HashSet<>();
        for (int index = 0; index < draft.getEntries().size(); index++) {
            if (index == selectedIndex) {
                continue;
            }
            CrosswordDraftEntryRequest entry = draft.getEntries().get(index);
            if (entry == null) {
                throw new CrosswordValidationException("Clue-answer khong duoc de trong");
            }
            String answer = entry.getAnswer() == null
                    ? ""
                    : entry.getAnswer().replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
            String clue = entry.getClue() == null ? "" : entry.getClue().trim();
            if (answer.length() < 3 || answer.length() > 12 || !answer.matches("^[\\p{L}]+$")) {
                throw new CrosswordValidationException(
                        "Cac answer khac muc dang regenerate phai gom 3-12 chu cai");
            }
            if (clue.length() < 5) {
                throw new CrosswordValidationException(
                        "Cac clue khac muc dang regenerate phai co it nhat 5 ky tu");
            }
            if (!answers.add(answer)) {
                throw new CrosswordValidationException("Cac answer khong duoc trung nhau");
            }
        }
    }

    private String callPythonCrosswordRebuild(CrosswordRebuildRequest request) {
        try {
            String responseBody = webClient.post()
                    .uri(pythonCrosswordRebuildUrl)
                    .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                    .bodyValue(request)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
            return extractCrosswordPreview(responseBody);
        } catch (Exception e) {
            log.error("Strict rebuild Crossword that bai: {}", e.getMessage(), e);
            throw new CrosswordValidationException(
                    "Khong the dung lai luoi Crossword. Hay kiem tra cac dap an va thu lai.", e);
        }
    }

    private String callPythonCrosswordRegenerate(
            String filePath, int questionIndex, RegenerateQuestionRequest request) {
        try {
            byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));
            org.springframework.core.io.ByteArrayResource resource =
                    new org.springframework.core.io.ByteArrayResource(fileBytes) {
                        @Override
                        public String getFilename() {
                            return Paths.get(filePath).getFileName().toString();
                        }
                    };

            Map<String, Object> draft = new LinkedHashMap<>();
            draft.put("size", request.getCrossword().getSize());
            draft.put("entries", request.getCrossword().getEntries());
            draft.put("entry_index", questionIndex);
            draft.put("question_context", request.getQuestionContext() == null ? "" : request.getQuestionContext());
            draft.put("difficulty", request.getDifficulty() == null ? "Trung binh" : request.getDifficulty());
            draft.put("language", request.getLanguage() == null ? "Tieng Viet" : request.getLanguage());

            org.springframework.http.client.MultipartBodyBuilder builder =
                    new org.springframework.http.client.MultipartBodyBuilder();
            builder.part("file", resource);
            builder.part("draft_json", objectMapper.writeValueAsString(draft));

            String responseBody = webClient.post()
                    .uri(pythonCrosswordRegenerateUrl)
                    .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                    .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
            return extractCrosswordPreview(responseBody);
        } catch (CrosswordValidationException e) {
            throw e;
        } catch (Exception e) {
            log.error("Regenerate preview Crossword that bai: {}", e.getMessage(), e);
            throw new CrosswordValidationException(
                    "Khong the sinh lai clue-answer hoac dung luoi preview.", e);
        }
    }

    private String extractCrosswordPreview(String responseBody) throws IOException {
        if (responseBody == null || responseBody.isBlank()) {
            throw new CrosswordValidationException("Python AI khong tra ve preview Crossword");
        }
        JsonNode response = objectMapper.readTree(responseBody);
        if (!response.path("success").asBoolean(false) || response.path("data").isMissingNode()) {
            throw new CrosswordValidationException("Python AI tra ve preview Crossword khong hop le");
        }
        return objectMapper.writeValueAsString(response.get("data"));
    }

    private String callPythonSpeedQuizRegenerate(
            String filePath, int questionIndex, String existingContentJson, RegenerateQuestionRequest request) throws IOException {
        log.info("Goi Python regenerate Speed Quiz question - index: {}", questionIndex);
        
        try {
            byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));
            org.springframework.core.io.ByteArrayResource resource = 
                    new org.springframework.core.io.ByteArrayResource(fileBytes) {
                        @Override
                        public String getFilename() {
                            return Paths.get(filePath).getFileName().toString();
                        }
                    };

            org.springframework.http.client.MultipartBodyBuilder builder = 
                    new org.springframework.http.client.MultipartBodyBuilder();
            builder.part("file", resource);
            builder.part("question_index", questionIndex);
            builder.part("existing_questions_json", existingContentJson);
            builder.part("question_context", request.getQuestionContext() != null ? request.getQuestionContext() : "");
            builder.part("difficulty", request.getDifficulty() != null ? request.getDifficulty() : "Trung binh");
            builder.part("language", request.getLanguage() != null ? request.getLanguage() : "Tieng Viet");

            log.debug("Calling Python endpoint: {}", pythonSpeedquizRegenerateUrl);
            String responseBody = webClient.post()
                    .uri(pythonSpeedquizRegenerateUrl)
                    .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                    .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
            log.info("[RESPONSE] Python regenerate Speed Quiz response: {}", responseBody);
            return responseBody;
        } catch (Exception e) {
            log.error("Loi khi goi Python regenerate Speed Quiz tai URL={}: {}", 
                    pythonSpeedquizRegenerateUrl, e.getMessage(), e);
            throw e;
        }
    }

    private String callPythonMatchingPairRegenerate(
            String filePath, int pairIndex, String existingContentJson, RegenerateQuestionRequest request) throws IOException {
        log.info("Goi Python regenerate Matching Pair - index: {}", pairIndex);
        
        try {
            byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));
            org.springframework.core.io.ByteArrayResource resource = 
                    new org.springframework.core.io.ByteArrayResource(fileBytes) {
                        @Override
                        public String getFilename() {
                            return Paths.get(filePath).getFileName().toString();
                        }
                    };

            org.springframework.http.client.MultipartBodyBuilder builder = 
                    new org.springframework.http.client.MultipartBodyBuilder();
            builder.part("file", resource);
            builder.part("pair_index", pairIndex);
            builder.part("existing_pairs_json", existingContentJson);
            builder.part("question_context", request.getQuestionContext() != null ? request.getQuestionContext() : "");
            builder.part("difficulty", request.getDifficulty() != null ? request.getDifficulty() : "Trung binh");
            builder.part("language", request.getLanguage() != null ? request.getLanguage() : "Tieng Viet");

            log.debug("Calling Python endpoint: {}", pythonMatchingRegenerateUrl);
            String responseBody = webClient.post()
                    .uri(pythonMatchingRegenerateUrl)
                    .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                    .body(org.springframework.web.reactive.function.BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
            log.info("[RESPONSE] Python regenerate Matching Pair response: {}", responseBody);
            return responseBody;
        } catch (Exception e) {
            log.error("Loi khi goi Python regenerate Matching Pair tai URL={}: {}", 
                    pythonMatchingRegenerateUrl, e.getMessage(), e);
            throw e;
        }
    }

    private AiGameResponse callPythonAiServiceForRegenerate(
            String filePath, String title, int numQuestions, int timePerQuestion,
            String difficulty, String language, String focusArea) throws IOException {

        // Deprecated: Use callPythonSpeedQuizRegenerate() or callPythonMatchingPairRegenerate() instead
        // This method is kept for backward compatibility but should not be used for new code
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

    private ArtifactDetailResponse mapToPreviewResponse(
            GameArtifact artifact, String previewContentJson) {
        return ArtifactDetailResponse.builder()
                .id(artifact.getId())
                .title(artifact.getTitle())
                .artifactType(artifact.getArtifactType())
                .contentJson(previewContentJson)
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
