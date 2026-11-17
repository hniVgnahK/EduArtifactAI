package com.fabulous.edu_minigame.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtAuthFilter;
    private final CustomUserDetailsService userDetailsService;

    @org.springframework.beans.factory.annotation.Value("${app.allowed-origins}")
    private String allowedOrigins;

    // Cấu hình mã hóa mật khẩu (BCrypt)
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // Trình quản lý xác thực kết nối với UserDetailsService
    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    // Bean hỗ trợ gọi API Đăng nhập
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    // Cau hinh CORS cho phep Frontend React (Vite, port 5173) goi Cross-Origin API
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOrigins(Arrays.asList(allowedOrigins.split(",")));

        // Allow all HTTP methods
        config.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS"));

        // Allow all headers (including Authorization for JWT)
        config.setAllowedHeaders(Arrays.asList("*"));

        // ✅ SỬA: Đổi từ false -> true để Spring gửi CORS headers
        config.setAllowCredentials(true);

        // ✅ THÊM: Expose headers để browser có thể đọc (quan trọng cho ngrok)
        config.setExposedHeaders(Arrays.asList(
                "Authorization",
                "Content-Type",
                "X-Requested-With"
        ));

        // ✅ THÊM: Cache preflight request 1 giờ (giảm số lượng OPTIONS request)
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    // Thiết lập luật bảo mật (Khóa và Mở các luồng API)
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource())) // Kich hoat CORS voi config tu bean tren
                .csrf(AbstractHttpConfigurer::disable) // Tắt CSRF vì chúng ta dùng Token
                .authorizeHttpRequests(auth -> auth
                        // Mở cửa cho Swagger và API Đăng nhập/Đăng ký
                        // Guest access: Hoc sinh co the tham gia phong ma khong can dang nhap
                        .requestMatchers(
                                "/api/auth/**",
                                "/api/rooms/{code}/join",
                                "/api/rooms/{code}",
                                "/api/rooms/{code}/leaderboard",
                                "/api/rooms/{code}/questions",
                                "/api/rooms/participants/*/state",
                                "/api/rooms/participants/*/answers",
                                "/api/rooms/participants/*/draft",
                                "/ws/**", // ✅ Allow WebSocket handshake
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/actuator/health",
                                "/error"
                        ).permitAll()
                        // Tất cả các request khác phải có Token hợp lệ
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated()
                )
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) -> writeError(response, 401, "Vui lòng đăng nhập"))
                        .accessDeniedHandler((request, response, ex) -> writeError(response, 403, "Bạn không có quyền truy cập")))
                .sessionManagement(sess -> sess.sessionCreationPolicy(SessionCreationPolicy.STATELESS)) // Phi trạng thái
                .authenticationProvider(authenticationProvider())
                // Thêm bộ lọc JWT của chúng ta vào trước bộ lọc mặc định của Spring
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
    private static void writeError(jakarta.servlet.http.HttpServletResponse response, int status, String message) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"success\":false,\"message\":\"" + message + "\",\"data\":null,\"timestamp\":\"" + java.time.Instant.now() + "\"}");
    }

}
