package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import com.fabulous.edu_minigame.dto.Request.*;
import com.fabulous.edu_minigame.dto.Response.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.exception.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import java.io.IOException;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeoutException;

@Service
@RequiredArgsConstructor
@Slf4j
public class GameArtifactServiceImpl implements GameArtifactService {
    private static final String AI_TIMEOUT_MESSAGE = "Dịch vụ AI mất quá nhiều thời gian xử lý. Vui lòng thử lại.";
    private final LectureRepository lectureRepository;
    private final GameArtifactRepository gameArtifactRepository;
    private final UserRepository userRepository;
    private final WebClient webClient;
    private final ObjectMapper objectMapper;
    private final AccessService access;
    private final GameContentService contentService;
    private final TemplateService templates;
    @Value("${file.upload-dir}") private String uploadDir;
    @Value("${python.api.url}") private String pythonApiUrl;
    @Value("${python.api.matching-url}") private String pythonMatchingApiUrl;
    @Value("${python.api.crossword-url}") private String pythonCrosswordApiUrl;
    @Value("${python.api.crossword-rebuild-url}") private String pythonCrosswordRebuildUrl;
    @Value("${python.api.crossword-regenerate-url}") private String pythonCrosswordRegenerateUrl;
    @Value("${python.api.speedquiz-regenerate-url}") private String pythonSpeedquizRegenerateUrl;
    @Value("${python.api.matching-regenerate-url}") private String pythonMatchingRegenerateUrl;

    @Override
    @Transactional(rollbackFor=Exception.class)
    public ArtifactDetailResponse generateGameFromLecture(MultipartFile file, String title, String artifactType, int numQuestions, int timePerQuestion, String difficulty, String language, String focusArea) throws IOException {
        templates.requireEnabled(artifactType);
        User user=access.currentUser();
        String original=Paths.get(Objects.requireNonNullElse(file.getOriginalFilename(), "")).getFileName().toString();
        String extension=original.toLowerCase(Locale.ROOT);
        if (!(extension.endsWith(".pdf") || extension.endsWith(".pptx") || extension.endsWith(".docx"))) {
            throw new IllegalArgumentException("Chỉ hỗ trợ PDF, PPTX và DOCX. Hãy chuyển tệp .ppt hoặc .doc sang định dạng mới.");
        }
        if (file.isEmpty() || file.getSize()>50L*1024*1024) {
            throw new IllegalArgumentException("Tài liệu phải có dung lượng từ 1 byte đến 50 MB");
        }
        Path directory=Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(directory);
        Path target=directory.resolve(UUID.randomUUID()+"_"+original).normalize();
        if (!target.startsWith(directory)) throw new IllegalArgumentException("Tên file không hợp lệ");
        log.info("Generate artifact type={} count={}",artifactType,numQuestions);
        file.transferTo(target);
        try {
            MultipartBodyBuilder body=fileBody(target);
            body.part("difficulty",difficulty); body.part("language",language); body.part("focus_area",focusArea);
            String endpoint;
            if (artifactType.equals("MATCHING_PAIR")) { endpoint=pythonMatchingApiUrl; body.part("num_pairs",numQuestions); }
            else if (artifactType.equals("CROSSWORD")) { endpoint=pythonCrosswordApiUrl; body.part("grid_size",numQuestions<=8?10:numQuestions<=11?12:15); }
            else { endpoint=pythonApiUrl; body.part("num_questions",numQuestions); body.part("time_per_question",timePerQuestion); }
            JsonNode result=postForm(endpoint,body);
            ObjectNode generated=contentService.normalize(artifactType,result.path("contentJson").asText());
            if(!artifactType.equals("SPEED_QUIZ"))generated.put("time_limit_seconds",templates.list().stream().filter(t->t.artifactType().equals(artifactType)).findFirst().orElseThrow().defaultSeconds());
            String normalized=generated.toString();
            Lecture lecture=new Lecture(); lecture.setTitle(title); lecture.setFilePath(target.toString()); lecture.setUser(user);
            lecture=lectureRepository.save(lecture);
            GameArtifact artifact=new GameArtifact(); artifact.setTitle(title); artifact.setArtifactType(artifactType); artifact.setContentJson(normalized); artifact.setLecture(lecture);
            return detail(gameArtifactRepository.save(artifact),normalized);
        } catch (Exception ex) {
            Files.deleteIfExists(target);
            throw ex;
        }
    }

    @Override @Transactional(readOnly=true)
    public List<ArtifactListResponse> getArtifactsByCurrentUser() {
        return gameArtifactRepository.findByLectureUserOrderByCreatedAtDesc(access.currentUser()).stream().filter(a->!a.isArchived()).map(a->ArtifactListResponse.builder().id(a.getId()).title(a.getTitle()).artifactType(a.getArtifactType()).lectureTitle(a.getLecture().getTitle()).createdAt(a.getCreatedAt()).build()).toList();
    }

