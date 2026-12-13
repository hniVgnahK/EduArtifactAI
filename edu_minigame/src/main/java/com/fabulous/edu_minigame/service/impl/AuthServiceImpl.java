package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.Request.AuthRequest;
import com.fabulous.edu_minigame.dto.Request.RegisterRequest;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.security.CustomUserDetails;
import com.fabulous.edu_minigame.security.AccountSession;
import com.fabulous.edu_minigame.security.StagingSignup;
import com.fabulous.edu_minigame.service.AuthService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import java.util.Locale;

/**
 * Authentication service implementation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {
    private final AuthenticationManager authenticationManager;
    private final AccountSession sessions;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StagingSignup stagingSignup;

    @Override
    public AuthResponse register(RegisterRequest request) {
        stagingSignup.verify(request.getInviteCode());
        String email = request.getEmail().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            log.warn("Dang ky that bai - email da ton tai: {}", request.getEmail());
            throw new IllegalArgumentException("Email da duoc su dung!");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            log.warn("Dang ky that bai - ten dang nhap da ton tai: {}", request.getUsername());
            throw new IllegalArgumentException("Ten dang nhap da ton tai!");
        }

        User user = new User();
        user.setEmail(email);
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.EDUCATOR);

        User savedUser = userRepository.save(user);
        log.info("Dang ky thanh cong - email: {}", request.getEmail());

        return sessions.issue(new CustomUserDetails(savedUser));
    }

    @Override
    public AuthResponse login(AuthRequest request) {
        var authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );

        log.info("Dang nhap thanh cong - email: {}", request.getEmail());

        return sessions.issue((CustomUserDetails) authentication.getPrincipal());
    }
}
