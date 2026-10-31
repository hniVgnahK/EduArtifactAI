package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateRoomRequest {
    @NotNull(message = "Artifact ID khong duoc de trong")
    private UUID artifactId;

    @Min(value = 2, message = "So nguoi choi toi thieu la 2")
    @Max(value = 100, message = "So nguoi choi toi da la 100")
    private Integer maxPlayers;

    @Min(value = 30, message = "Thoi gian choi toi thieu la 30 giay")
    @Max(value = 600, message = "Thoi gian choi toi da la 600 giay")
    private Integer timeLimitSeconds;
}
