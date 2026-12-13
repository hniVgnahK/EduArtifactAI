package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.repository.AccountTokenStore;
import com.fabulous.edu_minigame.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordResetService {
    private static final String RESET = "password_reset";
    private final PasswordResetMailer mailer;
    private final UserRepository users;
    private final AccountTokenStore tokens;
    private final PasswordEncoder passwords;
    private final ThreadPoolExecutor mailQueue = new ThreadPoolExecutor(2, 2, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(64));

    public void request(String input, String address) {
        if (!mailer.isConfigured()) throw new IllegalArgumentException("Khôi phục mật khẩu chưa được cấu hình.");
        String email = input.trim().toLowerCase(Locale.ROOT);
        if (!tokens.allow("reset-ip", address, Duration.ofHours(1), 100)
                || !tokens.allow("reset-email", email, Duration.ofHours(1), 3)) return;
        try {
            mailQueue.execute(() -> deliver(email));
        } catch (RejectedExecutionException ex) {
            log.warn("Password reset mail queue is full");
        }
    }

    private void deliver(String email) {
        try {
            users.findByEmailIgnoreCase(email).filter(User::isEnabled).filter(User::isHasLocalPassword).ifPresent(user -> {
                String token = tokens.issue(RESET, user.getId(), user.getEmail(), Duration.ofMinutes(30));
                try {
                    mailer.send(user.getEmail(), token);
                } catch (RuntimeException ex) {
                    tokens.consume(RESET, token, user.getId());
                    log.warn("Password reset mail failed: {}", ex.getClass().getSimpleName());
                }
            });
        } catch (RuntimeException ex) {
            log.warn("Password reset request failed: {}", ex.getClass().getSimpleName());
        }
    }

    public void enforceConfirmationRate(String address) {
        if (!tokens.allow("reset-confirm", address, Duration.ofMinutes(15), 100)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã thử quá nhiều lần. Hãy thử lại sau.");
        }
    }

    @Transactional
    public void confirm(String token, String newPassword) {
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu quá dài. Hãy chọn mật khẩu ngắn hơn.");
        }
        var recipient = tokens.recipient(RESET, token).orElseThrow(this::invalidLink);
        User user = users.lockById(recipient.userId()).orElseThrow(this::invalidLink);
        if (!user.isEnabled() || !user.isHasLocalPassword() || !user.getEmail().equals(recipient.email())
                || !tokens.consume(RESET, token, user.getId())) throw invalidLink();
        user.setPassword(passwords.encode(newPassword));
        user.setSessionVersion(user.getSessionVersion() + 1);
        tokens.revoke(RESET, user.getId());
    }

    @PreDestroy
    void shutdown() { mailQueue.shutdownNow(); }

    private IllegalArgumentException invalidLink() {
        return new IllegalArgumentException("Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được dùng.");
    }
}
