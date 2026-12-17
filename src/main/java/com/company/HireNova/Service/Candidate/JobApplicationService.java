package com.company.HireNova.Service.Candidate;

import com.company.HireNova.DTO.Candidate.JobApplicationDTO;
import com.company.HireNova.DTO.Candidate.JobApplicationResponseDTO;
import com.company.HireNova.DTO.Candidate.JobApplicationUpdateDTO;
import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.Entity.Candidate.ApplicationStatus;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Employer.RequestStatus;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.Notification.SenderType;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Candidate.JobApplicationRepository;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Repository.Interviewer.InterviewRepository;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;



import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class JobApplicationService {

    private final JobApplicationRepository jobApplicationRepository;
    private final CandidateRepository candidateRepository;
    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final InterviewRepository interviewRepository;

    private final NotificationService notificationService;


    // Design pattern: Factory — builds every notification (see Factory/NotificationFactory)

    private final NotificationFactory notificationFactory;


    // =========================
    // APPLY FOR RECRUITMENT REQUEST
    // =========================
    public JobApplicationResponseDTO apply(
            String email,
            JobApplicationDTO dto) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"));

        RecruitmentRequest request =
                recruitmentRequestRepository
                        .findById(dto.getRequestId())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment request not found"));

        // Only approved / active requests can receive applications
        if (request.getStatus() == RequestStatus.CANCELLED ||
                request.getStatus() == RequestStatus.COMPLETED) {

            throw new RuntimeException(
                    "This recruitment request is no longer accepting applications");
        }

        // Prevent duplicate application
        if (jobApplicationRepository
                .findByCandidateCandidateIdAndRecruitmentRequestRequestId(
                        candidate.getCandidateId(),
                        request.getRequestId())
                .isPresent()) {

            throw new RuntimeException(
                    "You have already applied for this recruitment request");
        }

        JobApplication application =
                new JobApplication();

        application.setCandidate(candidate);
        application.setRecruitmentRequest(request);
        application.setCoverLetter(dto.getCoverLetter());
        application.setAppliedDate(
                LocalDate.now().toString());

        application.setStatus(
                ApplicationStatus.PENDING);

        JobApplication savedApplication =
                jobApplicationRepository.save(application);


        // =========================
        // SEND NOTIFICATION TO RO
        // =========================

        notificationService.createNotification(
                notificationFactory.applicationSubmittedToOfficer(
                        notificationService.getRecruitmentOfficerIdByIndustry(request.getIndustry().getIndustryId()),
                        savedApplication));


        return convertToDTO(savedApplication);
    }


    // =========================
    // VIEW MY APPLICATIONS
    // =========================
    public List<JobApplicationResponseDTO> getMyApplications(
            String email) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"));

        return jobApplicationRepository
                .findByCandidateCandidateId(
                        candidate.getCandidateId())
                .stream()
                .map(this::convertToDTO)
                .toList();
    }


    // =========================
    // VIEW SINGLE APPLICATION
    // =========================
    public JobApplicationResponseDTO getApplicationById(
            String email,
            Long applicationId) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"));

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"));

        // Ownership check
        if (!application.getCandidate()
                .getCandidateId()
                .equals(candidate.getCandidateId())) {

            throw new RuntimeException(
                    "You are not authorized to view this application");
        }

        return convertToDTO(application);
    }


    // =========================
    // WITHDRAW APPLICATION
    // =========================
    public void withdrawApplication(
            String email,
            Long applicationId) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"));

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"));

        if (!application.getCandidate()
                .getCandidateId()
                .equals(candidate.getCandidateId())) {

            throw new RuntimeException(
                    "You are not authorized to withdraw this application");
        }

        // Only an application that is still in play can be withdrawn
        if (application.getStatus() == ApplicationStatus.WITHDRAWN ||
                application.getStatus() == ApplicationStatus.REJECTED ||
                application.getStatus() == ApplicationStatus.SELECTED ||
                application.getStatus() == ApplicationStatus.HIRED) {

            throw new RuntimeException(
                    "This application can no longer be withdrawn");
        }

        application.setStatus(
                ApplicationStatus.WITHDRAWN);

        jobApplicationRepository.save(application);
    }


    // =========================
    // EDIT APPLICATION (cover letter, only while PENDING)
    // =========================
    public JobApplicationResponseDTO updateApplication(
            String email,
            Long applicationId,
            JobApplicationUpdateDTO dto) {

        JobApplication application =
                getOwnedApplication(email, applicationId,
                        "You are not authorized to edit this application");

        if (application.getStatus() != ApplicationStatus.PENDING) {
            throw new RuntimeException(
                    "Only a pending application can be edited");
        }

        String letter = dto.getCoverLetter();
        application.setCoverLetter(
                letter == null || letter.isBlank() ? null : letter.trim());

        return convertToDTO(jobApplicationRepository.save(application));
    }


    // =========================
    // DELETE APPLICATION (only PENDING or WITHDRAWN, never once interviews exist)
    // =========================
    public void deleteApplication(
            String email,
            Long applicationId) {

        JobApplication application =
                getOwnedApplication(email, applicationId,
                        "You are not authorized to delete this application");

        if (application.getStatus() != ApplicationStatus.PENDING &&
                application.getStatus() != ApplicationStatus.WITHDRAWN) {

            throw new RuntimeException(
                    "Only a pending or withdrawn application can be deleted");
        }

        if (!interviewRepository
                .findByJobApplicationApplicationId(applicationId)
                .isEmpty()) {

            throw new RuntimeException(
                    "This application has interviews and cannot be deleted");
        }

        jobApplicationRepository.delete(application);
    }


    // Loads an application and checks that it belongs to the logged-in candidate
    private JobApplication getOwnedApplication(
            String email,
            Long applicationId,
            String notOwnerMessage) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"));

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"));

        if (!application.getCandidate()
                .getCandidateId()
                .equals(candidate.getCandidateId())) {

            throw new RuntimeException(notOwnerMessage);
        }

        return application;
    }


    // =========================
    // ENTITY → DTO
    // =========================
    private JobApplicationResponseDTO convertToDTO(
            JobApplication application) {

        return new JobApplicationResponseDTO(
                application.getApplicationId(),
                application.getRecruitmentRequest()
                        .getRequestId(),
                application.getRecruitmentRequest()
                        .getJobTitle(),
                application.getAppliedDate(),
                application.getStatus().name(),
                application.getCoverLetter()
        );
    }
}