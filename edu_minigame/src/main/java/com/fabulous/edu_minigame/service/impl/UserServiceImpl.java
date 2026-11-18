package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.Request.profile.ChangePasswordRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdatePreferencesRequest;
import com.fabulous.edu_minigame.dto.Request.profile.UpdateProfileRequest;
import com.fabulous.edu_minigame.dto.Response.profile.UserPreferencesResponse;
import com.fabulous.edu_minigame.dto.Response.profile.UserProfileResponse;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.entity.UserPreferences;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.repository.UserPreferencesRepository;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserServiceImpl implements UserService {
    
    private final UserRepository userRepository;
    private final UserPreferencesRepository preferencesRepository;
    private final PasswordEncoder passwordEncoder;
    
    @Override
    public UserProfileResponse getUserProfile(UUID userId) {
        log.info("Lay thong tin profile - userId: {}", userId);
        User user = findUserById(userId);
        
        return UserProfileResponse.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .googleLinked(user.getGoogleSubject() != null)
                .hasLocalPassword(user.isHasLocalPassword())
                .build();
    }
    
    @Override
    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        log.info("Cap nhat profile - userId: {}, username: {}, email: ", 
                userId, request.getUsername(), request.getEmail());
        
        User user = userRepository.lockById(userId).orElseThrow(() -> new ResourceNotFoundException("Tài khoản không tồn tại."));
        
        // Check if username is taken by another user
        if (!user.getUsername().equals(request.getUsername()) && 
            userRepository.existsByUsername(request.getUsername())) {
            log.warn("Cap nhat profile that bai - username da ton tai: {}", request.getUsername());
            throw new IllegalArgumentException("Ten dang nhap da ton tai!");
        }
        
        // Check if email is taken by another user
        if (!user.getEmail().equalsIgnoreCase(request.getEmail()) &&
            userRepository.existsByEmailIgnoreCase(request.getEmail())) {
            log.warn("Cap nhat profile that bai - email da ton tai: {}", request.getEmail());
            throw new IllegalArgumentException("Email da duoc su dung!");
        }
        
        user.setUsername(request.getUsername());
        if (!user.getEmail().equalsIgnoreCase(request.getEmail())) {
            user.setEmail(request.getEmail().toLowerCase(Locale.ROOT));
        }
        User updatedUser = userRepository.save(user);
        
        log.info("Cap nhat profile thanh cong - userId: {}", userId);
        
        return UserProfileResponse.builder()
                .userId(updatedUser.getId())
                .username(updatedUser.getUsername())
                .email(updatedUser.getEmail())
                .role(updatedUser.getRole().name())
                .googleLinked(updatedUser.getGoogleSubject() != null)
                .hasLocalPassword(updatedUser.isHasLocalPassword())
                .build();
    }
    
    @Override
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        log.info("Doi mat khau - userId: {}", userId);
        
        User user = userRepository.lockById(userId).orElseThrow(() -> new ResourceNotFoundException("Tài khoản không tồn tại."));
        
        // Validate current password
        if (!user.isHasLocalPassword() || !passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            log.warn("Doi mat khau that bai - mat khau hien tai sai - userId: {}", userId);
            throw new IllegalArgumentException("Mat khau hien tai khong dung!");
        }
        
        // Hash and save new password
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        
        log.info("Doi mat khau thanh cong - userId: {}", userId);
    }
    
    @Override
    public UserPreferencesResponse getUserPreferences(UUID userId) {
        log.info("Lay preferences - userId: {}", userId);
        
        User user = findUserById(userId);
        UserPreferences preferences = preferencesRepository.findByUser(user)
                .orElseGet(() -> createDefaultPreferences(user));
        
        return UserPreferencesResponse.builder()
                .defaultDifficulty(preferences.getDefaultDifficulty())
                .defaultNumQuestions(preferences.getDefaultNumQuestions())
                .defaultLanguage(preferences.getDefaultLanguage())
                .build();
    }
    
    @Override
    @Transactional
    public UserPreferencesResponse updateUserPreferences(UUID userId, UpdatePreferencesRequest request) {
        log.info("Cap nhat preferences - userId: {}, difficulty: {}, numQuestions: {}, language: {}",
                userId, request.getDefaultDifficulty(), request.getDefaultNumQuestions(), request.getDefaultLanguage());
        
        User user = findUserById(userId);
        UserPreferences preferences = preferencesRepository.findByUser(user)
                .orElseGet(() -> createDefaultPreferences(user));
        
        preferences.setDefaultDifficulty(request.getDefaultDifficulty());
        preferences.setDefaultNumQuestions(request.getDefaultNumQuestions());
        preferences.setDefaultLanguage(request.getDefaultLanguage());
        
        UserPreferences saved = preferencesRepository.save(preferences);
        
        log.info("Cap nhat preferences thanh cong - userId: {}", userId);
        
        return UserPreferencesResponse.builder()
                .defaultDifficulty(saved.getDefaultDifficulty())
                .defaultNumQuestions(saved.getDefaultNumQuestions())
                .defaultLanguage(saved.getDefaultLanguage())
                .build();
    }
    
    private User findUserById(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay user voi id: " + userId));
    }
    
    private UserPreferences createDefaultPreferences(User user) {
        log.info("Tao preferences mac dinh cho user - userId: {}", user.getId());
        UserPreferences preferences = new UserPreferences();
        preferences.setUser(user);
        preferences.setDefaultDifficulty("medium");
        preferences.setDefaultNumQuestions(10);
        preferences.setDefaultLanguage("vi");
        return preferencesRepository.save(preferences);
    }
}
