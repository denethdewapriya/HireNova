package com.company.HireNova.Controller.RecruitmentOfficer;

import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.DTO.RecruitmentOfficer.*;
import com.company.HireNova.Service.RecruitmentOfficer.RecruitmentOfficerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recruitment-officers")
@RequiredArgsConstructor
public class RecruitmentOfficerController {

    private final RecruitmentOfficerService recruitmentOfficerService;



    // CREATE OFFICER
    @PostMapping("/create")
    public ResponseEntity<RecruitmentOfficerResponseDTO>
    createOfficer(
            @Valid @RequestBody
            RecruitmentOfficerRegistrationDTO dto,
            Authentication authentication) {

        RecruitmentOfficerResponseDTO response =
                recruitmentOfficerService.createOfficer(
                        dto,
                        authentication
                );

        return ResponseEntity.ok(response);
    }



    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<RecruitmentOfficerLoginResponseDTO>
    login(
            @Valid @RequestBody
            RecruitmentOfficerLoginDTO dto) {

        RecruitmentOfficerLoginResponseDTO response =
                recruitmentOfficerService.loginOfficer(dto);

        return ResponseEntity.ok(response);
    }

    // MY PROFILE (the officer pages need their own id for the notification bell)
    @GetMapping("/me")
    public ResponseEntity<RecruitmentOfficerResponseDTO> me(
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService.getMyProfile(authentication)
        );
    }



    // TEST AUTH
    @GetMapping("/test-auth")
    public ResponseEntity<String> testAuthentication(
            Authentication authentication) {

        return ResponseEntity.ok(
                "Recruitment Officer JWT authentication successful for: "
                        + authentication.getName()
        );
    }


    // VIEW ALL RECRUITMENT REQUESTS
    @GetMapping("/recruitment-requests")
    public ResponseEntity<List<OfficerRecruitmentRequestResponseDTO>>
    getAllRecruitmentRequests(
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .getAllRecruitmentRequests(authentication)
        );
    }



    // VIEW SINGLE RECRUITMENT REQUEST
    @GetMapping("/recruitment-requests/{id}")
    public ResponseEntity<OfficerRecruitmentRequestResponseDTO>
    getRecruitmentRequest(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .getRecruitmentRequestById(
                                id,
                                authentication
                        )
        );
    }



    // VIEW APPLICATIONS FOR REQUEST
    @GetMapping("/recruitment-requests/{requestId}/applications")
    public ResponseEntity<List<OfficerApplicationResponseDTO>>
    getApplications(
            @PathVariable Long requestId,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .getApplicationsByRequest(
                                requestId,
                                authentication
                        )
        );
    }



    // VIEW SINGLE APPLICATION
    @GetMapping("/applications/{id}")
    public ResponseEntity<OfficerApplicationResponseDTO>
    getApplication(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .getApplicationById(
                                id,
                                authentication
                        )
        );
    }


    // =====================================================
    // UPDATE REQUEST STATUS
    // =====================================================

    @PutMapping("/recruitment-requests/{id}/status")
    public ResponseEntity<OfficerRecruitmentRequestResponseDTO>
    updateRequestStatus(
            @PathVariable Long id,
            @RequestParam String status,
            Authentication authentication) {

        OfficerRecruitmentRequestResponseDTO response =
                recruitmentOfficerService.updateRequestStatus(
                        id,
                        status,
                        authentication
                );

        return ResponseEntity.ok(response);
    }


    // =====================================================
    // SHORTLIST
    // =====================================================

    @PutMapping("/applications/{id}/shortlist")
    public ResponseEntity<OfficerApplicationResponseDTO>
    shortlistApplication(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .shortlistApplication(
                                id,
                                authentication
                        )
        );
    }


    // =====================================================
    // REJECT
    // =====================================================

    @PutMapping("/applications/{id}/reject")
    public ResponseEntity<OfficerApplicationResponseDTO>
    rejectApplication(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .rejectApplication(
                                id,
                                authentication
                        )
        );
    }


    // =====================================================
    // GET FEEDBACK BY REQUEST ID
    // =====================================================

    @GetMapping("/recruitment-requests/{requestId}/feedback")
    public ResponseEntity<List<InterviewFeedbackResponseDTO>>
    getFeedbackByRequest(
            @PathVariable Long requestId,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .getFeedbackByRequest(
                                requestId,
                                authentication
                        )
        );
    }


    // =====================================================
    // RECOMMEND CANDIDATE - ONE
    // =====================================================

    @PutMapping("/applications/{id}/recommend")
    public ResponseEntity<OfficerApplicationResponseDTO>
    recommendApplication(
            @PathVariable Long id,
            Authentication authentication) {

        return ResponseEntity.ok(
                recruitmentOfficerService
                        .recommendApplication(
                                id,
                                authentication
                        )
        );
    }


    // =====================================================
    // RECOMMEND CANDIDATES - BATCH
    // =====================================================

    @PostMapping("/applications/recommend")
    public ResponseEntity<RecommendationBatchResponseDTO>
    recommendCandidates(
            @Valid @RequestBody RecommendCandidatesDTO dto,
            Authentication authentication) {

        RecommendationBatchResponseDTO response =
                recruitmentOfficerService
                        .recommendCandidates(
                                dto,
                                authentication
                        );

        return ResponseEntity.ok(response);
    }

}