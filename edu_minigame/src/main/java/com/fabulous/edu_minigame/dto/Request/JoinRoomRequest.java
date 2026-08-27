package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class JoinRoomRequest {
    @NotBlank(message = "Ten khong duoc de trong")
    @Size(min = 2, max = 50, message = "Ten phai tu 2 den 50 ky tu")
    private String playerName;
}
