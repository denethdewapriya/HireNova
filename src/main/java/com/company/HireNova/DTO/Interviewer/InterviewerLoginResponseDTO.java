package com.company.HireNova.DTO.Interviewer;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class InterviewerLoginResponseDTO {

    private String message;
    private String token;
}