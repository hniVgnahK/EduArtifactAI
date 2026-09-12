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
