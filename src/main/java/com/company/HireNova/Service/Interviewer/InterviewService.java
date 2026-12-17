package com.company.HireNova.Service.Interviewer;

import com.company.HireNova.DTO.Interviewer.InterviewDTO;
import com.company.HireNova.DTO.Interviewer.InterviewResponseDTO;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Interviewer.InterviewStatus;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Entity.Notification.SenderType;
import com.company.HireNova.Entity.Interviewer.Interview;
import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import com.company.HireNova.Repository.Admin.IndustryRepository;
import com.company.HireNova.Repository.Candidate.JobApplicationRepository;
import com.company.HireNova.Repository.Interviewer.InterviewRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InterviewService {

    private final InterviewRepository interviewRepository;
    private final InterviewerRepository interviewerRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;

    private final NotificationService notificationService;


    // Design pattern: Factory — builds every notification (see Factory/NotificationFactory)

    private final NotificationFactory notificationFactory;
    private final IndustryRepository industryRepository;

    // =====================================================
// RO - SCHEDULE INTERVIEW
// =====================================================

    public InterviewResponseDTO scheduleInterview(
            InterviewDTO dto,
            Authentication authentication) {

        // Find logged-in Recruitment Officer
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


        // Find application
        JobApplication application =
                jobApplicationRepository.findById(dto.getApplicationId())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Job application not found"
                                )
                        );


        // =====================================================
        // INDUSTRY CHECK - APPLICATION
        // =====================================================

        if (application.getRecruitmentRequest() == null ||
                application.getRecruitmentRequest().getIndustry() == null) {

            throw new RuntimeException(
                    "Recruitment request is not assigned to an industry"
            );
        }

        Long requestIndustryId =
                application.getRecruitmentRequest()
                        .getIndustry()
                        .getIndustryId();

        Long officerIndustryId =
                officer.getIndustry()
                        .getIndustryId();

        if (!requestIndustryId.equals(officerIndustryId)) {

            throw new RuntimeException(
                    "You are not authorized to schedule an interview for this industry"
            );
        }


        // Find interviewer
        Interviewer interviewer =
                interviewerRepository.findById(dto.getInterviewerId())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interviewer not found"
                                )
                        );


        if (!interviewer.isActive()) {
            throw new RuntimeException(
                    "Interviewer is inactive"
            );
        }


        // =====================================================
        // INDUSTRY CHECK - INTERVIEWER
        // =====================================================

        if (interviewer.getIndustry() == null) {
            throw new RuntimeException(
                    "Interviewer is not assigned to an industry"
            );
        }

        if (!interviewer.getIndustry()
                .getIndustryId()
                .equals(officerIndustryId)) {

            throw new RuntimeException(
                    "Interviewer belongs to a different industry"
            );
        }


        // =====================================================
        // APPLICATION STATUS CHECK
        // =====================================================

        if (application.getStatus().toString()
                .equals("REJECTED")) {

            throw new RuntimeException(
                    "Cannot schedule interview for rejected application"
            );
        }

        if (application.getStatus().toString()
                .equals("WITHDRAWN")) {

            throw new RuntimeException(
                    "Cannot schedule interview for withdrawn application"
            );
        }


        // =====================================================
        // CREATE INTERVIEW
        // =====================================================

        Interview interview = new Interview();

        interview.setInterviewDateTime(
                dto.getInterviewDateTime()
        );

        interview.setInterviewType(
                dto.getInterviewType()
        );

        interview.setMeetingLink(
                dto.getMeetingLink()
        );

        interview.setLocation(
                dto.getLocation()
        );

        interview.setStatus(
                InterviewStatus.SCHEDULED
        );

        interview.setJobApplication(application);

        interview.setInterviewer(interviewer);

        Interview saved =
                interviewRepository.save(interview);


        // =====================================================
        // UPDATE APPLICATION STATUS
        // =====================================================

        application.setStatus(
                com.company.HireNova.Entity.Candidate.ApplicationStatus
                        .INTERVIEW_SCHEDULED
        );

        jobApplicationRepository.save(application);


        // =================================================
        // NOTIFY CANDIDATE
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewScheduledToCandidate(
                        saved,
                        officer.getOfficerId()));


        // =================================================
        // NOTIFY INTERVIEWER
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewAssignedToInterviewer(
                        saved,
                        officer.getOfficerId()));


        return convertToResponse(saved);
    }

    // =====================================================
    // RECRUITMENT OFFICER - INTERVIEWS OF MY INDUSTRY ONLY
    // =====================================================

    private Long getOfficerIndustryId(Authentication authentication) {

        RecruitmentOfficer officer =
                recruitmentOfficerRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"
                                )
                        );

        if (officer.getIndustry() == null) {
            throw new RuntimeException(
                    "Recruitment Officer is not assigned to an industry"
            );
        }

        return officer.getIndustry().getIndustryId();
    }

    private boolean isInIndustry(Interview interview, Long industryId) {

        return interview.getJobApplication() != null
                && interview.getJobApplication().getRecruitmentRequest() != null
                && interview.getJobApplication().getRecruitmentRequest().getIndustry() != null
                && industryId.equals(
                interview.getJobApplication()
                        .getRecruitmentRequest()
                        .getIndustry()
                        .getIndustryId());
    }

    public List<InterviewResponseDTO> getAllInterviews(
            Authentication authentication) {

        Long industryId = getOfficerIndustryId(authentication);

        return interviewRepository.findAll()
                .stream()
                .filter(interview -> isInIndustry(interview, industryId))
                .map(this::convertToResponse)
                .toList();
    }

    public InterviewResponseDTO getInterviewById(
            Long id,
            Authentication authentication) {

        Long industryId = getOfficerIndustryId(authentication);

        Interview interview =
                interviewRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        if (!isInIndustry(interview, industryId)) {
            throw new RuntimeException(
                    "You are not authorized to view this interview"
            );
        }

        return convertToResponse(interview);
    }


