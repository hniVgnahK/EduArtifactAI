package com.fabulous.edu_minigame.service;

import java.net.URI;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class PasswordResetMailer {
    private final String apiKey;
    private final String from;
    private final String publicUrl;
    private final RestClient client;

    public PasswordResetMailer(@Value("${app.resend-api-key}") String apiKey, @Value("${app.resend-from}") String from,
                               @Value("${app.auth-public-url}") String publicUrl) {
        this.apiKey = apiKey;
        this.from = from;
        this.publicUrl = publicUrl.replaceFirst("/$", "");
        if (!publicUrl.isBlank()) validateOrigin(this.publicUrl);
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(8000);
        this.client = RestClient.builder().baseUrl("https://api.resend.com").requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return !apiKey.isBlank() && !from.isBlank() && !publicUrl.isBlank();
    }

    public void send(String email, String token) {
        String link = publicUrl + "/reset-password#token=" + token;
        client.post().uri("/emails").contentType(MediaType.APPLICATION_JSON).headers(headers -> headers.setBearerAuth(apiKey))
                .body(Map.of("from", from, "to", new String[]{email}, "subject", "Đặt lại mật khẩu EduArtifact AI",
                        "text", "Mở liên kết sau trong 30 phút để đặt lại mật khẩu:\n\n" + link
                                + "\n\nNếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này."))
                .retrieve().toBodilessEntity();
    }

    private void validateOrigin(String origin) {
        URI uri = URI.create(origin);
        boolean local = "http".equals(uri.getScheme()) && ("localhost".equals(uri.getHost()) || "127.0.0.1".equals(uri.getHost()));
        if ((!local && !"https".equals(uri.getScheme())) || uri.getHost() == null || uri.getRawUserInfo() != null
                || uri.getRawQuery() != null || uri.getRawFragment() != null || !uri.getRawPath().isEmpty()) {
            throw new IllegalArgumentException("AUTH_PUBLIC_URL phải là origin HTTPS của ứng dụng.");
        }
    }
}
