package com.company.HireNova.DTO.Interviewer;

import com.company.HireNova.Entity.Interviewer.InterviewType;
import com.company.HireNova.Validation.ValidInterview;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDateTime;


@Data
@ValidInterview
public class InterviewDTO {

    @NotNull(message = "Please select an application")
    private Long applicationId;

    @NotNull(message = "Please select an interviewer")
    private Long interviewerId;

    @NotNull(message = "Interview date and time are required")
    @Future(message = "The interview must be in the future")
    private LocalDateTime interviewDateTime;

    @NotNull(message = "Please choose online or on-site")
    private InterviewType interviewType;

    @Size(max = 500, message = "Meeting link is too long")
    private String meetingLink;

    @Size(max = 200, message = "Location can be at most 200 characters")
    private String location;
}