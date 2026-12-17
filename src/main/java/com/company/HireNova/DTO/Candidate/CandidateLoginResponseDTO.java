package com.company.HireNova.DTO.Candidate;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class CandidateLoginResponseDTO {

    private String message;
    private String token;
}