// =====================================================
// INTERVIEWER - MY INTERVIEWS
// =====================================================

    public List<InterviewResponseDTO> getMyInterviews(
            String email) {

        Interviewer interviewer =
                getAuthenticatedInterviewer(email);

        return interviewRepository
                .findByInterviewerInterviewerId(
                        interviewer.getInterviewerId()
                )
                .stream()
                .filter(interview ->
                        interview.getJobApplication()
                                .getRecruitmentRequest()
                                .getIndustry() != null
                )
                .filter(interview ->
                        interview.getJobApplication()
                                .getRecruitmentRequest()
                                .getIndustry()
                                .getIndustryId()
                                .equals(
                                        interviewer.getIndustry()
                                                .getIndustryId()
                                )
                )
                .map(this::convertToResponse)
                .toList();
    }

    // =====================================================
// INTERVIEWER - GET ONE
// =====================================================

    public InterviewResponseDTO getMyInterviewById(
            String email,
            Long interviewId) {

        Interviewer interviewer =
                getAuthenticatedInterviewer(email);

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        checkOwnership(
                interview,
                interviewer
        );

        checkIndustryAccess(
                interview,
                interviewer
        );

        return convertToResponse(interview);
    }

    // =====================================================
    // INTERVIEWER - START INTERVIEW
    // =====================================================

    public InterviewResponseDTO startInterview(
            String email,
            Long interviewId) {

        Interviewer interviewer =
                interviewerRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interviewer not found"
                                )
                        );

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        checkOwnership(
                interview,
                interviewer
        );

        checkIndustryAccess(
                interview,
                interviewer
        );

        if (interview.getStatus()
                != InterviewStatus.SCHEDULED) {

            throw new RuntimeException(
                    "Only scheduled interviews can be started"
            );
        }

        interview.setStatus(
                InterviewStatus.IN_PROGRESS
        );

        return convertToResponse(
                interviewRepository.save(interview)
        );
    }


    // =====================================================
    // INTERVIEWER - COMPLETE INTERVIEW
    // =====================================================

    public InterviewResponseDTO completeInterview(
            String email,
            Long interviewId) {

        Interviewer interviewer =
                interviewerRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interviewer not found"
                                )
                        );

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        checkOwnership(
                interview,
                interviewer
        );

        checkIndustryAccess(
                interview,
                interviewer
        );

        if (interview.getStatus()
                != InterviewStatus.IN_PROGRESS) {

            throw new RuntimeException(
                    "Only ongoing interviews can be completed"
            );
        }

        interview.setStatus(
                InterviewStatus.COMPLETED
        );

        JobApplication application =
                interview.getJobApplication();

        application.setStatus(
                com.company.HireNova.Entity.Candidate.ApplicationStatus.COMPLETED
        );

        jobApplicationRepository.save(application);

        Interview saved =
                interviewRepository.save(interview);


        // =================================================
        // NOTIFY RECRUITMENT OFFICER
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCompletedToOfficer(
                        notificationService.getRecruitmentOfficerIdByIndustry(interview.getJobApplication().getRecruitmentRequest().getIndustry().getIndustryId()),
                        interview));


        // =================================================
        // NOTIFY CANDIDATE
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCompletedToCandidate(
                        interview));


        return convertToResponse(saved);
    }



    // =====================================================
