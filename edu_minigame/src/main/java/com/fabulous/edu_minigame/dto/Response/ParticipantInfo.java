package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Thong tin toi thieu ve mot nguoi tham gia phong choi,
 * dung de hien thi danh sach nguoi choi trong phong cho (lobby).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ParticipantInfo {
    private UUID id;
    private String playerName;
    private LocalDateTime joinedAt;
}
