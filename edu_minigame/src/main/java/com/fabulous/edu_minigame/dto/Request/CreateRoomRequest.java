package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.UUID;

@Data
public class CreateRoomRequest {
    @NotNull(message = "Artifact ID khong duoc de trong")
    private UUID artifactId;
}
