package com.company.HireNova.Service.Interviewer;

import com.company.HireNova.DTO.Interviewer.InterviewFeedbackDTO;
import com.company.HireNova.DTO.Interviewer.InterviewFeedbackResponseDTO;
import com.company.HireNova.Entity.Interviewer.InterviewFeedback;
import com.company.HireNova.Entity.Interviewer.InterviewStatus;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Repository.Interviewer.InterviewFeedbackRepository;
import com.company.HireNova.Repository.Interviewer.InterviewRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.Notification.SenderType;
import com.company.HireNova.Service.Notification.NotificationService;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class InterviewFeedbackService {

    private final InterviewFeedbackRepository feedbackRepository;
    private final InterviewRepository interviewRepository;
    private final InterviewerRepository interviewerRepository;

    private final NotificationService notificationService;


    // Design pattern

    private final NotificationFactory notificationFactory;

    // ==========================================
    // CREATE FEEDBACK
    // ==========================================

    public InterviewFeedbackResponseDTO createFeedback(
            String email,
            InterviewFeedbackDTO dto) {

        Interviewer interviewer =
                getInterviewer(email);

        com.company.HireNova.Entity.Interviewer.Interview interview =
                interviewRepository.findById(dto.getInterviewId())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interview not found"
                                )
                        );

        // Check whether this interviewer is assigned
        checkOwnership(interview, interviewer);

        // Feedback can only be given after interview is completed
        if (interview.getStatus()
                != InterviewStatus.COMPLETED) {

            throw new RuntimeException(
                    "Feedback can only be given for completed interviews"
            );
        }

        // Only one feedback per interview
        if (feedbackRepository
                .findByInterviewInterviewId(
                        interview.getInterviewId()
                )
                .isPresent()) {

            throw new RuntimeException(
                    "Feedback already exists for this interview"
            );
        }

        InterviewFeedback feedback =
                new InterviewFeedback();

        feedback.setRating(dto.getRating());
        feedback.setTechnicalSkills(
                dto.getTechnicalSkills()
        );
        feedback.setCommunicationSkills(
                dto.getCommunicationSkills()
        );
        feedback.setComments(
                dto.getComments()
        );
        feedback.setRecommendation(
                dto.getRecommendation()
        );

        feedback.setCreatedDate(
                LocalDateTime.now()
        );

        feedback.setUpdatedDate(
                LocalDateTime.now()
        );

        feedback.setInterview(interview);

        InterviewFeedback saved =
                feedbackRepository.save(feedback);


// =========================
// NOTIFY RECRUITMENT OFFICER
// =========================

        notificationService.createNotification(
                notificationFactory.feedbackSubmittedToOfficer(
                        notificationService.getRecruitmentOfficerIdByIndustry(interview.getJobApplication().getRecruitmentRequest().getIndustry().getIndustryId()),
                        interview,
                        interviewer.getInterviewerId()));


        return convertToResponse(saved);
    }


    // ==========================================
    // READ - MY FEEDBACK
    // ==========================================

    public List<InterviewFeedbackResponseDTO> getMyFeedback(
            String email) {

        Interviewer interviewer =
                getInterviewer(email);

        return feedbackRepository
                .findByInterviewInterviewerInterviewerId(
                        interviewer.getInterviewerId()
                )
                .stream()
                .map(this::convertToResponse)
                .toList();
    }


    // ==========================================
    // READ - SINGLE FEEDBACK
    // ==========================================

    public InterviewFeedbackResponseDTO getFeedbackById(
            String email,
            Long feedbackId) {

        Interviewer interviewer =
                getInterviewer(email);

        InterviewFeedback feedback =
                feedbackRepository.findById(feedbackId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Feedback not found"
                                )
                        );

        checkFeedbackOwnership(
                feedback,
                interviewer
        );

        return convertToResponse(feedback);
    }


    // ==========================================
    // UPDATE FEEDBACK
    // ==========================================

    public InterviewFeedbackResponseDTO updateFeedback(
            String email,
            Long feedbackId,
            InterviewFeedbackDTO dto) {

        Interviewer interviewer =
                getInterviewer(email);

        InterviewFeedback feedback =
                feedbackRepository.findById(feedbackId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Feedback not found"
                                )
                        );

        checkFeedbackOwnership(
                feedback,
                interviewer
        );

        feedback.setRating(dto.getRating());

        feedback.setTechnicalSkills(
                dto.getTechnicalSkills()
        );

        feedback.setCommunicationSkills(
                dto.getCommunicationSkills()
        );

        feedback.setComments(
                dto.getComments()
        );

        feedback.setRecommendation(
                dto.getRecommendation()
        );

        feedback.setUpdatedDate(
                LocalDateTime.now()
        );

        InterviewFeedback updated =
                feedbackRepository.save(feedback);

        return convertToResponse(updated);
    }


    // ==========================================
    // DELETE FEEDBACK
    // ==========================================

    public void deleteFeedback(
            String email,
            Long feedbackId) {

        Interviewer interviewer =
                getInterviewer(email);

        InterviewFeedback feedback =
                feedbackRepository.findById(feedbackId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Feedback not found"
                                )
                        );

        checkFeedbackOwnership(
                feedback,
                interviewer
        );

        feedbackRepository.delete(feedback);
    }

    // ==========================================
