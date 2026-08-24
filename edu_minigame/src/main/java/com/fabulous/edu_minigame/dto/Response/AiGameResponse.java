package com.fabulous.edu_minigame.dto.Response;

import lombok.Data;

@Data
public class AiGameResponse {
    // Tên của trò chơi (Ví dụ: "Thử thách Thuật ngữ Mạng")
    private String title;

    // Loại trò chơi (Sẽ là "SPEED_QUIZ" cho MVP hiện tại)
    private String artifactType;

    // Toàn bộ cấu trúc câu hỏi, đáp án dưới dạng chuỗi JSON nguyên bản
    private String contentJson;
}
