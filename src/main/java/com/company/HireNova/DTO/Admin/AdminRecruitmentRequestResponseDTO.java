package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;


@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminRecruitmentRequestResponseDTO {

    private Long requestId;
    private String jobTitle;

    private Long employerId;
    private String companyName;

    private Long industryId;
    private String industryName;

    private String numberOfVacancies;
    private String employmentType;
    private String location;
    private String experienceRequired;
    private String salaryRange;
    private String requiredSkills;
    private String jobDescription;
    private String applicationDeadline;
    private String status;
}