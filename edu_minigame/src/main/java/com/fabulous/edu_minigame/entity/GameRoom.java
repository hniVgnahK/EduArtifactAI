package com.fabulous.edu_minigame.entity;

import com.fabulous.edu_minigame.entity.Enum.RoomStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.util.List;

@Entity
@Table(name = "game_rooms")
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class GameRoom extends BaseEntity {
    @Column(columnDefinition="TEXT") private String snapshotContent;
    private String snapshotTitle;
    private String snapshotType;
    private String contentVersion;
    private java.time.Instant startedAt;
    private java.time.Instant deadline;
    private java.time.Instant endedAt;
    @Column(name = "room_code", nullable = false, unique = true, length = 10)
    private String roomCode; // Mã PIN để học sinh nhập vào

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RoomStatus status;

    // Khóa ngoại nối về GameArtifact
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "artifact_id", nullable = false)
    private GameArtifact gameArtifact;

    // ID cua giao vien tao phong (host)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "host_user_id", nullable = false)
    private User hostUser;

    // Một phòng chơi có nhiều điểm số của học sinh
    @OneToMany(mappedBy = "gameRoom", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<ParticipantScore> participantScores;

    // So luong nguoi choi toi da (mac dinh 30)
    @Column(name = "max_players")
    private Integer maxPlayers = 30;

    // Thoi gian choi tinh theo giay (mac dinh 300 = 5 phut)
    @Column(name = "time_limit_seconds")
    private Integer timeLimitSeconds = 300;
}
