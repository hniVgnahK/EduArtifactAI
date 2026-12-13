package com.fabulous.edu_minigame.dto.Request;

import jakarta.validation.constraints.*;
import lombok.Data;
import java.util.*;

@Data
public class SubmitAnswerRequest {
    @NotNull private UUID submissionId;
    @Min(0) private Integer questionIndex;
    @Min(-1) @Max(3) private Integer selectedAnswer;
    @Size(max=100) private String termId;
    @Size(max=100) private String definitionId;
    @Size(max=225) private Map<@Pattern(regexp="\\d{1,2}:\\d{1,2}") String, @Size(max=1) String> cells;
    private boolean finish = false;
}
