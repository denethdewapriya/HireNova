package com.company.HireNova.Controller.Candidate;

import com.company.HireNova.DTO.Notification.SendVerificationDTO;
import com.company.HireNova.DTO.Candidate.*;
import com.company.HireNova.DTO.Employer.RecruitmentRequestDTO;
import com.company.HireNova.DTO.Notification.VerifyOtpDTO;
import com.company.HireNova.DTO.Candidate.CandidateCVDTO;
import com.company.HireNova.Entity.Notification.EmailVerification;
import com.company.HireNova.Service.Candidate.CandidateCVService;
import com.company.HireNova.Service.Candidate.CandidateProfileService;
import com.company.HireNova.Service.Candidate.CandidateService;
import com.company.HireNova.Service.Candidate.JobApplicationService;
import com.company.HireNova.Service.Employer.RecruitmentRequestService;
import com.company.HireNova.Service.Notification.EmailService;
import com.company.HireNova.Service.Notification.OtpService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;


@RestController
@RequestMapping("/api/candidates")
@RequiredArgsConstructor
public class CandidateController {

    private final CandidateService candidateService;
    private final OtpService otpService;
    private final EmailService emailService;
    private final CandidateProfileService candidateProfileService;
    private final CandidateCVService candidateCVService;
    private final JobApplicationService jobApplicationService;
    private final RecruitmentRequestService recruitmentRequestService;

    // SEND OTP
    @PostMapping("/send-verification")
    public ResponseEntity<String> sendVerification(
            @Valid @RequestBody SendVerificationDTO dto) {

        EmailVerification verification =
                otpService.generateOtp(dto.getEmail());

        emailService.sendOtpEmail(
                dto.getEmail(),
                verification.getVerificationCode()
        );

        return ResponseEntity.ok(
                "Verification code sent successfully"
        );
    }


    // VERIFY OTP
    @PostMapping("/verify")
    public ResponseEntity<String> verifyEmail(
            @Valid @RequestBody VerifyOtpDTO dto) {

        otpService.verifyOtp(dto);

        return ResponseEntity.ok(
                "Email verified successfully"
        );
    }


    // REGISTER
    @PostMapping("/register")
    public ResponseEntity<CandidateResponseDTO> register(
            @Valid @RequestBody CandidateRegistrationDTO dto) {

        CandidateResponseDTO response =
                candidateService.registerCandidate(dto);

        return ResponseEntity.ok(response);
    }


    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<CandidateLoginResponseDTO> login(
            @Valid @RequestBody CandidateLoginDTO dto) {

        CandidateLoginResponseDTO response =
                candidateService.loginCandidate(dto);

        return ResponseEntity.ok(response);
    }


    // TEST AUTH
    @GetMapping("/test-auth")
    public ResponseEntity<String> testAuthentication(
            Authentication authentication) {

        return ResponseEntity.ok(
                "Candidate JWT authentication successful for: "
                        + authentication.getName()
        );
    }

    @PostMapping("/profile")
    public ResponseEntity<CandidateProfileDTO> saveProfile(
            Authentication authentication,
            @Valid @RequestBody CandidateProfileDTO dto) {

        String email = authentication.getName();

        CandidateProfileDTO profile =
                candidateProfileService.saveProfile(
                        email,
                        dto);

        return ResponseEntity.ok(profile);
    }

    @GetMapping("/profile")
    public ResponseEntity<CandidateProfileDTO> getProfile(
            Authentication authentication) {

        String email = authentication.getName();

        CandidateProfileDTO profile =
                candidateProfileService.getProfile(email);

        return ResponseEntity.ok(profile);
    }

    @PostMapping(
            value = "/cv",
            consumes = "multipart/form-data"
    )
    public ResponseEntity<CandidateCVDTO> uploadCV(
            Authentication authentication,
            @RequestParam("file") MultipartFile file) {

        String email = authentication.getName();

        CandidateCVDTO cv =
                candidateCVService.uploadCV(
                        email,
                        file
                );

        return ResponseEntity.ok(cv);
    }

    @GetMapping("/cv")
    public ResponseEntity<CandidateCVDTO> getCV(
            Authentication authentication) {

        String email = authentication.getName();

        CandidateCVDTO cv =
                candidateCVService.getCV(email);

        return ResponseEntity.ok(cv);
    }

    @PutMapping(
            value = "/cv",
            consumes = "multipart/form-data"
    )
    public ResponseEntity<CandidateCVDTO> updateCV(
            Authentication authentication,
            @RequestParam("file") MultipartFile file) {

        String email = authentication.getName();

        CandidateCVDTO cv =
                candidateCVService.updateCV(
                        email,
                        file
                );

        return ResponseEntity.ok(cv);
    }

    @DeleteMapping("/cv")
    public ResponseEntity<String> deleteCV(
            Authentication authentication) {

        String email = authentication.getName();

        candidateCVService.deleteCV(email);

        return ResponseEntity.ok(
                "CV deleted successfully"
        );
    }




    @PostMapping("/applications")
    public ResponseEntity<JobApplicationResponseDTO> applyForJob(
            Authentication authentication,
            @Valid @RequestBody JobApplicationDTO dto) {

        System.out.println("========== APPLY ENDPOINT ==========");
        System.out.println("Authentication: " + authentication);
        System.out.println("Email: " + authentication.getName());
        System.out.println("Request ID: " + dto.getRequestId());

        String email = authentication.getName();

        JobApplicationResponseDTO application =
                jobApplicationService.apply(email, dto);

        return ResponseEntity.ok(application);
    }

    @GetMapping("/applications")
    public ResponseEntity<List<JobApplicationResponseDTO>> getMyApplications(
            Authentication authentication) {

        String email = authentication.getName();

        List<JobApplicationResponseDTO> applications =
                jobApplicationService.getMyApplications(email);

        return ResponseEntity.ok(applications);
    }


    @GetMapping("/applications/{id}")
    public ResponseEntity<JobApplicationResponseDTO> getApplication(
            Authentication authentication,
            @PathVariable Long id) {

        String email = authentication.getName();

        JobApplicationResponseDTO application =
                jobApplicationService.getApplicationById(
                        email,
                        id
                );

        return ResponseEntity.ok(application);
    }

    @PutMapping("/applications/{id}")
    public ResponseEntity<JobApplicationResponseDTO> updateApplication(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody JobApplicationUpdateDTO dto) {

        return ResponseEntity.ok(
                jobApplicationService.updateApplication(
                        authentication.getName(),
                        id,
                        dto
                )
        );
    }

    @DeleteMapping("/applications/{id}")
    public ResponseEntity<String> deleteApplication(
            Authentication authentication,
            @PathVariable Long id) {

        jobApplicationService.deleteApplication(
                authentication.getName(),
                id
        );

        return ResponseEntity.ok(
                "Application deleted successfully"
        );
    }

    @PutMapping("/applications/{id}/withdraw")
    public ResponseEntity<String> withdrawApplication(
            Authentication authentication,
            @PathVariable Long id) {

        String email = authentication.getName();

        jobApplicationService.withdrawApplication(
                email,
                id
        );

        return ResponseEntity.ok(
                "Application withdrawn successfully"
        );
    }


    // Get Available Jobs
    @GetMapping("/jobs")
    public ResponseEntity<List<RecruitmentRequestDTO>> getAvailableJobs(
            Authentication authentication) {

        String email = authentication.getName();

        Long industryId =
                candidateService.getCandidateIndustryId(email);

        List<RecruitmentRequestDTO> jobs =
                recruitmentRequestService.getAvailableJobs(industryId);

        return ResponseEntity.ok(jobs);
    }


}