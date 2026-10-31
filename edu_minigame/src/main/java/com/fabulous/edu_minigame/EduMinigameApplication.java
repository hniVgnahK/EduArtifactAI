package com.fabulous.edu_minigame;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

@SpringBootApplication
@EnableJpaAuditing
public class EduMinigameApplication {

	public static void main(String[] args) {
		// Load .env trước khi Spring Boot khởi động để các placeholder ${VAR} trong
		// application.properties có thể resolve được. ignoreIfMissing() cho phép chạy
		// được khi deploy production mà không cần file .env (khi đó dùng biến môi trường hệ thống).
		Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();
		dotenv.entries().forEach(entry -> {
            if (System.getenv(entry.getKey()) == null && System.getProperty(entry.getKey()) == null) {
                System.setProperty(entry.getKey(), entry.getValue());
            }
        });

		SpringApplication.run(EduMinigameApplication.class, args);
	}

}
