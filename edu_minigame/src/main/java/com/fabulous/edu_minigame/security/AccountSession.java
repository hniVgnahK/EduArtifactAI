package com.fabulous.edu_minigame.security;

import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AccountSession {
    private final JwtUtil jwt;

    public AuthResponse issue(CustomUserDetails account) {
        return AuthResponse.builder().token(jwt.generateToken(account))
                .userId(account.getUserId().toString()).email(account.getUsername())
                .username(account.getDisplayName()).role(account.getRole())
                .message("Đã xác thực tài khoản.").build();
    }
}
