package com.company.HireNova.DTO.Candidate;

import jakarta.validation.constraints.*;
import lombok.Data;


@Data
public class JobApplicationDTO {

    @NotNull(message = "Please choose a job to apply for")
    private Long requestId;

    @Size(max = 2000, message = "Cover letter can be at most 2000 characters")
    private String coverLetter;
}