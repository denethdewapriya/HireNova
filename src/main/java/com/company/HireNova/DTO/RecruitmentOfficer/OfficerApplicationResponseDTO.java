package com.company.HireNova.DTO.RecruitmentOfficer;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class OfficerApplicationResponseDTO {

    private Long applicationId;

    private Long candidateId;

    private String candidateName;

    private String candidateEmail;

    private Long requestId;

    private String jobTitle;

    private String appliedDate;

    private String coverLetter;

    private String status;
}
