package com.fabulous.edu_minigame.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.function.client.WebClient;

@Configuration
public class WebClientConfig {
    @Bean
    public WebClient webClient() {
        // Khởi tạo WebClient cơ bản
        // Sau này nếu Python FastAPI chạy ở một port cố định (VD: 8000),
        // chúng ta có thể cấu hình baseUrl tại đây để code ngắn gọn hơn.
        return WebClient.builder().build();
    }
}
