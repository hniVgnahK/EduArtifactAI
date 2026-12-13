package com.fabulous.edu_minigame.service;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import com.fabulous.edu_minigame.entity.GameRoom;
import java.util.List;
/** Aggregates the first answer per learner and item for one frozen content version. */
public interface QuestionAnalysisService {
    List<QuestionAnalysisDTO> analyze(List<GameRoom> rooms);
}
