package com.company.HireNova.DTO.Candidate;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class JobApplicationResponseDTO {

    private Long applicationId;

    private Long requestId;

    private String jobTitle;

    private String appliedDate;

    private String status;

    private String coverLetter;
}