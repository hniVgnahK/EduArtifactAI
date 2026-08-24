package com.fabulous.edu_minigame;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

@SpringBootApplication
@EnableJpaAuditing
public class EduMinigameApplication {

	public static void main(String[] args) {
		SpringApplication.run(EduMinigameApplication.class, args);
	}

}
