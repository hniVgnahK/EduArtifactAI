package com.fabulous.edu_minigame.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fabulous.edu_minigame.security.ParticipantTokens;
import com.fabulous.edu_minigame.service.impl.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GameRulesTest {
    private final GameContentService content=new GameContentServiceImpl(new ObjectMapper());

    @Test void fasterCorrectAnswersAndStreakIncreaseScore(){
        assertTrue(PlayerGameServiceImpl.quizPoints(15,1000,1)>PlayerGameServiceImpl.quizPoints(15,14000,1));
        assertTrue(PlayerGameServiceImpl.quizPoints(15,1000,3)>PlayerGameServiceImpl.quizPoints(15,1000,1));
        assertEquals(PlayerGameServiceImpl.quizPoints(15,1000,6),PlayerGameServiceImpl.quizPoints(15,1000,100));
    }
    @Test void legacyQuizGetsExplicitDefaultAndPreservesMetadata(){
        var normalized=content.normalize("SPEED_QUIZ","[{\"question\":\"What is TCP?\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"answer_index\":0,\"source_refs\":[30]}]");
        assertEquals(15,normalized.path("timePerQuestion").asInt());
        assertEquals(30,normalized.path("questions").get(0).path("source_refs").get(0).asInt());
    }
    @Test void duplicateMatchingIdsAreRejected(){
        assertThrows(IllegalArgumentException.class,()->content.normalize("MATCHING_PAIR","{\"pairs\":[{\"id\":1,\"term\":\"TCP\",\"definition\":\"Reliable\"},{\"id\":1,\"term\":\"UDP\",\"definition\":\"Fast\"}]}"));
    }
    @Test void wrongCrosswordLettersAreRejected(){
        assertThrows(IllegalArgumentException.class,()->content.normalize("CROSSWORD","{\"size\":10,\"grid\":[],\"clues\":[{\"id\":1,\"answer\":\"TCP\",\"clue\":\"protocol\",\"direction\":\"ACROSS\",\"start_row\":1,\"start_col\":0},{\"id\":2,\"answer\":\"UDP\",\"clue\":\"protocol\",\"direction\":\"DOWN\",\"start_row\":0,\"start_col\":1}]}"));
    }
    @Test void csvEscapesFormulaAndQuotes(){
        assertEquals("\"'=1+1\"",ExportServiceImpl.csvCell("=1+1"));
        assertEquals("\"a,\"\"b\"\"\"",ExportServiceImpl.csvCell("a,\"b\""));
        assertEquals("\"' @SUM(A1)\"",ExportServiceImpl.csvCell(" @SUM(A1)"));
    }
    @Test void participantTokensCannotBeGuessedFromParticipantId(){
        String token=ParticipantTokens.create();String hash=ParticipantTokens.hash(token);
        assertNotEquals(token,hash);assertTrue(ParticipantTokens.matches(token,hash));assertFalse(ParticipantTokens.matches(ParticipantTokens.create(),hash));assertFalse(ParticipantTokens.matches(null,hash));
    }
}
