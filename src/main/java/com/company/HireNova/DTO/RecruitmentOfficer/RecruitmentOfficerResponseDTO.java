package com.company.HireNova.DTO.RecruitmentOfficer;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class RecruitmentOfficerResponseDTO {

    private Long officerId;
    private String firstName;
    private String lastName;
    private String email;
    private String contactNumber;
    private boolean active;
}
