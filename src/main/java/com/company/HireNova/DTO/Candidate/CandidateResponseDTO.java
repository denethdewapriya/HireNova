package com.company.HireNova.DTO.Candidate;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class CandidateResponseDTO {

    private Long candidateId;
    private String firstName;
    private String lastName;
    private String email;
    private String contactNumber;
    private String nic;
}
