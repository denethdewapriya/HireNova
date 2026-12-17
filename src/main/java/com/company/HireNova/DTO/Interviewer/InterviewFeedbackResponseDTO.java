package com.company.HireNova.DTO.Interviewer;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
public class InterviewFeedbackResponseDTO {

    private Long feedbackId;

    private Long interviewId;

    private Long candidateId;

    private String candidateName;

    private String candidateEmail;

    private String jobTitle;

    private Long interviewerId;

    private String interviewerName;

    private Integer rating;

    private String technicalSkills;

    private String communicationSkills;

    private String comments;

    // Interviewer's opinion
    private String recommendation;

    // Actual application status decided by RO/system
    private String applicationStatus;

    private LocalDateTime createdDate;

    private LocalDateTime updatedDate;
}