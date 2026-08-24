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
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // LUỒNG ĐĂNG KÝ
    public AuthResponse register(RegisterRequest request) {
        // 1. Kiểm tra trùng lặp
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Email đã được sử dụng!");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new IllegalArgumentException("Tên đăng nhập đã tồn tại!");
        }

        // 2. Tạo đối tượng User mới
        User user = new User();
        user.setEmail(request.getEmail());
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword())); // Mã hóa mật khẩu
        user.setRole(Role.EDUCATOR); // Mặc định là Giảng viên

        // 3. Lưu vào database
        userRepository.save(user);

        // 4. Sinh Token trực tiếp sau khi đăng ký thành công
        UserDetails userDetails = new CustomUserDetails(user);
        String token = jwtUtil.generateToken(userDetails);

        return new AuthResponse(token, "Đăng ký thành công!");
    }

    public AuthResponse login(AuthRequest request) {
        // Sử dụng email thay cho username để xác thực
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );

        // Nếu xác thực thành công, tiếp tục sinh Token
        final UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());
        final String token = jwtUtil.generateToken(userDetails);

        return new AuthResponse(token, "Đăng nhập thành công!");
    }
}