// ADMIN - READ ALL FEEDBACK
// ==========================================

    public List<InterviewFeedbackResponseDTO> getAllFeedback() {

        return feedbackRepository.findAll()
                .stream()
                .map(this::convertToResponse)
                .toList();
    }


// ==========================================
// ADMIN - READ SINGLE FEEDBACK
// ==========================================

    public InterviewFeedbackResponseDTO getFeedbackByIdForAdmin(
            Long feedbackId) {

        InterviewFeedback feedback =
                feedbackRepository.findById(feedbackId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Feedback not found"
                                )
                        );

        return convertToResponse(feedback);
    }


    // ==========================================
    // GET INTERVIEWER
    // ==========================================

    private Interviewer getInterviewer(
            String email) {

        return interviewerRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Interviewer not found"
                        )
                );
    }


    // ==========================================
    // CHECK INTERVIEW OWNERSHIP
    // ==========================================

    private void checkOwnership(
            com.company.HireNova.Entity.Interviewer.Interview interview,
            Interviewer interviewer) {

        if (!interview.getInterviewer()
                .getInterviewerId()
                .equals(interviewer.getInterviewerId())) {

            throw new RuntimeException(
                    "You are not assigned to this interview"
            );
        }
    }


    // ==========================================
    // CHECK FEEDBACK OWNERSHIP
    // ==========================================

    private void checkFeedbackOwnership(
            InterviewFeedback feedback,
            Interviewer interviewer) {

        if (!feedback.getInterview()
                .getInterviewer()
                .getInterviewerId()
                .equals(interviewer.getInterviewerId())) {

            throw new RuntimeException(
                    "You are not allowed to manage this feedback"
            );
        }
    }


    // ==========================================
    // CONVERT TO RESPONSE
    // ==========================================

    private InterviewFeedbackResponseDTO convertToResponse(
            InterviewFeedback feedback) {

        com.company.HireNova.Entity.Interviewer.Interview interview =
                feedback.getInterview();

        Interviewer interviewer =
                interview.getInterviewer();

        String candidateName =
                interview.getJobApplication()
                        .getCandidate()
                        .getFirstName()
                        + " "
                        + interview.getJobApplication()
                        .getCandidate()
                        .getLastName();

        return new InterviewFeedbackResponseDTO(

                feedback.getFeedbackId(),

                interview.getInterviewId(),

                interview.getJobApplication()
                        .getCandidate()
                        .getCandidateId(),

                candidateName,

                interview.getJobApplication()
                        .getCandidate()
                        .getEmail(),

                interview.getJobApplication()
                        .getRecruitmentRequest()
                        .getJobTitle(),

                interviewer.getInterviewerId(),

                interviewer.getFirstName()
                        + " "
                        + interviewer.getLastName(),

                feedback.getRating(),

                feedback.getTechnicalSkills(),

                feedback.getCommunicationSkills(),

                feedback.getComments(),

                // Interviewer's opinion
                feedback.getRecommendation(),

                // Actual application status
                interview.getJobApplication()
                        .getStatus()
                        .name(),

                feedback.getCreatedDate(),

                feedback.getUpdatedDate()
        );
    }
}