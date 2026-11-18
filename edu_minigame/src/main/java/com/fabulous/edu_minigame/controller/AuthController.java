package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Request.AuthRequest;
import com.fabulous.edu_minigame.dto.Request.RegisterRequest;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.security.StagingSignup;
import com.fabulous.edu_minigame.security.GoogleIdentityVerifier;
import com.fabulous.edu_minigame.service.AuthService;
import com.fabulous.edu_minigame.service.PasswordResetMailer;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;
    private final StagingSignup stagingSignup;
    private final GoogleIdentityVerifier google;
    private final PasswordResetMailer resetMailer;

    @GetMapping("/signup-policy")
    public ResponseEntity<ApiResponse<SignupPolicy>> signupPolicy() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success("Cấu hình đăng ký",
                        new SignupPolicy(stagingSignup.isInviteRequired(), google.clientId(), resetMailer.isConfigured())));
    }

    public record SignupPolicy(boolean inviteRequired, String googleClientId, boolean passwordResetEnabled) {}

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody AuthRequest request) {
        AuthResponse data = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success("Dang nhap thanh cong", data));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse data = authService.register(request);
        return ResponseEntity.ok(ApiResponse.success("Dang ky thanh cong", data));
    }
}
