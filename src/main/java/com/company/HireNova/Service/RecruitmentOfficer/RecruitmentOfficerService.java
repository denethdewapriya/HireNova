package com.company.HireNova.Service.RecruitmentOfficer;

import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.DTO.RecruitmentOfficer.*;
import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Entity.Admin.AdminType;
import com.company.HireNova.Entity.Admin.Industry;
import com.company.HireNova.Entity.Candidate.ApplicationStatus;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Employer.RequestStatus;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.Notification.SenderType;
import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import com.company.HireNova.Exception.DuplicateEmailException;
import com.company.HireNova.Repository.Admin.AdminRepository;
import com.company.HireNova.Repository.Admin.IndustryRepository;
import com.company.HireNova.Repository.Candidate.JobApplicationRepository;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import com.company.HireNova.Security.JwtUtil;
import com.company.HireNova.Service.Notification.EmailService;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.Entity.Interviewer.InterviewFeedback;
import com.company.HireNova.Repository.Interviewer.InterviewFeedbackRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class RecruitmentOfficerService {

    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final InterviewFeedbackRepository interviewFeedbackRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AdminRepository adminRepository;
    private final NotificationService notificationService;

    // Design pattern: Factory — builds every notification (see Factory/NotificationFactory)
    private final NotificationFactory notificationFactory;
    private final IndustryRepository industryRepository;


    // =====================================================
    // CREATE RECRUITMENT OFFICER
    // =====================================================

    public RecruitmentOfficerResponseDTO createOfficer(
            RecruitmentOfficerRegistrationDTO dto,
            Authentication authentication) {

        if (recruitmentOfficerRepository.existsByEmail(dto.getEmail())) {
            throw new DuplicateEmailException(
                    "Email already registered"
            );
        }

        if (!dto.getPassword().equals(dto.getConfirmPassword())) {
            throw new RuntimeException(
                    "Passwords do not match"
            );
        }

        Admin admin = adminRepository.findByEmail(
                authentication.getName()
        ).orElseThrow(() ->
                new RuntimeException("Admin not found")
        );

        Industry industry;

        if (admin.getAdminType() == AdminType.MAIN_ADMIN) {

            if (dto.getIndustryId() == null) {
                throw new RuntimeException(
                        "Industry ID is required"
                );
            }

            industry = industryRepository.findById(
                    dto.getIndustryId()
            ).orElseThrow(() ->
                    new RuntimeException(
                            "Industry not found"
                    )
            );

        } else if (admin.getAdminType() == AdminType.SUB_ADMIN) {

            if (admin.getIndustry() == null) {
                throw new RuntimeException(
                        "Sub Admin is not assigned to an industry"
                );
            }

            industry = admin.getIndustry();

        } else {

            throw new RuntimeException(
                    "Invalid admin type"
            );
        }

        if (!industry.isActive()) {
            throw new RuntimeException(
                    "Selected industry is inactive"
            );
        }

        RecruitmentOfficer officer =
                new RecruitmentOfficer();

        officer.setFirstName(dto.getFirstName());
        officer.setLastName(dto.getLastName());
        officer.setEmail(dto.getEmail());

        officer.setPassword(
                passwordEncoder.encode(dto.getPassword())
        );

        officer.setContactNumber(
                dto.getContactNumber()
        );

        officer.setActive(true);

        officer.setIndustry(industry);

        RecruitmentOfficer savedOfficer =
                recruitmentOfficerRepository.save(officer);

        return convertOfficerToDTO(savedOfficer);
    }


    // =====================================================
    // LOGIN
    // =====================================================

    public RecruitmentOfficerLoginResponseDTO loginOfficer(
            RecruitmentOfficerLoginDTO dto) {

        RecruitmentOfficer officer =
                recruitmentOfficerRepository
                        .findByEmail(dto.getEmail())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Invalid email or password"
                                ));

        if (!officer.isActive()) {
            throw new RuntimeException(
                    "Recruitment Officer account is inactive"
            );
        }

        if (!passwordEncoder.matches(
                dto.getPassword(),
                officer.getPassword())) {

            throw new RuntimeException(
                    "Invalid email or password"
            );
        }

        String token =
                jwtUtil.generateToken(
                        officer.getEmail(),
                        "RECRUITMENT_OFFICER"
                );

        return new RecruitmentOfficerLoginResponseDTO(
                "Login successful",
                token
        );
    }


    public RecruitmentOfficerResponseDTO getMyProfile(Authentication authentication) {
        RecruitmentOfficer officer = recruitmentOfficerRepository
                .findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Recruitment Officer not found"));
        return convertOfficerToDTO(officer);
    }



    // =====================================================
    // VIEW ALL RECRUITMENT REQUESTS - INDUSTRY FILTERED
    // =====================================================

    public List<OfficerRecruitmentRequestResponseDTO>
    getAllRecruitmentRequests(Authentication authentication) {

        RecruitmentOfficer officer =
                getAuthenticatedOfficer(authentication);

        Long industryId =
                officer.getIndustry().getIndustryId();

        return recruitmentRequestRepository
                .findByIndustry_IndustryId(industryId)
                .stream()
                .map(this::convertRequestToDTO)
                .toList();
    }


    // =====================================================
    // VIEW SINGLE RECRUITMENT REQUEST
    // =====================================================

    public OfficerRecruitmentRequestResponseDTO
    getRecruitmentRequestById(
            Long requestId,
            Authentication authentication) {

        RecruitmentRequest request =
                getAuthorizedRequest(
                        requestId,
                        authentication
                );

        return convertRequestToDTO(request);
    }


    // =====================================================
    // VIEW APPLICATIONS FOR A REQUEST
    // =====================================================

    public List<OfficerApplicationResponseDTO>
    getApplicationsByRequest(
            Long requestId,
            Authentication authentication) {

        getAuthorizedRequest(
                requestId,
                authentication
        );

        return jobApplicationRepository
                .findByRecruitmentRequestRequestId(requestId)
                .stream()
                .map(this::convertApplicationToDTO)
                .toList();
    }


    // =====================================================
    // VIEW SINGLE APPLICATION
    // =====================================================

    public OfficerApplicationResponseDTO
    getApplicationById(
            Long applicationId,
            Authentication authentication) {

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"
                                ));

        getAuthorizedRequest(
                application.getRecruitmentRequest()
                        .getRequestId(),
                authentication
        );

        return convertApplicationToDTO(application);
    }


    // =====================================================
    // SHORTLIST CANDIDATE
    // =====================================================

    public OfficerApplicationResponseDTO
    shortlistApplication(
            Long applicationId,
            Authentication authentication) {

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"
                                ));

        getAuthorizedRequest(
                application.getRecruitmentRequest()
                        .getRequestId(),
                authentication
        );

        if (application.getStatus()
                != ApplicationStatus.PENDING) {

            throw new RuntimeException(
                    "Only pending applications can be shortlisted"
            );
        }

        application.setStatus(
                ApplicationStatus.SHORTLISTED
        );

        JobApplication updatedApplication =
                jobApplicationRepository.save(application);


        // =========================
        // NOTIFY CANDIDATE
        // =========================

        Candidate candidate =
                application.getCandidate();

        RecruitmentRequest request =
                application.getRecruitmentRequest();

        notificationService.createNotification(
                notificationFactory.applicationShortlisted(
                        application,
                        getAuthenticatedOfficer(authentication).getOfficerId()));

        return convertApplicationToDTO(
                updatedApplication
        );
    }


    // =====================================================
    // REJECT CANDIDATE
    // =====================================================

    public OfficerApplicationResponseDTO
    rejectApplication(
            Long applicationId,
            Authentication authentication) {

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"
                                ));

        getAuthorizedRequest(
                application.getRecruitmentRequest()
                        .getRequestId(),
                authentication
        );

        if (application.getStatus()
                != ApplicationStatus.PENDING) {

            throw new RuntimeException(
                    "Only pending applications can be rejected"
            );
        }

        application.setStatus(
                ApplicationStatus.REJECTED
        );

        JobApplication updatedApplication =
                jobApplicationRepository.save(application);


        // =========================
        // NOTIFY CANDIDATE
        // =========================

        Candidate candidate =
                application.getCandidate();

        RecruitmentRequest request =
                application.getRecruitmentRequest();

        notificationService.createNotification(
                notificationFactory.applicationRejectedByOfficer(
                        application,
                        getAuthenticatedOfficer(authentication).getOfficerId()));

        return convertApplicationToDTO(
                updatedApplication
        );
    }


    // =====================================================
    // UPDATE RECRUITMENT REQUEST STATUS
    // =====================================================

    public OfficerRecruitmentRequestResponseDTO
    updateRequestStatus(
            Long requestId,
            String status,
            Authentication authentication) {

        RecruitmentRequest request =
                getAuthorizedRequest(
                        requestId,
                        authentication
                );

        RequestStatus newStatus;

        try {

            newStatus =
                    RequestStatus.valueOf(
                            status.toUpperCase()
                    );

        } catch (IllegalArgumentException e) {

            throw new RuntimeException(
                    "Invalid recruitment request status"
            );
        }

        request.setStatus(newStatus);

        RecruitmentRequest updatedRequest =
                recruitmentRequestRepository.save(request);


        // ==========================================
        // EMPLOYER NOTIFICATION
        // ==========================================

        if (newStatus == RequestStatus.APPROVED ||
                newStatus == RequestStatus.REJECTED) {

            notificationService.createNotification(
                    notificationFactory.requestReviewed(
                            updatedRequest,
                            getAuthenticatedOfficer(authentication).getOfficerId(),
                            newStatus == RequestStatus.APPROVED));
        }

        return convertRequestToDTO(updatedRequest);
    }


    // =====================================================
    // VIEW FEEDBACK FOR A RECRUITMENT REQUEST
    // =====================================================

    public List<InterviewFeedbackResponseDTO>
    getFeedbackByRequest(
            Long requestId,
            Authentication authentication) {

        getAuthorizedRequest(
                requestId,
                authentication
        );

        return interviewFeedbackRepository
                .findByInterviewJobApplicationRecruitmentRequestRequestId(
                        requestId
                )
                .stream()
                .map(this::convertFeedbackToDTO)
                .toList();
    }


    // =====================================================
    // RECOMMEND CANDIDATE
    // =====================================================

    public OfficerApplicationResponseDTO
    recommendApplication(
            Long applicationId,
            Authentication authentication) {

        JobApplication application =
                jobApplicationRepository
                        .findById(applicationId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Application not found"
                                ));

        getAuthorizedRequest(
                application.getRecruitmentRequest()
                        .getRequestId(),
                authentication
        );

        if (application.getStatus()
                != ApplicationStatus.COMPLETED) {

            throw new RuntimeException(
                    "Only completed interviews can be recommended"
            );
        }

        application.setStatus(
                ApplicationStatus.RECOMMENDED
        );

        JobApplication savedApplication =
                jobApplicationRepository.save(application);

        Candidate candidate =
                savedApplication.getCandidate();

        RecruitmentRequest request =
                savedApplication.getRecruitmentRequest();

        Employer employer =
                request.getEmployer();


        // Notify Employer
        notificationService.createNotification(
                notificationFactory.candidateRecommendedToEmployer(
                        savedApplication,
                        getAuthenticatedOfficer(authentication).getOfficerId()));


        // Notify Candidate
        notificationService.createNotification(
                notificationFactory.applicationRecommendedToCandidate(
                        savedApplication,
                        getAuthenticatedOfficer(authentication).getOfficerId()));

        return convertApplicationToDTO(savedApplication);
    }


    // =====================================================
    // RECOMMEND CANDIDATES AS A BATCH
    // =====================================================

    public RecommendationBatchResponseDTO
    recommendCandidates(
            RecommendCandidatesDTO dto,
            Authentication authentication) {

        if (dto.getApplicationIds() == null ||
                dto.getApplicationIds().isEmpty()) {

            throw new RuntimeException(
                    "Please select at least one candidate"
            );
        }

        List<JobApplication> applications =
                jobApplicationRepository.findAllById(
                        dto.getApplicationIds()
                );

        if (applications.size() !=
                dto.getApplicationIds().size()) {

            throw new RuntimeException(
                    "One or more applications were not found"
            );
        }


        // All candidates must belong to same recruitment request
        Long requestId =
                applications.get(0)
                        .getRecruitmentRequest()
                        .getRequestId();


        // INDUSTRY AUTHORIZATION
        getAuthorizedRequest(
                requestId,
                authentication
        );


        for (JobApplication application : applications) {

            if (!application.getRecruitmentRequest()
                    .getRequestId()
                    .equals(requestId)) {

                throw new RuntimeException(
                        "All selected candidates must belong to the same recruitment request"
                );
            }

            if (application.getStatus()
                    != ApplicationStatus.COMPLETED) {

                throw new RuntimeException(
                        "Only completed interviews can be recommended"
                );
            }

            boolean feedbackExists =
                    interviewFeedbackRepository
                            .findByInterviewJobApplicationRecruitmentRequestRequestId(
                                    requestId
                            )
                            .stream()
                            .anyMatch(feedback ->
                                    feedback.getInterview()
                                            .getJobApplication()
                                            .getApplicationId()
                                            .equals(
                                                    application.getApplicationId()
                                            )
                            );

            if (!feedbackExists) {
                throw new RuntimeException(
                        "All selected candidates must have interview feedback"
                );
            }
        }


        RecruitmentRequest request =
                applications.get(0)
                        .getRecruitmentRequest();

        Employer employer =
                request.getEmployer();


        // ==========================================
        // UPDATE APPLICATION STATUS
        // ==========================================

        for (JobApplication application : applications) {

            application.setStatus(
                    ApplicationStatus.RECOMMENDED
            );
        }

        jobApplicationRepository.saveAll(applications);


        // ==========================================
        // NOTIFY EACH CANDIDATE
        // ==========================================

        for (JobApplication application : applications) {

            notificationService.createNotification(
                    notificationFactory.applicationRecommendedToCandidate(
                            application,
                            getAuthenticatedOfficer(authentication).getOfficerId()));
        }


        // ==========================================
        // ONE NOTIFICATION TO EMPLOYER
        // ==========================================

        notificationService.createNotification(
                notificationFactory.candidatesRecommendedToEmployer(
                        request,
                        applications.size(),
                        getAuthenticatedOfficer(authentication).getOfficerId()));


        // ==========================================
        // ONE EMAIL TO EMPLOYER
        // ==========================================

        // The detailed email (one card per candidate). If it fails for any
        // reason, the employer still gets the standard branded email, and the
        // console shows the exact reason (before, a failure was silent).
        try {
            emailService.sendRecommendationEmail(
                    employer.getEmail(),
                    request.getJobTitle(),
                    applications
            );
            System.out.println("[HireNova] Recommendation email sent to " + employer.getEmail());

        } catch (Exception e) {
            System.out.println("[HireNova] Detailed recommendation email to " + employer.getEmail()
                    + " failed: " + e + (e.getCause() != null ? " | cause: " + e.getCause() : ""));

            try {
                emailService.sendNotificationEmail(
                        employer.getEmail(),
                        "Candidates Recommended",
                        applications.size() + " candidates have been recommended for the position of "
                                + request.getJobTitle()
                                + ". Please review their profiles, CVs and interview feedback.",
                        NotificationType.CANDIDATE_RECOMMENDED,
                        RecipientType.EMPLOYER,
                        employer.getCompanyProfile() != null
                                ? employer.getCompanyProfile().getCompanyName()
                                : null
                );
                System.out.println("[HireNova] Sent the standard recommendation email instead.");

            } catch (Exception e2) {
                System.out.println("[HireNova] Standard recommendation email also failed: " + e2
                        + (e2.getCause() != null ? " | cause: " + e2.getCause() : ""));
            }
        }


        // ==========================================
        // RESPONSE
        // ==========================================

        RecommendationBatchResponseDTO response =
                new RecommendationBatchResponseDTO();

        response.setMessage(
                "Candidates successfully recommended to employer"
        );

        response.setRequestId(
                request.getRequestId()
        );

        response.setJobTitle(
                request.getJobTitle()
        );

        response.setCandidateCount(
                applications.size()
        );

        response.setApplicationIds(
                dto.getApplicationIds()
        );

        return response;
    }


    // =====================================================
    // AUTHENTICATED RO
    // =====================================================

    private RecruitmentOfficer getAuthenticatedOfficer(
            Authentication authentication) {

        RecruitmentOfficer officer =
                recruitmentOfficerRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"
                                ));

        if (officer.getIndustry() == null) {
            throw new RuntimeException(
                    "Recruitment Officer is not assigned to an industry"
            );
        }

        if (!officer.getIndustry().isActive()) {
            throw new RuntimeException(
                    "Recruitment Officer industry is inactive"
            );
        }

        return officer;
    }


    // =====================================================
    // INDUSTRY AUTHORIZATION
    // =====================================================

    private RecruitmentRequest getAuthorizedRequest(
            Long requestId,
            Authentication authentication) {

        RecruitmentOfficer officer =
                getAuthenticatedOfficer(authentication);

        RecruitmentRequest request =
                recruitmentRequestRepository
                        .findById(requestId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment request not found"
                                ));

        if (request.getIndustry() == null) {
            throw new RuntimeException(
                    "Recruitment request is not assigned to an industry"
            );
        }

        if (!request.getIndustry()
                .getIndustryId()
                .equals(
                        officer.getIndustry()
                                .getIndustryId()
                )) {

            throw new RuntimeException(
                    "You are not authorized to access this recruitment request"
            );
        }

        return request;
    }


    // =====================================================
    // CONVERT OFFICER
    // =====================================================

    private RecruitmentOfficerResponseDTO
    convertOfficerToDTO(
            RecruitmentOfficer officer) {

        return new RecruitmentOfficerResponseDTO(
                officer.getOfficerId(),
                officer.getFirstName(),
                officer.getLastName(),
                officer.getEmail(),
                officer.getContactNumber(),
                officer.isActive()
        );
    }


    // =====================================================
    // CONVERT REQUEST
    // =====================================================

    private OfficerRecruitmentRequestResponseDTO
    convertRequestToDTO(
            RecruitmentRequest request) {

        String companyName = "";

        if (request.getEmployer() != null &&
                request.getEmployer().getCompanyProfile() != null) {

            companyName =
                    request.getEmployer()
                            .getCompanyProfile()
                            .getCompanyName();
        }

        return new OfficerRecruitmentRequestResponseDTO(
                request.getRequestId(),
                request.getJobTitle(),
                request.getNumberOfVacancies(),
                request.getJobDescription(),
                request.getRequiredSkills(),
                request.getExperienceRequired(),
                request.getSalaryRange(),
                request.getEmploymentType(),
                request.getLocation(),
                request.getApplicationDeadline(),
                request.getStatus().name(),
                companyName
        );
    }


    // =====================================================
    // CONVERT FEEDBACK
    // =====================================================

    private InterviewFeedbackResponseDTO
    convertFeedbackToDTO(
            InterviewFeedback feedback) {

        var interview = feedback.getInterview();

        var application = interview.getJobApplication();

        var candidate = application.getCandidate();

        var recruitmentRequest =
                application.getRecruitmentRequest();

        var interviewer = interview.getInterviewer();




        return new InterviewFeedbackResponseDTO(

                feedback.getFeedbackId(),

                interview.getInterviewId(),

                candidate.getCandidateId(),

                candidate.getFirstName() + " " +
                        candidate.getLastName(),

                candidate.getEmail(),

                recruitmentRequest.getJobTitle(),

                interviewer.getInterviewerId(),

                interviewer.getFirstName() + " " +
                        interviewer.getLastName(),

                feedback.getRating(),

                feedback.getTechnicalSkills(),

                feedback.getCommunicationSkills(),

                feedback.getComments(),

                // Interviewer's opinion
                feedback.getRecommendation(),

                // Actual application status
                application.getStatus().name(),

                feedback.getCreatedDate(),

                feedback.getUpdatedDate()
        );
    }


    // =====================================================
    // CONVERT APPLICATION
    // =====================================================

    private OfficerApplicationResponseDTO
    convertApplicationToDTO(
            JobApplication application) {

        Candidate candidate =
                application.getCandidate();

        RecruitmentRequest request =
                application.getRecruitmentRequest();

        String candidateName =
                candidate.getFirstName()
                        + " "
                        + candidate.getLastName();

        return new OfficerApplicationResponseDTO(
                application.getApplicationId(),
                candidate.getCandidateId(),
                candidateName,
                candidate.getEmail(),
                request.getRequestId(),
                request.getJobTitle(),
                application.getAppliedDate(),
                application.getCoverLetter(),
                application.getStatus().name()
        );
    }

}