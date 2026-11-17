package com.fabulous.edu_minigame.security;

import com.fabulous.edu_minigame.exception.ForbiddenException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StagingSignupTest {
    @Test
    void stagingRequiresTheConfiguredInvite() {
        MockEnvironment environment = new MockEnvironment().withProperty("STAGING_SIGNUP_CODE", "demo-invite");
        environment.setActiveProfiles("staging");
        StagingSignup signup = new StagingSignup(environment);

        assertTrue(signup.isInviteRequired());
        assertThrows(ForbiddenException.class, () -> signup.verify(null));
        assertThrows(ForbiddenException.class, () -> signup.verify("wrong"));
        assertDoesNotThrow(() -> signup.verify("demo-invite"));
    }

    @Test
    void stagingCannotStartWithoutAnInvite() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("staging");

        assertThrows(IllegalStateException.class, () -> new StagingSignup(environment));
    }

    @Test
    void localRegistrationDoesNotRequireAnInvite() {
        StagingSignup signup = new StagingSignup(new MockEnvironment());

        assertFalse(signup.isInviteRequired());
        assertDoesNotThrow(() -> signup.verify(null));
    }

    @Test
    void stagingCanExplicitlyEnableOpenRegistration() {
        MockEnvironment environment = new MockEnvironment().withProperty("SIGNUP_INVITE_REQUIRED", "false");
        environment.setActiveProfiles("staging");
        StagingSignup signup = new StagingSignup(environment);

        assertFalse(signup.isInviteRequired());
        assertDoesNotThrow(() -> signup.verify(null));
    }
}
