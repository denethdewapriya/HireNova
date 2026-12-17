package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class AdminCandidateResponseDTO {

    private Long candidateId;
    private String firstName;
    private String lastName;
    private String email;
    private String contactNumber;
    private String nic;
    private boolean emailVerified;
    private boolean active;
}