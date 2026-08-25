package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.AuthRequest;
import com.fabulous.edu_minigame.dto.Request.RegisterRequest;
import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.security.CustomUserDetails;
import com.fabulous.edu_minigame.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    /**
     * Dang ky tai khoan moi. Tao User voi role EDUCATOR va tra ve JWT token.
     */
    public AuthResponse register(RegisterRequest request) {
        // 1. Kiem tra trung lap
        if (userRepository.existsByEmail(request.getEmail())) {
            log.warn("Dang ky that bai - email da ton tai: {}", request.getEmail());
            throw new IllegalArgumentException("Email da duoc su dung!");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            log.warn("Dang ky that bai - ten dang nhap da ton tai: {}", request.getUsername());
            throw new IllegalArgumentException("Ten dang nhap da ton tai!");
        }

        // 2. Tao doi tuong User moi
        User user = new User();
        user.setEmail(request.getEmail());
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.EDUCATOR);

        userRepository.save(user);
        log.info("Dang ky thanh cong - email: {}", request.getEmail());

        // 3. Sinh JWT token
        UserDetails userDetails = new CustomUserDetails(user);
        String token = jwtUtil.generateToken(userDetails);

        return new AuthResponse(token, "Dang ky thanh cong!");
    }

    /**
     * Xac thuc nguoi dung va tra ve JWT token.
     */
    public AuthResponse login(AuthRequest request) {
        // Xac thuc qua Spring Security
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );

        log.info("Dang nhap thanh cong - email: {}", request.getEmail());

        final UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());
        final String token = jwtUtil.generateToken(userDetails);

        return new AuthResponse(token, "Dang nhap thanh cong!");
    }
}
