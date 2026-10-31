package com.fabulous.edu_minigame.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtUtil jwtUtil;
    private final CustomUserDetailsService userDetailsService;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        // Lấy Header có tên là "Authorization" từ request gửi lên
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String username;

        // Nếu request không có header Authorization hoặc token không bắt đầu bằng chữ "Bearer " thì bỏ qua
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        // Cắt bỏ 7 ký tự đầu ("Bearer ") để lấy ra chuỗi Token nguyên bản
        jwt = authHeader.substring(7);
        // Dùng lớp JwtUtil (đã tạo ở Phần 1) để giải mã lấy tên đăng nhập
        try {
            username = jwtUtil.extractUsername(jwt);
        } catch (io.jsonwebtoken.JwtException | IllegalArgumentException ex) {
            response.setStatus(401);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"success\":false,\"message\":\"Phiên đăng nhập không hợp lệ hoặc đã hết hạn\",\"data\":null,\"timestamp\":\"" + java.time.Instant.now() + "\"}");
            return;
        }

        // Nếu giải mã thành công và SecurityContextHolder chưa ghi nhận đăng nhập
        if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {

            // Tìm thông tin user từ database
            UserDetails userDetails;
            try {
                userDetails = this.userDetailsService.loadUserByUsername(username);
            } catch (org.springframework.security.core.userdetails.UsernameNotFoundException ex) {
                response.setStatus(401);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"success\":false,\"message\":\"Tài khoản không còn hợp lệ\",\"data\":null,\"timestamp\":\""+java.time.Instant.now()+"\"}");
                return;
            }

            // Kiểm tra xem Token còn hạn và có khớp với user này không
            if (userDetails.isEnabled() && userDetails.isAccountNonLocked() && jwtUtil.isTokenValid(jwt, userDetails)) {

                // Cấp giấy phép thông hành (AuthenticationToken)
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        userDetails,
                        null,
                        userDetails.getAuthorities()
                );

                authToken.setDetails(
                        new WebAuthenticationDetailsSource().buildDetails(request)
                );

                // Đưa giấy phép này vào bộ nhớ của Spring Security
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }

        // Cho phép request tiếp tục đi vào các Controller (API)
        filterChain.doFilter(request, response);
    }
}
