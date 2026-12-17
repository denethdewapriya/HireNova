package com.company.HireNova.DTO.Interviewer;

import com.company.HireNova.Entity.Interviewer.InterviewStatus;
import com.company.HireNova.Entity.Interviewer.InterviewType;
import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
public class InterviewResponseDTO {

    private Long interviewId;

    private Long applicationId;

    private Long interviewerId;

    private String interviewerName;

    private Long candidateId;

    private String candidateName;

    private String candidateEmail;

    private String jobTitle;

    private LocalDateTime interviewDateTime;

    private InterviewType interviewType;

    private String meetingLink;

    private String location;

    private InterviewStatus status;
}