    private GameArtifact owned(UUID id) {
        GameArtifact artifact=gameArtifactRepository.findById(id).filter(a->!a.isArchived()).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy trò chơi"));
        access.requireArtifactOwner(artifact);
        return artifact;
    }

    @Override @Transactional(readOnly=true)
    public ArtifactDetailResponse getArtifactById(UUID id) {
        GameArtifact artifact=owned(id);
        return detail(artifact,contentService.normalize(artifact.getArtifactType(),artifact.getContentJson()).toString());
    }

    @Override @Transactional
    public ArtifactDetailResponse updateArtifact(UUID id, UpdateArtifactRequest request) {
        GameArtifact artifact=owned(id);
        String normalized=validateDraft(artifact,request);
        artifact.setTitle(request.getTitle()); artifact.setContentJson(normalized);
        log.info("Save artifact id={}",id);
        return detail(gameArtifactRepository.save(artifact),normalized);
    }

    @Override @Transactional(readOnly=true)
    public ArtifactDetailResponse previewArtifact(UUID id,UpdateArtifactRequest request) {
        GameArtifact artifact=owned(id);log.info("Preview artifact id={}",id);
        ArtifactDetailResponse result=detail(artifact,validateDraft(artifact,request));result.setTitle(request.getTitle());return result;
    }

    private String validateDraft(GameArtifact artifact,UpdateArtifactRequest request) {
        ObjectNode content;
        if (artifact.getArtifactType().equals("CROSSWORD")) {
            if(request.getCrossword()==null) throw new CrosswordValidationException("Thiếu bản nháp Crossword");
            content=readObject(request.getContentJson());
            ObjectNode rebuilt=(ObjectNode)postJson(pythonCrosswordRebuildUrl,request.getCrossword());
            content.setAll(rebuilt);
        } else content=readObjectOrQuiz(request.getContentJson(),artifact.getArtifactType());
        return contentService.normalize(artifact.getArtifactType(),content.toString()).toString();
    }

    @Override @Transactional
    public void deleteArtifact(UUID id) {
        GameArtifact artifact=owned(id);
        // Keep referenced lectures and room history after removing a game from the teacher library.
        artifact.setArchived(true); gameArtifactRepository.save(artifact);
        log.info("Archive artifact id={}",id);
    }

    @Override @Transactional(readOnly=true)
    public ArtifactDetailResponse regenerateSingleQuestion(UUID id,int index,RegenerateQuestionRequest request) {
        GameArtifact artifact=owned(id);
        templates.requireEnabled(artifact.getArtifactType());
        ObjectNode content=readObjectOrQuiz(request.getDraftContentJson()!=null?request.getDraftContentJson():artifact.getContentJson(),artifact.getArtifactType());
        try {
            MultipartBodyBuilder body=fileBody(Paths.get(artifact.getLecture().getFilePath()));
            String difficulty=Objects.requireNonNullElse(request.getDifficulty(),"medium"), language=Objects.requireNonNullElse(request.getLanguage(),"vi");
            if(artifact.getArtifactType().equals("CROSSWORD")) {
                if(request.getCrossword()==null || index<0 || index>=request.getCrossword().getEntries().size()) throw new CrosswordValidationException("Bản nháp hoặc vị trí Crossword không hợp lệ");
                Map<String,Object> draft=new LinkedHashMap<>();
                draft.put("size",request.getCrossword().getSize()); draft.put("entries",request.getCrossword().getEntries()); draft.put("entry_index",index);
                draft.put("question_context",Objects.requireNonNullElse(request.getQuestionContext(),"")); draft.put("difficulty",difficulty); draft.put("language",language);
                body.part("draft_json",objectMapper.writeValueAsString(draft));
                content.setAll((ObjectNode)postForm(pythonCrosswordRegenerateUrl,body));
            } else {
                String key=artifact.getArtifactType().equals("SPEED_QUIZ")?"questions":"pairs";
                JsonNode items=content.path(key);
                if(!items.isArray() || index<0 || index>=items.size()) throw new IllegalArgumentException("Vị trí câu hỏi không hợp lệ");
                body.part(key.equals("questions")?"question_index":"pair_index",index);
                body.part(key.equals("questions")?"existing_questions_json":"existing_pairs_json",content.toString());
                body.part("difficulty",difficulty); body.part("language",language); body.part("question_context",Objects.requireNonNullElse(request.getQuestionContext(),""));
                ObjectNode replacement=(ObjectNode)postForm(key.equals("questions")?pythonSpeedquizRegenerateUrl:pythonMatchingRegenerateUrl,body);
                if(key.equals("pairs")) replacement.set("id",items.get(index).get("id"));
                ((ArrayNode)items).set(index,replacement);
            }
            log.info("Regenerate preview artifact={} index={}",id,index);
            return detail(artifact,contentService.normalize(artifact.getArtifactType(),content.toString()).toString());
        } catch(IOException ex) { throw new AiServiceException("Không thể đọc tài liệu gốc",ex); }
    }

