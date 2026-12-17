package com.company.HireNova.DTO.Candidate;

import jakarta.validation.constraints.Size;
import lombok.Data;

// Body for editing an application: the cover letter is the only thing a candidate can change
@Data
public class JobApplicationUpdateDTO {

    @Size(max = 2000, message = "Cover letter can be at most 2000 characters")
    private String coverLetter;
}