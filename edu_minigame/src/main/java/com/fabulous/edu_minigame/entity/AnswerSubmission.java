package com.fabulous.edu_minigame.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.util.UUID;

@Entity
@Table(name="answer_submissions", uniqueConstraints=@UniqueConstraint(columnNames={"participant_id","submission_id"}))
@Data
@EqualsAndHashCode(callSuper=true)
public class AnswerSubmission extends BaseEntity {
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="participant_id",nullable=false)
    private ParticipantScore participant;
    @Column(name="submission_id",nullable=false) private UUID submissionId;
    @Column(nullable=false) private String requestHash;
    @Column(columnDefinition="TEXT",nullable=false) private String responseJson;
}
