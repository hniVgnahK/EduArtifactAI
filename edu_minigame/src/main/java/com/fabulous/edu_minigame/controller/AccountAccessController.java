package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.security.CustomUserDetails;
import com.fabulous.edu_minigame.service.GoogleAccountService;
import com.fabulous.edu_minigame.service.PasswordResetService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AccountAccessController {
    private final GoogleAccountService google;
    private final PasswordResetService reset;

    @PostMapping("/api/auth/google/challenge")
    public ResponseEntity<ApiResponse<Challenge>> signInChallenge(HttpServletRequest request) {
        String nonce = google.challenge(null, request.getHeader("Origin"), request.getRemoteAddr());
        return challengeResponse(nonce);
    }

    @PostMapping("/api/auth/google")
    public ResponseEntity<ApiResponse<AuthResponse>> googleSignIn(@Valid @RequestBody GoogleCredential body,
                                                                  HttpServletRequest request) {
        var session = google.signIn(body.credential(), request.getHeader("Origin"), request.getRemoteAddr());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Đăng nhập thành công", session));
    }

    @PostMapping("/api/users/google/challenge")
    public ResponseEntity<ApiResponse<Challenge>> linkChallenge(@AuthenticationPrincipal CustomUserDetails account,
                                                                 HttpServletRequest request) {
        String nonce = google.challenge(account.getUserId(), request.getHeader("Origin"), request.getRemoteAddr());
        return challengeResponse(nonce);
    }

    @PostMapping("/api/users/google/link")
    public ApiResponse<Void> linkGoogle(@AuthenticationPrincipal CustomUserDetails account,
                                       @Valid @RequestBody LinkGoogle body, HttpServletRequest request) {
        google.link(account.getUserId(), body.credential(), body.password(), request.getHeader("Origin"), request.getRemoteAddr());
        return ApiResponse.success("Đã liên kết Google.", null);
    }

    @PostMapping("/api/auth/password-reset/request")
    public ResponseEntity<ApiResponse<Void>> requestReset(@Valid @RequestBody ResetEmail body, HttpServletRequest request) {
        reset.request(body.email(), request.getRemoteAddr());
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success("Nếu email có tài khoản dùng mật khẩu, bạn sẽ nhận được liên kết đặt lại.", null));
    }

    @PostMapping("/api/auth/password-reset/confirm")
    public ApiResponse<Void> confirmReset(@Valid @RequestBody ResetPassword body, HttpServletRequest request) {
        reset.enforceConfirmationRate(request.getRemoteAddr());
        reset.confirm(body.token(), body.password());
        return ApiResponse.success("Đã đặt lại mật khẩu. Hãy đăng nhập lại.", null);
    }

    private ResponseEntity<ApiResponse<Challenge>> challengeResponse(String nonce) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success("Phiên xác thực Google", new Challenge(nonce)));
    }

    public record Challenge(String nonce) {}
    public record GoogleCredential(@NotBlank @Size(max = 8192) String credential) {}
    public record LinkGoogle(@NotBlank @Size(max = 8192) String credential, @NotBlank @Size(max = 72) String password) {}
    public record ResetEmail(@NotBlank @Email @Size(max = 254) String email) {}
    public record ResetPassword(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
                                @NotBlank @Size(min = 6, max = 72) String password) {}
}
