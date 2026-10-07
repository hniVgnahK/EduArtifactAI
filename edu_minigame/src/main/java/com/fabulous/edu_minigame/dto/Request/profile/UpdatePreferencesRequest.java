package com.fabulous.edu_minigame.dto.Request.profile;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdatePreferencesRequest {
    
    @NotBlank(message = "Độ khó không được để trống")
    @Pattern(regexp = "easy|medium|hard", message = "Độ khó phải là easy, medium hoặc hard")
    private String defaultDifficulty;
    
    @Min(value = 1, message = "Số câu hỏi phải lớn hơn 0")
    private Integer defaultNumQuestions;
    
    @NotBlank(message = "Ngôn ngữ không được để trống")
    @Pattern(regexp = "vi|en", message = "Ngôn ngữ phải là vi hoặc en")
    private String defaultLanguage;
}