// GET AUTHENTICATED INTERVIEWER
// =====================================================

    private Interviewer getAuthenticatedInterviewer(
            String email) {

        Interviewer interviewer =
                interviewerRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interviewer not found"
                                )
                        );

        if (interviewer.getIndustry() == null) {
            throw new RuntimeException(
                    "Interviewer is not assigned to an industry"
            );
        }

        if (!interviewer.getIndustry().isActive()) {
            throw new RuntimeException(
                    "Interviewer industry is inactive"
            );
        }

        return interviewer;
    }


// =====================================================
// CHECK INDUSTRY ACCESS
// =====================================================

    private void checkIndustryAccess(
            Interview interview,
            Interviewer interviewer) {

        if (interview.getJobApplication() == null ||
                interview.getJobApplication()
                        .getRecruitmentRequest() == null) {

            throw new RuntimeException(
                    "Interview is not linked to a recruitment request"
            );
        }

        if (interview.getJobApplication()
                .getRecruitmentRequest()
                .getIndustry() == null) {

            throw new RuntimeException(
                    "Recruitment request is not assigned to an industry"
            );
        }

        Long interviewerIndustryId =
                interviewer.getIndustry()
                        .getIndustryId();

        Long requestIndustryId =
                interview.getJobApplication()
                        .getRecruitmentRequest()
                        .getIndustry()
                        .getIndustryId();

        if (!interviewerIndustryId.equals(requestIndustryId)) {

            throw new RuntimeException(
                    "You are not authorized to access this interview"
            );
        }
    }


    // =====================================================
    // RO - CANCEL INTERVIEW
    // =====================================================

    public InterviewResponseDTO cancelInterview(
            Long interviewId,
            Authentication authentication) {

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );


        // =================================================
        // INDUSTRY AUTHORIZATION CHECK
        // =================================================

        RecruitmentOfficer officer =
                recruitmentOfficerRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"
                                )
                        );

        if (officer.getIndustry() == null) {

            throw new RuntimeException(
                    "Recruitment Officer is not assigned to an industry"
            );
        }

        if (interview.getJobApplication() == null ||
                interview.getJobApplication()
                        .getRecruitmentRequest() == null) {

            throw new RuntimeException(
                    "Interview is not linked to a recruitment request"
            );
        }

        if (interview.getJobApplication()
                .getRecruitmentRequest()
                .getIndustry() == null) {

            throw new RuntimeException(
                    "Recruitment request is not assigned to an industry"
            );
        }

        Long officerIndustryId =
                officer.getIndustry()
                        .getIndustryId();

        Long requestIndustryId =
                interview.getJobApplication()
                        .getRecruitmentRequest()
                        .getIndustry()
                        .getIndustryId();

        if (!officerIndustryId.equals(requestIndustryId)) {

            throw new RuntimeException(
                    "You are not authorized to cancel this interview"
            );
        }


        // =================================================
        // COMPLETED CHECK
        // =================================================

        if (interview.getStatus()
                == InterviewStatus.COMPLETED) {

            throw new RuntimeException(
                    "Completed interview cannot be cancelled"
            );
        }


        // =================================================
        // CANCEL INTERVIEW
        // =================================================

        interview.setStatus(
                InterviewStatus.CANCELLED
        );

        Interview saved =
                interviewRepository.save(interview);

        // The candidate goes back to SHORTLISTED so a new interview can be scheduled
        revertApplicationAfterRemoval(interview);


        // =================================================
        // NOTIFY CANDIDATE
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCancelledToCandidate(
                        interview,
                        SenderType.RECRUITMENT_OFFICER,
                        officer.getOfficerId()));


        // =================================================
        // NOTIFY INTERVIEWER
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCancelledToInterviewer(
                        interview,
                        SenderType.RECRUITMENT_OFFICER,
                        officer.getOfficerId()));


        return convertToResponse(saved);
    }

    // =====================================================
    // RECRUITMENT OFFICER - DELETE INTERVIEW
    // Only SCHEDULED or CANCELLED interviews, only in the officer's own industry.
    // IN_PROGRESS / COMPLETED ones are kept because feedback and history depend on them.
    // =====================================================

    public void deleteInterview(
            Long interviewId,
            Authentication authentication) {

        Long industryId = getOfficerIndustryId(authentication);

        RecruitmentOfficer officer =
                recruitmentOfficerRepository
                        .findByEmail(authentication.getName())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"
                                )
                        );

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        if (!isInIndustry(interview, industryId)) {
            throw new RuntimeException(
                    "You are not authorized to delete this interview"
            );
        }

        if (interview.getStatus() != InterviewStatus.SCHEDULED &&
                interview.getStatus() != InterviewStatus.CANCELLED) {

            throw new RuntimeException(
                    "Only scheduled or cancelled interviews can be deleted"
            );
        }

        // A still-scheduled interview: tell both people before it disappears
        if (interview.getStatus() == InterviewStatus.SCHEDULED) {

            notificationService.createNotification(
                    notificationFactory.interviewCancelledToCandidate(
                            interview,
                            SenderType.RECRUITMENT_OFFICER,
                            officer.getOfficerId()));

            notificationService.createNotification(
                    notificationFactory.interviewCancelledToInterviewer(
                            interview,
                            SenderType.RECRUITMENT_OFFICER,
                            officer.getOfficerId()));
        }

        // Remove it first, then fix the application status
        interviewRepository.delete(interview);

        revertApplicationAfterRemoval(interview);
    }


    // If this was the application's only live interview, put the application back to SHORTLISTED
    private void revertApplicationAfterRemoval(Interview removed) {

        JobApplication application = removed.getJobApplication();

        if (application == null ||
                application.getStatus() != com.company.HireNova.Entity.Candidate.ApplicationStatus.INTERVIEW_SCHEDULED) {
            return;
        }

        boolean otherLiveInterview = interviewRepository
                .findByJobApplicationApplicationId(application.getApplicationId())
                .stream()
                .anyMatch(i -> !i.getInterviewId().equals(removed.getInterviewId())
                        && i.getStatus() != InterviewStatus.CANCELLED);

        if (!otherLiveInterview) {
            application.setStatus(
                    com.company.HireNova.Entity.Candidate.ApplicationStatus.SHORTLISTED);
            jobApplicationRepository.save(application);
        }
    }


    // =====================================================
    // ADMIN - CANCEL INTERVIEW
    // =====================================================

    public InterviewResponseDTO cancelInterviewByAdmin(
            Long interviewId,
            Long adminId) {

        Interview interview =
                interviewRepository.findById(interviewId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        if (interview.getStatus()
                == InterviewStatus.COMPLETED) {

            throw new RuntimeException(
                    "Completed interview cannot be cancelled"
            );
        }

        interview.setStatus(
                InterviewStatus.CANCELLED
        );

        Interview saved =
                interviewRepository.save(interview);

        // The candidate goes back to SHORTLISTED so a new interview can be scheduled
        revertApplicationAfterRemoval(interview);


        // =================================================
        // NOTIFY CANDIDATE
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCancelledToCandidate(
                        interview,
                        SenderType.ADMIN,
                        adminId));


        // =================================================
        // NOTIFY INTERVIEWER
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCancelledToInterviewer(
                        interview,
                        SenderType.ADMIN,
                        adminId));


        // =================================================
        // NOTIFY RECRUITMENT OFFICER
        // =================================================

        notificationService.createNotification(
                notificationFactory.interviewCancelledByAdminToOfficer(
                        notificationService.getRecruitmentOfficerIdByIndustry(interview.getJobApplication().getRecruitmentRequest().getIndustry().getIndustryId()),
                        interview,
                        adminId));


        return convertToResponse(saved);
    }


    // =====================================================
    // OWNERSHIP CHECK
    // =====================================================

    private void checkOwnership(
            Interview interview,
            Interviewer interviewer) {

        if (!interview.getInterviewer()
                .getInterviewerId()
                .equals(interviewer.getInterviewerId())) {

            throw new RuntimeException(
                    "You are not assigned to this interview"
            );
        }
    }


    // =====================================================
    // CONVERT TO RESPONSE
    // =====================================================

    private InterviewResponseDTO convertToResponse(
            Interview interview) {

        JobApplication application =
                interview.getJobApplication();

        Interviewer interviewer =
                interview.getInterviewer();

        String candidateName =
                application.getCandidate().getFirstName()
                        + " "
                        + application.getCandidate().getLastName();

        return new InterviewResponseDTO(
                interview.getInterviewId(),

                application.getApplicationId(),

                interviewer.getInterviewerId(),

                interviewer.getFirstName()
                        + " "
                        + interviewer.getLastName(),

                application.getCandidate().getCandidateId(),

                candidateName,

                application.getCandidate().getEmail(),

                application.getRecruitmentRequest()
                        .getJobTitle(),

                interview.getInterviewDateTime(),

                interview.getInterviewType(),

                interview.getMeetingLink(),

                interview.getLocation(),

                interview.getStatus()
        );
    }
}