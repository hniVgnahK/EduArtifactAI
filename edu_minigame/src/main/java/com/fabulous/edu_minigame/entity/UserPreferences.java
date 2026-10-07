package com.fabulous.edu_minigame.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "user_preferences")
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class UserPreferences extends BaseEntity {
    
    @OneToOne
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    
    @Column(name = "default_difficulty", length = 10)
    private String defaultDifficulty = "medium"; // "easy", "medium", "hard"
    
    @Column(name = "default_num_questions")
    private Integer defaultNumQuestions = 10;
    
    @Column(name = "default_language", length = 5)
    private String defaultLanguage = "vi"; // "vi", "en"
}
