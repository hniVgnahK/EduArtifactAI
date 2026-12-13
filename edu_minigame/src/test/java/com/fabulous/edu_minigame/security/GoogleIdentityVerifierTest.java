package com.fabulous.edu_minigame.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class GoogleIdentityVerifierTest {
    private static final String CLIENT = "eduartifact-test.apps.googleusercontent.com";
    private static final String ISSUER = "https://accounts.google.com";
    private static final String NONCE = "a".repeat(43);
    private static KeyPair authority;
    private static GoogleIdentityVerifier verifier;

    @BeforeAll
    static void setup() throws Exception {
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        authority = generator.generateKeyPair();
        verifier = new GoogleIdentityVerifier(CLIENT, Clock.systemUTC());
        ReflectionTestUtils.setField(verifier, "decoder",
                NimbusJwtDecoder.withPublicKey((RSAPublicKey) authority.getPublic()).build());
    }

    @Test
    void verifiesSignedIdentityAndNormalizesEmail() {
        var identity = verifier.verify(credential(authority, ISSUER, CLIENT, true, NONCE, 120));
        assertEquals("google-account", identity.subject());
        assertEquals("example@example.net", identity.email());
        assertEquals(NONCE, identity.nonce());
    }

    @Test
    void rejectsInvalidSignatureOrClaims() throws Exception {
        KeyPair other = KeyPairGenerator.getInstance("RSA").generateKeyPair();
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(other, ISSUER, CLIENT, true, NONCE, 120)));
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(authority, "https://invalid.example", CLIENT, true, NONCE, 120)));
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(authority, ISSUER, "different-client", true, NONCE, 120)));
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(authority, ISSUER, CLIENT, false, NONCE, 120)));
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(authority, ISSUER, CLIENT, true, "invalid", 120)));
        assertThrows(IllegalArgumentException.class, () -> verifier.verify(credential(authority, ISSUER, CLIENT, true, NONCE, -1)));
    }

    private String credential(KeyPair key, String issuer, String audience, boolean verified, String nonce, int lifetime) {
        return Jwts.builder().setIssuer(issuer).setAudience(audience).setSubject("google-account")
                .setIssuedAt(Date.from(Instant.now().minusSeconds(120)))
                .setExpiration(Date.from(Instant.now().plusSeconds(lifetime)))
                .claim("email", "Example@example.net").claim("email_verified", verified).claim("nonce", nonce)
                .signWith(key.getPrivate(), SignatureAlgorithm.RS256).compact();
    }
}
