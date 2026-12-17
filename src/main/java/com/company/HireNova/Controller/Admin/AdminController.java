package com.company.HireNova.Controller.Admin;

import com.company.HireNova.DTO.Admin.*;
import com.company.HireNova.DTO.Employer.CompanyDocumentDTO;
import com.company.HireNova.DTO.Employer.CompanyProfileDTO;
import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.DTO.Interviewer.InterviewResponseDTO;
import com.company.HireNova.DTO.Notification.NotificationResponseDTO;
import com.company.HireNova.DTO.Payment.PaymentResponseDTO;
import com.company.HireNova.Service.Admin.AdminService;
import com.company.HireNova.Service.Payment.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;


    // ADMIN LOGIN
    @PostMapping("/login")
    public ResponseEntity<AdminLoginResponseDTO> login(@Valid @RequestBody AdminLoginDTO dto) {
        return ResponseEntity.ok(adminService.login(dto));
    }


    // SUB ADMINS — MAIN ADMIN ONLY
    @PostMapping("/sub-admins")
    public ResponseEntity<AdminSubAdminResponseDTO> createSubAdmin(
            @Valid @RequestBody AdminCreateSubAdminDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createSubAdmin(dto));
    }

    @GetMapping("/sub-admins")
    public ResponseEntity<List<AdminSubAdminResponseDTO>> getAllSubAdmins() {
        return ResponseEntity.ok(adminService.getAllSubAdmins());
    }

    @PutMapping("/sub-admins/{id}")
    public ResponseEntity<AdminSubAdminResponseDTO> updateSubAdmin(
            @PathVariable Long id,
            @Valid @RequestBody AdminUpdateSubAdminDTO dto) {
        return ResponseEntity.ok(adminService.updateSubAdmin(id, dto));
    }

    @DeleteMapping("/sub-admins/{id}")    // Delete for good
    public ResponseEntity<String> deleteSubAdmin(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.deleteSubAdmin(id));
    }

    @PutMapping("/sub-admins/{id}/deactivate")
    public ResponseEntity<AdminSubAdminResponseDTO> deactivateSubAdmin(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.setSubAdminActive(id, false));
    }

    @PutMapping("/sub-admins/{id}/activate")
    public ResponseEntity<AdminSubAdminResponseDTO> activateSubAdmin(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.setSubAdminActive(id, true));
    }


    // RECRUITMENT OFFICERS
    @GetMapping("/recruitment-officers")
    public ResponseEntity<List<AdminStaffResponseDTO>> getAllRecruitmentOfficers(Authentication authentication) {
        return ResponseEntity.ok(adminService.getRecruitmentOfficersForAdmin(authentication));
    }

    @GetMapping("/recruitment-officers/{id}")
    public ResponseEntity<AdminStaffResponseDTO> getRecruitmentOfficer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getRecruitmentOfficerById(id, authentication));
    }

    @PostMapping("/recruitment-officers")
    public ResponseEntity<AdminStaffResponseDTO> createRecruitmentOfficer(
            @Valid @RequestBody AdminCreateStaffDTO dto, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createRecruitmentOfficer(dto, authentication));
    }

    @PutMapping("/recruitment-officers/{id}")
    public ResponseEntity<AdminStaffResponseDTO> updateRecruitmentOfficer(
            @PathVariable Long id, @Valid @RequestBody AdminUpdateStaffDTO dto, Authentication authentication) {
        return ResponseEntity.ok(adminService.updateRecruitmentOfficer(id, dto, authentication));
    }

    @DeleteMapping("/recruitment-officers/{id}")    // Deactivate
    public ResponseEntity<AdminStaffResponseDTO> deactivateRecruitmentOfficer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.setRecruitmentOfficerActive(id, false, authentication));
    }

    @DeleteMapping("/recruitment-officers/{id}/permanent")    // Delete for good
    public ResponseEntity<String> deleteRecruitmentOfficer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.deleteRecruitmentOfficer(id, authentication));
    }

    @PutMapping("/recruitment-officers/{id}/reactivate")
    public ResponseEntity<AdminStaffResponseDTO> reactivateRecruitmentOfficer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.setRecruitmentOfficerActive(id, true, authentication));
    }


    // INTERVIEWERS
    @GetMapping("/interviewers")
    public ResponseEntity<List<AdminStaffResponseDTO>> getAllInterviewers(Authentication authentication) {
        return ResponseEntity.ok(adminService.getInterviewersForAdmin(authentication));
    }

    @GetMapping("/interviewers/{id}")
    public ResponseEntity<AdminStaffResponseDTO> getInterviewer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getInterviewerById(id, authentication));
    }

    @PostMapping("/interviewers")
    public ResponseEntity<AdminStaffResponseDTO> createInterviewer(
            @Valid @RequestBody AdminCreateStaffDTO dto, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createInterviewer(dto, authentication));
    }

    @PutMapping("/interviewers/{id}")
    public ResponseEntity<AdminStaffResponseDTO> updateInterviewer(
            @PathVariable Long id, @Valid @RequestBody AdminUpdateStaffDTO dto, Authentication authentication) {
        return ResponseEntity.ok(adminService.updateInterviewer(id, dto, authentication));
    }

    @DeleteMapping("/interviewers/{id}")
    public ResponseEntity<AdminStaffResponseDTO> deactivateInterviewer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.setInterviewerActive(id, false, authentication));
    }

    @DeleteMapping("/interviewers/{id}/permanent")    // Delete for good
    public ResponseEntity<String> deleteInterviewer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.deleteInterviewer(id, authentication));
    }

    @PutMapping("/interviewers/{id}/reactivate")
    public ResponseEntity<AdminStaffResponseDTO> reactivateInterviewer(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.setInterviewerActive(id, true, authentication));
    }


    // ADMIN PROFILE
    @GetMapping("/profile")
    public ResponseEntity<Map<String, Object>> getAdminProfile(Authentication authentication) {
        return ResponseEntity.ok(adminService.getAdminProfile(authentication));
    }


    // RECRUITMENT REQUESTS
    @GetMapping("/recruitment-requests")
    public ResponseEntity<List<AdminRecruitmentRequestResponseDTO>> getRecruitmentRequests(Authentication authentication) {
        return ResponseEntity.ok(adminService.getRecruitmentRequestsForAdmin(authentication));
    }


    // ADMIN NOTIFICATIONS
    @GetMapping("/notifications")
    public ResponseEntity<List<NotificationResponseDTO>> getAdminNotifications(Authentication authentication) {
        return ResponseEntity.ok(adminService.getAdminNotifications(authentication));
    }


    // INTERVIEWS
    @GetMapping("/interviews")
    public ResponseEntity<List<InterviewResponseDTO>> getAllInterviews(Authentication authentication) {
        return ResponseEntity.ok(adminService.getInterviewsForAdmin(authentication));
    }

    @GetMapping("/interviews/{id}")
    public ResponseEntity<InterviewResponseDTO> getInterview(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getInterviewByIdForAdmin(id, authentication));
    }

    @PutMapping("/interviews/{id}/cancel")
    public ResponseEntity<InterviewResponseDTO> cancelInterview(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.cancelInterviewForAdmin(id, authentication));
    }


    // INTERVIEW FEEDBACK
    @GetMapping("/feedback")
    public ResponseEntity<List<InterviewFeedbackResponseDTO>> getAllFeedback(Authentication authentication) {
        return ResponseEntity.ok(adminService.getFeedbackForAdmin(authentication));
    }

    @GetMapping("/feedback/{id}")
    public ResponseEntity<InterviewFeedbackResponseDTO> getFeedback(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getFeedbackByIdForAdmin(id, authentication));
    }


    // CANDIDATES
    @GetMapping("/candidates")
    public ResponseEntity<List<AdminCandidateResponseDTO>> getAllCandidates(Authentication authentication) {
        return ResponseEntity.ok(adminService.getAllCandidates(authentication));
    }

    @GetMapping("/candidates/{id}")
    public ResponseEntity<AdminCandidateResponseDTO> getCandidateById(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getCandidateById(id, authentication));
    }

    @PutMapping("/candidates/{id}/deactivate")
    public ResponseEntity<String> deactivateCandidate(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.deactivateCandidate(id, authentication));
    }

    @PutMapping("/candidates/{id}/reactivate")
    public ResponseEntity<String> reactivateCandidate(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.reactivateCandidate(id, authentication));
    }



    // EMPLOYERS
    @GetMapping("/employers")
    public ResponseEntity<List<AdminEmployerResponseDTO>> getAllEmployers(Authentication authentication) {
        return ResponseEntity.ok(adminService.getAllEmployers(authentication));
    }

    @GetMapping("/employers/{id}")
    public ResponseEntity<AdminEmployerResponseDTO> getEmployerById(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getEmployerById(id, authentication));
    }

    @PutMapping("/employers/{id}/deactivate")
    public ResponseEntity<String> deactivateEmployer(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.deactivateEmployer(id, authentication));
    }

    @PutMapping("/employers/{id}/reactivate")
    public ResponseEntity<String> reactivateEmployer(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.reactivateEmployer(id, authentication));
    }


    @GetMapping("/employers/{id}/profile")   // Company profile + documents: read-only
    public ResponseEntity<CompanyProfileDTO> getEmployerProfile(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getEmployerProfile(id, authentication));
    }

    @GetMapping("/employers/{id}/documents")
    public ResponseEntity<List<CompanyDocumentDTO>> getEmployerDocuments(
            @PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(adminService.getEmployerDocuments(id, authentication));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, String>> handleRuntime(RuntimeException e) {
        String message = e.getMessage() == null ? "Request failed" : e.getMessage();
        boolean forbidden = message.startsWith("You are not authorized") || message.startsWith("Only ");
        return ResponseEntity
                .status(forbidden ? HttpStatus.FORBIDDEN : HttpStatus.BAD_REQUEST)
                .body(Map.of("message", message));
    }

}