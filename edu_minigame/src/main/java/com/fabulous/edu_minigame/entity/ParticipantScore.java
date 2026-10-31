package com.fabulous.edu_minigame.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "participant_scores")
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class ParticipantScore extends BaseEntity{
    private String tokenHash;
    @Column(columnDefinition="TEXT") private String progressJson = "{}";
    private java.time.Instant questionStartedAt;
    private java.time.Instant availableAt;
    private java.time.Instant deadline;
    private int currentIndex = 0;
    private boolean completed = false;
    @Column(nullable=false) private boolean serverVerified = false;
    @Column(name = "student_name", nullable = false)
    private String studentName;

    @Column(nullable = false)
    private Integer score;

    @Column(nullable = false)
    private Integer streak; // Chuỗi trả lời đúng liên tiếp

    @Column(name = "submission_time")
    private LocalDateTime submissionTime; // Thời điểm nộp bài (dùng cho Crossword)

    @Column(name = "time_spent")
    private Integer timeSpent; // Thời gian hoàn thành (giây), dùng cho Crossword

    // Khóa ngoại nối về GameRoom
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private GameRoom gameRoom;
}
