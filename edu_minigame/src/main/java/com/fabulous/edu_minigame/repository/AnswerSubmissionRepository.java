package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.AnswerSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface AnswerSubmissionRepository extends JpaRepository<AnswerSubmission,UUID> {
    Optional<AnswerSubmission> findByParticipantIdAndSubmissionId(UUID participantId,UUID submissionId);
}
