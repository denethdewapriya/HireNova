package com.company.HireNova.DTO.RecruitmentOfficer;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class OfficerRecruitmentRequestResponseDTO {

    private Long requestId;

    private String jobTitle;

    private Integer numberOfVacancies;

    private String jobDescription;

    private String requiredSkills;

    private String experienceRequired;

    private String salaryRange;

    private String employmentType;

    private String location;

    private String applicationDeadline;

    private String status;

    private String companyName;
}
