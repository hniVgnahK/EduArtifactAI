package com.fabulous.edu_minigame.security;

import com.fabulous.edu_minigame.exception.ForbiddenException;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Protects staging registration by default. Other profiles allow open signup by default. */
@Component
public class StagingSignup {
    private final byte[] requiredCode;

    public StagingSignup(Environment environment) {
        boolean inviteRequired = environment.getProperty("SIGNUP_INVITE_REQUIRED", Boolean.class,
                environment.matchesProfiles("staging"));
        if (!inviteRequired) {
            requiredCode = null;
            return;
        }

        String code = environment.getRequiredProperty("STAGING_SIGNUP_CODE");
        if (code.isBlank()) {
            throw new IllegalStateException("STAGING_SIGNUP_CODE must be configured when a signup invite is required");
        }
        requiredCode = code.getBytes(StandardCharsets.UTF_8);
    }

    public boolean isInviteRequired() { return requiredCode != null; }

    /** Enforces the invite before looking up or creating a user. */
    public void verify(String inviteCode) {
        if (requiredCode != null && (inviteCode == null
                || !MessageDigest.isEqual(requiredCode, inviteCode.getBytes(StandardCharsets.UTF_8)))) {
            throw new ForbiddenException("Mã mời đăng ký không hợp lệ");
        }
    }
}
