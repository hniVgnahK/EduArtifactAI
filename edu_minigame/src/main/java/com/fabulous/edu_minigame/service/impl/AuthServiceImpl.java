package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.Request.AuthRequest;
import com.fabulous.edu_minigame.dto.Request.RegisterRequest;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.security.CustomUserDetails;
import com.fabulous.edu_minigame.security.JwtUtil;
import com.fabulous.edu_minigame.security.StagingSignup;
import com.fabulous.edu_minigame.service.AuthService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Authentication service implementation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {
    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StagingSignup stagingSignup;

    @Override
    public AuthResponse register(RegisterRequest request) {
        stagingSignup.verify(request.getInviteCode());
        if (userRepository.existsByEmail(request.getEmail())) {
            log.warn("Dang ky that bai - email da ton tai: {}", request.getEmail());
            throw new IllegalArgumentException("Email da duoc su dung!");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            log.warn("Dang ky that bai - ten dang nhap da ton tai: {}", request.getUsername());
            throw new IllegalArgumentException("Ten dang nhap da ton tai!");
        }

        User user = new User();
        user.setEmail(request.getEmail());
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.EDUCATOR);

        User savedUser = userRepository.save(user);
        log.info("Dang ky thanh cong - email: {}", request.getEmail());

        UserDetails userDetails = new CustomUserDetails(savedUser);
        String token = jwtUtil.generateToken(userDetails);

        return AuthResponse.builder()
                .token(token)
                .userId(savedUser.getId().toString())
                .email(savedUser.getEmail())
                .username(savedUser.getUsername())
                .role(savedUser.getRole().name())
                .message("Dang ky thanh cong!")
                .build();
    }

    @Override
    public AuthResponse login(AuthRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );

        log.info("Dang nhap thanh cong - email: {}", request.getEmail());

        final UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());
        final String token = jwtUtil.generateToken(userDetails);

        // Get user from database to return full info
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        return AuthResponse.builder()
                .token(token)
                .userId(user.getId().toString())
                .email(user.getEmail())
                .username(user.getUsername())
                .role(user.getRole().name())
                .message("Dang nhap thanh cong!")
                .build();
    }
}
