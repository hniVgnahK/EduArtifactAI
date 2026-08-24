package com.fabulous.edu_minigame.dto.Request;

import lombok.Data;

@Data
public class AuthRequest {
    private String email;
    private String password;
}
