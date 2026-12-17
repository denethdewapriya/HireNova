package com.company.HireNova.DTO.Interviewer;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
public class InterviewFeedbackDTO {

    @NotNull(message = "Interview ID is required")
    private Long interviewId;

    @NotNull(message = "Rating is required")
    @Min(value = 1, message = "Rating must be between 1 and 5")
    @Max(value = 5, message = "Rating must be between 1 and 5")
    private Integer rating;

    @Size(max = 2000, message = "Technical skills can be at most 2000 characters")
    private String technicalSkills;

    @Size(max = 2000, message = "Communication skills can be at most 2000 characters")
    private String communicationSkills;

    @NotBlank(message = "Please add your overall comments")
    @Size(min = 10, max = 4000, message = "Comments must be 10-4000 characters")
    private String comments;

    @Pattern(regexp = RECOMMENDATION, message = "Please choose Recommend or Not recommend")
    private String recommendation;
}