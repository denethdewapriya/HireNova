package com.company.HireNova.DTO.Interviewer;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class InterviewerResponseDTO {

    private Long interviewerId;
    private String firstName;
    private String lastName;
    private String email;
    private String contactNumber;
    private boolean active;
}