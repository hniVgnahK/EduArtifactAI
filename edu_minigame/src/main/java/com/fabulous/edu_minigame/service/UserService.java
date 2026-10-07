package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.profile.ChangePasswordRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdatePreferencesRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdateProfileRequest;
import com.fabulous.edu_minigame.dto.Response.profile.UserPreferencesResponse;
import com.fabulous.edu_minigame.dto.Response.profile.UserProfileResponse;
import com.fabulous.edu_minigame.entity.User;

import java.util.UUID;

/**
 * Service interface for User profile management operations
 */
public interface UserService {
    
    /**
     * Lấy thông tin profile của user
     */
    UserProfileResponse getUserProfile(UUID userId);
    
    /**
     * Cập nhật thông tin profile (username, email)
     */
    UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request);
    
    /**
     * Đổi mật khẩu (yêu cầu xác thực mật khẩu hiện tại)
     */
    void changePassword(UUID userId, ChangePasswordRequest request);
    
    /**
     * Lấy preferences (cài đặt AI mặc định)
     */
    UserPreferencesResponse getUserPreferences(UUID userId);
    
    /**
     * Cập nhật preferences
     */
    UserPreferencesResponse updateUserPreferences(UUID userId, UpdatePreferencesRequest request);
}
