package com.fabulous.edu_minigame.security;

import java.time.Clock;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

@Component
public class GoogleIdentityVerifier {
    public record Identity(String subject, String email, String name, String nonce) {}

    private static final Set<String> ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");
    private final String clientId;
    private final Clock clock;
    private final NimbusJwtDecoder decoder;

    public GoogleIdentityVerifier(@Value("${app.google-client-id}") String clientId, Clock clock) {
        this.clientId = clientId.trim();
        this.clock = clock;
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(4000);
        requestFactory.setReadTimeout(6000);
        this.decoder = NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs")
                .restOperations(new RestTemplate(requestFactory)).build();
    }

    public String clientId() { return clientId.isEmpty() ? null : clientId; }

    public Identity verify(String credential) {
        try {
            var token = decoder.decode(credential);
            String issuer = token.getClaimAsString("iss");
            String authorizedParty = token.getClaimAsString("azp");
            String subject = token.getSubject();
            String email = token.getClaimAsString("email");
            String nonce = token.getClaimAsString("nonce");
            if (issuer == null || !ISSUERS.contains(issuer) || token.getAudience() == null || !token.getAudience().contains(clientId)
                    || (authorizedParty == null ? token.getAudience().size() != 1 : !clientId.equals(authorizedParty))
                    || token.getExpiresAt() == null || !token.getExpiresAt().isAfter(clock.instant())
                    || subject == null || subject.isBlank() || subject.length() > 255
                    || email == null || email.length() > 254 || !email.contains("@")
                    || !Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified"))
                    || nonce == null || !nonce.matches("[A-Za-z0-9_-]{43}")) {
                throw invalid();
            }
            return new Identity(subject, email.toLowerCase(Locale.ROOT), token.getClaimAsString("name"), nonce);
        } catch (JwtException ex) {
            throw invalid();
        }
    }

    private IllegalArgumentException invalid() {
        return new IllegalArgumentException("Không thể xác minh tài khoản Google. Hãy thử lại.");
    }
}
