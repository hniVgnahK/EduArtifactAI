package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.QuestionAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * Repository cho QuestionAnswer entity.
 * Dùng để query câu trả lời của học sinh cho Question Analysis.
 */
@Repository
public interface QuestionAnswerRepository extends JpaRepository<QuestionAnswer, UUID> {
    java.util.Optional<QuestionAnswer> findByParticipantScoreIdAndQuestionIndex(UUID participantId,Integer questionIndex);
    
    /**
     * Lấy tất cả câu trả lời cho một artifact cụ thể.
     * Dùng để tính Question Analysis (correctRate, answerDistribution).
     */
    @Query("SELECT qa FROM QuestionAnswer qa WHERE qa.gameArtifact.id = :artifactId")
    List<QuestionAnswer> findByGameArtifactId(@Param("artifactId") UUID artifactId);
    
    /**
     * Lấy tất cả câu trả lời cho một session cụ thể (theo roomCode).
     * Dùng để tính Question Analysis riêng cho từng session chơi.
     */
    @Query("SELECT qa FROM QuestionAnswer qa " +
           "JOIN qa.participantScore ps " +
           "JOIN ps.gameRoom gr " +
           "WHERE gr.roomCode = :roomCode")
    List<QuestionAnswer> findByRoomCode(@Param("roomCode") String roomCode);
}
