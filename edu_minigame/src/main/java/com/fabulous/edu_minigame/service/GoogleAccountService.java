package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Response.AuthResponse;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.exception.ForbiddenException;
import com.fabulous.edu_minigame.repository.AccountTokenStore;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.security.*;
import java.time.Duration;
import java.util.Arrays;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class GoogleAccountService {
    private static final String SIGN_IN = "google_signin";
    private static final String LINK = "google_link";

    private final GoogleIdentityVerifier google;
    private final AccountTokenStore tokens;
    private final UserRepository users;
    private final AccountSession sessions;
    private final PasswordEncoder passwords;
    private final StagingSignup signup;
    private final TransactionTemplate transactions;

    @Value("${app.allowed-origins}")
    private String allowedOrigins;

    public String challenge(UUID userId, String origin, String address) {
        checkOrigin(origin);
        if (!tokens.allow("google-" + (userId == null ? "guest" : userId), address, Duration.ofMinutes(10), 150)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã thử quá nhiều lần. Hãy thử lại sau.");
        }
        return tokens.issue(userId == null ? SIGN_IN : LINK, userId, origin, Duration.ofMinutes(10));
    }

    public AuthResponse signIn(String credential, String origin, String address) {
        var verified = verifyAndConsume(null, credential, origin, address);
        var existing = users.findByGoogleSubject(verified.subject());
        if (existing.isPresent()) {
            if (!existing.get().isEnabled()) throw new ForbiddenException("Không thể đăng nhập tài khoản này.");
            return sessions.issue(new CustomUserDetails(existing.get()));
        }
        if (users.existsByEmailIgnoreCase(verified.email())) {
            throw new ForbiddenException("Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu và liên kết Google trong Hồ sơ.");
        }
        signup.verify(null);
        User user = new User();
        user.setUsername("Người tạo " + UUID.randomUUID().toString().substring(0, 12));
        user.setEmail(verified.email());
        user.setPassword(passwords.encode(AccountTokens.random()));
        user.setHasLocalPassword(false);
        user.setGoogleSubject(verified.subject());
        user.setRole(Role.EDUCATOR);
        try {
            return sessions.issue(new CustomUserDetails(users.saveAndFlush(user)));
        } catch (DataIntegrityViolationException ex) {
            throw new ForbiddenException("Không thể tạo tài khoản Google. Hãy thử đăng nhập lại.");
        }
    }

    public void link(UUID userId, String credential, String password, String origin, String address) {
        var verified = verifyAndConsume(userId, credential, origin, address);
        try {
            transactions.executeWithoutResult(transaction -> {
                User user = users.lockById(userId).orElseThrow(() -> new ForbiddenException("Không thể liên kết tài khoản."));
                if (!user.isEnabled() || !user.isHasLocalPassword() || !passwords.matches(password, user.getPassword())) {
                    throw new ForbiddenException("Mật khẩu hiện tại không chính xác.");
                }
                if (!user.getEmail().equalsIgnoreCase(verified.email())) {
                    throw new IllegalArgumentException("Hãy chọn tài khoản Google có cùng email với tài khoản EduArtifact.");
                }
                if (user.getGoogleSubject() != null && !user.getGoogleSubject().equals(verified.subject())
                        || users.findByGoogleSubject(verified.subject()).filter(account -> !account.getId().equals(userId)).isPresent()) {
                    throw new ForbiddenException("Tài khoản Google đã được liên kết.");
                }
                user.setGoogleSubject(verified.subject());
                users.saveAndFlush(user);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new ForbiddenException("Tài khoản Google đã được liên kết.");
        }
    }

    private GoogleIdentityVerifier.Identity verifyAndConsume(UUID userId, String credential, String origin, String address) {
        checkOrigin(origin);
        if (!tokens.allow("google-verify", address, Duration.ofMinutes(10), 300)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã thử quá nhiều lần. Hãy thử lại sau.");
        }
        var verified = google.verify(credential);
        String kind = userId == null ? SIGN_IN : LINK;
        boolean matches = tokens.recipient(kind, verified.nonce()).filter(recipient -> origin.equals(recipient.email())).isPresent();
        if (!matches || !tokens.consume(kind, verified.nonce(), userId)) {
            throw new IllegalArgumentException("Phiên xác thực Google đã hết hạn. Hãy thử lại.");
        }
        return verified;
    }

    private void checkOrigin(String origin) {
        if (google.clientId() == null) throw new IllegalArgumentException("Đăng nhập Google chưa được cấu hình.");
        if (origin == null || Arrays.stream(allowedOrigins.split(",")).map(String::trim).noneMatch(origin::equals)) {
            throw new ForbiddenException("Nguồn yêu cầu xác thực không hợp lệ.");
        }
    }
}
