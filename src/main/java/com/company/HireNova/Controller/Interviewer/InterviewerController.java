package com.company.HireNova.Controller.Interviewer;

import com.company.HireNova.DTO.Interviewer.*;
import com.company.HireNova.Service.Interviewer.InterviewService;
import com.company.HireNova.Service.Interviewer.InterviewerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;

import java.util.List;


@RestController
@RequestMapping("/api/interviewers")
@RequiredArgsConstructor
public class InterviewerController {

    private final InterviewerService interviewerService;
    private final InterviewService interviewService;


    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<InterviewerLoginResponseDTO> login(
            @Valid @RequestBody InterviewerLoginDTO dto) {

        return ResponseEntity.ok(
                interviewerService.loginInterviewer(dto)
        );
    }



    // MY PROFILE
    @GetMapping("/me")
    public ResponseEntity<InterviewerResponseDTO> getMyProfile(
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewerService.getMyProfile(authentication.getName())
        );
    }



    // MY INTERVIEWS
    @GetMapping("/interviews")
    public ResponseEntity<List<InterviewResponseDTO>> getMyInterviews(
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewService.getMyInterviews(authentication.getName())
        );
    }



    // MY INTERVIEW BY ID
    @GetMapping("/interviews/{id}")
    public ResponseEntity<InterviewResponseDTO> getMyInterviewById(
            Authentication authentication,
            @PathVariable Long id) {

        return ResponseEntity.ok(
                interviewService.getMyInterviewById(authentication.getName(), id)
        );
    }



    // START INTERVIEW
    @PutMapping("/interviews/{id}/start")
    public ResponseEntity<InterviewResponseDTO> startInterview(
            Authentication authentication,
            @PathVariable Long id) {

        return ResponseEntity.ok(
                interviewService.startInterview(authentication.getName(), id)
        );
    }


    // COMPLETE INTERVIEW
    @PutMapping("/interviews/{id}/complete")
    public ResponseEntity<InterviewResponseDTO> completeInterview(
            Authentication authentication,
            @PathVariable Long id) {

        return ResponseEntity.ok(
                interviewService.completeInterview(authentication.getName(), id)
        );
    }

}