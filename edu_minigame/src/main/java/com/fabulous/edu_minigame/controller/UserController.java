package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Request.profile.ChangePasswordRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdatePreferencesRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdateProfileRequest;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.profile.UserPreferencesResponse;
import com.fabulous.edu_minigame.dto.Response.profile.UserProfileResponse;
import com.fabulous.edu_minigame.security.CustomUserDetails;
import com.fabulous.edu_minigame.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * REST Controller for User profile management
 */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Slf4j
public class UserController {
    
    private final UserService userService;
    
    /**
     * GET /api/users/profile - Lấy thông tin profile của user hiện tại
     */
    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getUserProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        log.info("API: GET /api/users/profile - userId: {}", userDetails.getUserId());
        
        UserProfileResponse profile = userService.getUserProfile(userDetails.getUserId());
        
        return ResponseEntity.ok(new ApiResponse<>(
                HttpStatus.OK.value(),
                "Lay thong tin profile thanh cong",
                profile,
                java.time.LocalDateTime.now()
        ));
    }
    
    /**
     * PUT /api/users/profile - Cập nhật thông tin profile (username, email)
     */
    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdateProfileRequest request) {
        log.info("API: PUT /api/users/profile - userId: {}", userDetails.getUserId());
        
        UserProfileResponse updated = userService.updateProfile(userDetails.getUserId(), request);
        
        return ResponseEntity.ok(new ApiResponse<>(
                HttpStatus.OK.value(),
                "Cap nhat profile thanh cong",
                updated,
                java.time.LocalDateTime.now()
        ));
    }
    
    /**
     * POST /api/users/change-password - Đổi mật khẩu (yêu cầu currentPassword)
     */
    @PostMapping("/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody ChangePasswordRequest request) {
        log.info("API: POST /api/users/change-password - userId: {}", userDetails.getUserId());
        
        userService.changePassword(userDetails.getUserId(), request);
        
        return ResponseEntity.ok(new ApiResponse<Void>(
                HttpStatus.OK.value(),
                "Doi mat khau thanh cong",
                null,
                java.time.LocalDateTime.now()
        ));
    }
    
    /**
     * GET /api/users/preferences - Lấy cài đặt AI mặc định
     */
    @GetMapping("/preferences")
    public ResponseEntity<ApiResponse<UserPreferencesResponse>> getUserPreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        log.info("API: GET /api/users/preferences - userId: {}", userDetails.getUserId());
        
        UserPreferencesResponse preferences = userService.getUserPreferences(userDetails.getUserId());
        
        return ResponseEntity.ok(new ApiResponse<>(
                HttpStatus.OK.value(),
                "Lay preferences thanh cong",
                preferences,
                java.time.LocalDateTime.now()
        ));
    }
    
    /**
     * PUT /api/users/preferences - Cập nhật cài đặt AI mặc định
     */
    @PutMapping("/preferences")
    public ResponseEntity<ApiResponse<UserPreferencesResponse>> updateUserPreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdatePreferencesRequest request) {
        log.info("API: PUT /api/users/preferences - userId: {}", userDetails.getUserId());
        
        UserPreferencesResponse updated = userService.updateUserPreferences(userDetails.getUserId(), request);
        
        return ResponseEntity.ok(new ApiResponse<>(
                HttpStatus.OK.value(),
                "Cap nhat preferences thanh cong",
                updated,
                java.time.LocalDateTime.now()
        ));
    }
}
