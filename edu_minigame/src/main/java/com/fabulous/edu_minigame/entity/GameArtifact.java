package com.fabulous.edu_minigame.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.util.List;

@Entity
@Table(name = "game_artifacts")
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class GameArtifact extends BaseEntity{
    @Column(nullable = false)
    private boolean archived = false;
    @Column(nullable = false)
    private String title;

    @Column(name = "artifact_type", nullable = false)
    private String artifactType; // Ví dụ: "SPEED_QUIZ"

    // Sử dụng kiểu TEXT trong PostgreSQL để lưu trữ chuỗi JSON dài
    @Column(name = "content_json", columnDefinition = "TEXT", nullable = false)
    private String contentJson;

    @JsonIgnore
    // Khóa ngoại nối về Lecture
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lecture_id", nullable = false)
    private Lecture lecture;

    // Một cấu trúc game có thể mở thành nhiều phòng chơi
    @OneToMany(mappedBy = "gameArtifact", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<GameRoom> gameRooms;
}
