package com.fabulous.edu_minigame.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fabulous.edu_minigame.dto.Request.CrosswordDraftEntryRequest;
import com.fabulous.edu_minigame.dto.Request.CrosswordRegenerateDraftRequest;
import com.fabulous.edu_minigame.dto.Request.CrosswordRebuildRequest;
import com.fabulous.edu_minigame.dto.Request.RegenerateQuestionRequest;
import com.fabulous.edu_minigame.dto.Request.UpdateArtifactRequest;
import com.fabulous.edu_minigame.dto.Response.ArtifactDetailResponse;
import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.Lecture;
import com.fabulous.edu_minigame.exception.AiServiceException;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.LectureRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.service.impl.GameArtifactServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GameArtifactServiceImplCrosswordTest {
    private static final String PREVIEW_JSON = """
            {"success":true,"message":"ok","data":{"size":10,"grid":[{"row":5,"col":2,"letter":"P"},{"row":5,"col":3,"letter":"Y"},{"row":5,"col":4,"letter":"T"},{"row":5,"col":5,"letter":"H"},{"row":5,"col":6,"letter":"O"},{"row":5,"col":7,"letter":"N"},{"row":6,"col":4,"letter":"O"},{"row":7,"col":4,"letter":"A"},{"row":8,"col":4,"letter":"N"}],"clues":[
            {"id":1,"direction":"ACROSS","number":1,"clue":"Ngon ngu lap trinh pho bien","answer":"PYTHON","start_row":5,"start_col":2},
            {"id":2,"direction":"DOWN","number":2,"clue":"Mon hoc nghien cuu cac con so","answer":"TOAN","start_row":5,"start_col":4}
            ]},"timestamp":"2026-09-10T00:00:00Z"}
            """;

    @TempDir
    Path tempDir;

    @Test
    void regenerateCrosswordReturnsPreviewWithoutSaving() throws Exception {
        TestContext context = createContext();
        Path lectureFile = Files.writeString(tempDir.resolve("lecture.txt"), "lecture");
        GameArtifact artifact = createArtifact(context.artifactId(), lectureFile);
        when(context.artifactRepository().findById(context.artifactId())).thenReturn(Optional.of(artifact));

        ArtifactDetailResponse response = context.service().regenerateSingleQuestion(
                context.artifactId(), 0, regenerateRequest());

        assertEquals("CROSSWORD", response.getArtifactType());
        assertEquals(10, context.objectMapper().readTree(response.getContentJson()).get("size").asInt());
        verify(context.artifactRepository(), never()).save(any(GameArtifact.class));
    }

    @ParameterizedTest
    @CsvSource({"429, giới hạn", "503, quá tải", "504, quá nhiều thời gian"})
    void regeneratePreservesActionableAiFailures(int status, String message) throws Exception {
        TestContext context = createContext(HttpStatus.valueOf(status));
        Path lectureFile = Files.writeString(tempDir.resolve("lecture.pdf"), "lecture");
        when(context.artifactRepository().findById(context.artifactId()))
                .thenReturn(Optional.of(createArtifact(context.artifactId(), lectureFile)));

        AiServiceException error = assertThrows(AiServiceException.class, () ->
                context.service().regenerateSingleQuestion(context.artifactId(), 0, regenerateRequest()));

        assertEquals(status, error.getStatus().value());
        assertTrue(error.getMessage().contains(message));
        verify(context.artifactRepository(), never()).save(any(GameArtifact.class));
    }

    @Test
    void updateCrosswordSavesOnlyRebuiltContent() throws Exception {
        TestContext context = createContext();
        GameArtifact artifact = createArtifact(context.artifactId(), tempDir.resolve("unused.txt"));
        when(context.artifactRepository().findById(context.artifactId())).thenReturn(Optional.of(artifact));
        when(context.artifactRepository().save(any(GameArtifact.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        UpdateArtifactRequest request = new UpdateArtifactRequest();
        request.setTitle("Crossword da duyet");
        request.setContentJson("{\"untrusted\":true}");
        request.setCrossword(draft());

        ArtifactDetailResponse response = context.service().updateArtifact(context.artifactId(), request);

        assertEquals("Crossword da duyet", response.getTitle());
        assertEquals(10, context.objectMapper().readTree(response.getContentJson()).get("size").asInt());
        verify(context.artifactRepository()).save(artifact);
    }

    private TestContext createContext() {
        return createContext(HttpStatus.OK);
    }

    private TestContext createContext(HttpStatus status) {
        GameArtifactRepository artifactRepository = mock(GameArtifactRepository.class);
        ObjectMapper objectMapper = new ObjectMapper();
        WebClient webClient = WebClient.builder().exchangeFunction(request -> Mono.just(
                ClientResponse.create(status)
                        .header("Content-Type", "application/json")
                        .body(PREVIEW_JSON)
                        .build())).build();
        GameArtifactServiceImpl service = new GameArtifactServiceImpl(
                mock(LectureRepository.class), artifactRepository, mock(UserRepository.class),
                webClient, objectMapper, mock(AccessService.class),
                new com.fabulous.edu_minigame.service.impl.GameContentServiceImpl(objectMapper), mock(TemplateService.class));
        ReflectionTestUtils.setField(service, "pythonCrosswordRebuildUrl", "http://python/rebuild");
        ReflectionTestUtils.setField(service, "pythonCrosswordRegenerateUrl", "http://python/regenerate");
        return new TestContext(service, artifactRepository, objectMapper, UUID.randomUUID());
    }

    private GameArtifact createArtifact(UUID artifactId, Path lectureFile) {
        Lecture lecture = new Lecture();
        lecture.setTitle("Lecture");
        lecture.setFilePath(lectureFile.toString());
        GameArtifact artifact = new GameArtifact();
        artifact.setId(artifactId);
        artifact.setTitle("Crossword");
        artifact.setArtifactType("CROSSWORD");
        artifact.setContentJson("{\"size\":10,\"grid\":[],\"clues\":[]}");
        artifact.setLecture(lecture);
        return artifact;
    }

    private RegenerateQuestionRequest regenerateRequest() {
        RegenerateQuestionRequest request = new RegenerateQuestionRequest();
        request.setQuestionContext("Khai niem cot loi");
        request.setDifficulty("Trung binh");
        request.setLanguage("Tieng Viet");
        CrosswordRebuildRequest strictDraft = draft();
        strictDraft.getEntries().get(0).setAnswer("");
        strictDraft.getEntries().get(0).setClue("");
        CrosswordRegenerateDraftRequest regenerateDraft = new CrosswordRegenerateDraftRequest();
        regenerateDraft.setSize(strictDraft.getSize());
        regenerateDraft.setEntries(strictDraft.getEntries());
        request.setCrossword(regenerateDraft);
        return request;
    }

    private CrosswordRebuildRequest draft() {
        CrosswordDraftEntryRequest first = new CrosswordDraftEntryRequest();
        first.setAnswer("PYTHON");
        first.setClue("Ngon ngu lap trinh pho bien");
        CrosswordDraftEntryRequest second = new CrosswordDraftEntryRequest();
        second.setAnswer("TOAN");
        second.setClue("Mon hoc nghien cuu cac con so");
        CrosswordRebuildRequest draft = new CrosswordRebuildRequest();
        draft.setSize(10);
        draft.setEntries(List.of(first, second));
        return draft;
    }

    private record TestContext(
            GameArtifactServiceImpl service,
            GameArtifactRepository artifactRepository,
            ObjectMapper objectMapper,
            UUID artifactId) {
    }
}
