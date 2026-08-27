package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Response tra ve noi dung game (cau hoi + cau hinh thoi gian) cho student dang choi.
 * Tra contentJson duoc parse thanh JSON object de Frontend Speed Quiz khong can tu parse.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomQuestionsResponse {
    private String roomCode;
    private String artifactTitle;
    private String artifactType;
    private String contentJson;
}