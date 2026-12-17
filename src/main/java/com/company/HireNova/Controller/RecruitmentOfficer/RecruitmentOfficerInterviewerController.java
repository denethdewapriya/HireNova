package com.company.HireNova.Controller.RecruitmentOfficer;

import com.company.HireNova.DTO.Interviewer.InterviewerResponseDTO;
import com.company.HireNova.Service.Interviewer.InterviewerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/api/recruitment-officers/interviewers")
@RequiredArgsConstructor
public class RecruitmentOfficerInterviewerController {

    private final InterviewerService interviewerService;

    @GetMapping
    public ResponseEntity<List<InterviewerResponseDTO>> getMyIndustryInterviewers(
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewerService.getInterviewersForOfficer(authentication.getName())
        );
    }
}