    private MultipartBodyBuilder fileBody(Path file) throws IOException {
        byte[] bytes=Files.readAllBytes(file);
        MultipartBodyBuilder body=new MultipartBodyBuilder();
        body.part("file",new ByteArrayResource(bytes) { @Override public String getFilename() { return file.getFileName().toString(); } });
        return body;
    }

    private JsonNode postForm(String url,MultipartBodyBuilder body) {
        try {
            return unwrap(webClient.post().uri(url).contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(BodyInserters.fromMultipartData(body.build())).retrieve().bodyToMono(String.class)
                    .timeout(Duration.ofSeconds(130)).block());
        } catch (Exception ex) {
            throw aiFailure(ex);
        }
    }

    private AiServiceException aiFailure(Exception ex) {
        if (ex instanceof WebClientResponseException response) {
            if (response.getStatusCode().value() == 400 && "true".equals(response.getHeaders().getFirst("X-Document-Error"))) {
                String message = "Không đọc được tài liệu. Hãy kiểm tra định dạng hoặc tải tệp khác.";
                try {
                    String detail = objectMapper.readTree(response.getResponseBodyAsString()).path("message").asText();
                    if (!detail.isBlank() && detail.length() <= 400) message = detail;
                } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
                    // Keep the safe fallback if the upstream response is malformed.
                }
                return new AiServiceException(HttpStatus.BAD_REQUEST, message, ex);
            }
            return switch (response.getStatusCode().value()) {
                case 429 -> new AiServiceException(HttpStatus.TOO_MANY_REQUESTS,
                        "Dịch vụ AI đã chạm giới hạn yêu cầu. Vui lòng thử lại sau.", ex);
                case 503 -> new AiServiceException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Dịch vụ AI đang quá tải. Vui lòng thử lại sau ít phút.", ex);
                case 408, 504 -> new AiServiceException(HttpStatus.GATEWAY_TIMEOUT, AI_TIMEOUT_MESSAGE, ex);
                default -> new AiServiceException("AI không tạo được nội dung hợp lệ. Vui lòng thử lại.", ex);
            };
        }
        Throwable cause = NestedExceptionUtils.getMostSpecificCause(ex);
        if (cause instanceof TimeoutException || cause instanceof io.netty.handler.timeout.TimeoutException
                || cause instanceof io.netty.channel.ConnectTimeoutException) {
            return new AiServiceException(HttpStatus.GATEWAY_TIMEOUT, AI_TIMEOUT_MESSAGE, ex);
        }
        return new AiServiceException("AI không tạo được nội dung hợp lệ. Vui lòng thử lại.", ex);
    }

    private JsonNode postJson(String url,Object body) {
        try { return unwrap(webClient.post().uri(url).contentType(MediaType.APPLICATION_JSON).bodyValue(body).retrieve().bodyToMono(String.class).block(Duration.ofSeconds(130))); }
        catch(Exception ex) { throw new CrosswordValidationException("Không thể dựng đủ ô chữ từ bản nháp",ex); }
    }

    private JsonNode unwrap(String response) throws IOException {
        JsonNode envelope=objectMapper.readTree(response);
        if(!envelope.path("success").asBoolean() || envelope.path("data").isNull() || envelope.path("data").isMissingNode()) throw new IOException("Invalid AI envelope");
        return envelope.get("data");
    }

    private ObjectNode readObject(String json) {
        try { JsonNode result=objectMapper.readTree(json); if(!result.isObject()) throw new IllegalArgumentException("Nội dung phải là JSON object"); return (ObjectNode)result; }
        catch(IOException ex) { throw new IllegalArgumentException("JSON không hợp lệ",ex); }
    }
    private ObjectNode readObjectOrQuiz(String json,String type) {
        try { JsonNode result=objectMapper.readTree(json); if(result.isArray() && type.equals("SPEED_QUIZ")) { ObjectNode node=objectMapper.createObjectNode();node.set("questions",result);return node; } return readObject(json); }
        catch(IOException ex) { throw new IllegalArgumentException("JSON không hợp lệ",ex); }
    }
    private ArtifactDetailResponse detail(GameArtifact artifact,String content) {
        String filePath = Objects.toString(artifact.getLecture().getFilePath(), "").toLowerCase(Locale.ROOT);
        String sourceFormat = filePath.endsWith(".docx") ? "DOCX" : filePath.endsWith(".pdf") ? "PDF" : filePath.endsWith(".pptx") ? "PPTX" : null;
        return ArtifactDetailResponse.builder().id(artifact.getId()).title(artifact.getTitle()).artifactType(artifact.getArtifactType()).contentJson(content).lectureTitle(artifact.getLecture().getTitle()).sourceFormat(sourceFormat).createdAt(artifact.getCreatedAt()).updatedAt(artifact.getUpdatedAt()).build();
    }
}
