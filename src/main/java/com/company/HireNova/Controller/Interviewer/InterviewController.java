package com.company.HireNova.Controller.Interviewer;

import com.company.HireNova.DTO.Interviewer.InterviewDTO;
import com.company.HireNova.DTO.Interviewer.InterviewFeedbackDTO;
import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.DTO.Interviewer.InterviewResponseDTO;
import com.company.HireNova.Service.Interviewer.InterviewFeedbackService;
import com.company.HireNova.Service.Interviewer.InterviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recruitment-officer/interviews")
@RequiredArgsConstructor
public class InterviewController {

    private final InterviewService interviewService;
    private final InterviewFeedbackService interviewFeedbackService;



    // SCHEDULE INTERVIEW
    @PostMapping("/schedule")
    public ResponseEntity<InterviewResponseDTO> scheduleInterview(
            Authentication authentication,
            @Valid @RequestBody InterviewDTO dto) {

        return ResponseEntity.ok(
                interviewService.scheduleInterview(
                        dto,
                        authentication
                )
        );
    }



    // GET ALL INTERVIEWS
    @GetMapping
    public ResponseEntity<List<InterviewResponseDTO>>
    getAllInterviews(
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewService.getAllInterviews(authentication)
        );
    }



    // GET INTERVIEW BY ID
    @GetMapping("/{id}")
    public ResponseEntity<InterviewResponseDTO>
    getInterviewById(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewService.getInterviewById(id, authentication)
        );
    }



    // DELETE INTERVIEW (scheduled or cancelled only, own industry)
    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteInterview(
            @PathVariable Long id,
            Authentication authentication) {

        interviewService.deleteInterview(id, authentication);

        return ResponseEntity.ok("Interview deleted successfully");
    }



    // CANCEL INTERVIEW
    @PutMapping("/{id}/cancel")
    public ResponseEntity<InterviewResponseDTO>
    cancelInterview(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                interviewService.cancelInterview(
                        id,
                        authentication
                )
        );
    }

//=============================================================

    // CREATE FEEDBACK
    @PostMapping("/feedback")
    public ResponseEntity<InterviewFeedbackResponseDTO>
    createFeedback(
            Authentication authentication,
            @Valid @RequestBody InterviewFeedbackDTO dto) {

        String email = authentication.getName();

        return ResponseEntity.ok(
                interviewFeedbackService.createFeedback(
                        email,
                        dto
                )
        );
    }


    // READ - MY FEEDBACK
    @GetMapping("/feedback")
    public ResponseEntity<List<InterviewFeedbackResponseDTO>>
    getMyFeedback(
            Authentication authentication) {

        String email = authentication.getName();

        return ResponseEntity.ok(
                interviewFeedbackService.getMyFeedback(email)
        );
    }



    // READ - SINGLE FEEDBACK
    @GetMapping("/feedback/{id}")
    public ResponseEntity<InterviewFeedbackResponseDTO>
    getFeedbackById(
            Authentication authentication,
            @PathVariable Long id) {

        String email = authentication.getName();

        return ResponseEntity.ok(
                interviewFeedbackService.getFeedbackById(
                        email,
                        id
                )
        );
    }



    // UPDATE FEEDBACK
    @PutMapping("/feedback/{id}")
    public ResponseEntity<InterviewFeedbackResponseDTO>
    updateFeedback(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody InterviewFeedbackDTO dto) {

        String email = authentication.getName();

        return ResponseEntity.ok(
                interviewFeedbackService.updateFeedback(
                        email,
                        id,
                        dto
                )
        );
    }



    // DELETE FEEDBACK
    @DeleteMapping("/feedback/{id}")
    public ResponseEntity<String>
    deleteFeedback(
            Authentication authentication,
            @PathVariable Long id) {

        String email = authentication.getName();

        interviewFeedbackService.deleteFeedback(
                email,
                id
        );

        return ResponseEntity.ok(
                "Feedback deleted successfully"
        );
    }


}