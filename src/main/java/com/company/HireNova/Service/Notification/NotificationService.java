package com.company.HireNova.Service.Notification;

import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.DTO.Notification.NotificationResponseDTO;
import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Entity.Notification.Notification;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationStatus;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import com.company.HireNova.Repository.Admin.AdminRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.Notification.NotificationRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    private final EmailService emailService;

    private final EmployerRepository employerRepository;
    private final CandidateRepository candidateRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final InterviewerRepository interviewerRepository;
    private final AdminRepository adminRepository;


    // =========================
    // CREATE NOTIFICATION
    // =========================
    public NotificationResponseDTO createNotification(
            NotificationCreateDTO dto) {

        // No recipient (for example an industry without an active officer):
        // nothing to send, and the action that triggered it must not fail.
        if (dto == null || dto.getRecipientId() == null) {
            return null;
        }

        Notification notification = new Notification();

        notification.setRecipientType(dto.getRecipientType());
        notification.setRecipientId(dto.getRecipientId());

        notification.setSenderType(dto.getSenderType());
        notification.setSenderId(dto.getSenderId());

        notification.setTitle(dto.getTitle());
        notification.setMessage(dto.getMessage());

        notification.setNotificationType(dto.getNotificationType());
        notification.setChannel(dto.getChannel());

        notification.setStatus(NotificationStatus.PENDING);
        notification.setRead(false);
        notification.setRetryCount(0);
//        notification.setCreatedAt(LocalDateTime.now());

        LocalDateTime now = LocalDateTime.now();

        notification.setCreatedAt(now);
        notification.setSentAt(now);

        if (notification.getChannel() == NotificationChannel.IN_APP) {
            notification.setDeliveredAt(now);
        }

        Notification saved =
                notificationRepository.save(notification);


        // =========================
        // SEND EMAIL
        // =========================
        if (saved.getChannel() == NotificationChannel.EMAIL ||
                saved.getChannel() == NotificationChannel.BOTH) {

            try {

                String recipientEmail =
                        getRecipientEmail(
                                saved.getRecipientType(),
                                saved.getRecipientId()
                        );

                // Branded HTML email: the type picks the badge colour,
                // the recipient type picks the login page for the button
                emailService.sendNotificationEmail(
                        recipientEmail,
                        saved.getTitle(),
                        saved.getMessage(),
                        saved.getNotificationType(),
                        saved.getRecipientType(),
                        getRecipientName(
                                saved.getRecipientType(),
                                saved.getRecipientId()),
                        dto.getEmailContent()   // rich email content from NotificationFactory (may be null)
                );

                saved.setStatus(
                        NotificationStatus.DELIVERED);

                saved.setSentAt(
                        LocalDateTime.now());

                saved.setDeliveredAt(
                        LocalDateTime.now());

                saved =
                        notificationRepository.save(saved);

            } catch (Exception e) {

                saved.setStatus(
                        NotificationStatus.FAILED);

                saved.setRetryCount(
                        saved.getRetryCount() + 1);

                notificationRepository.save(saved);

                System.out.println(
                        "Notification email failed: "
                                + e.getMessage()
                );
            }
        }

        return mapToResponse(saved);
    }


    // =========================
    // GET ALL NOTIFICATIONS
    // =========================
    public List<NotificationResponseDTO> getAllNotifications() {

        return notificationRepository.findAll()
                .stream()
                .map(this::mapToResponse)
                .toList();
    }


    // =========================
    // GET NOTIFICATION BY ID
    // =========================
    public NotificationResponseDTO getNotificationById(Long id) {

        Notification notification =
                notificationRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Notification not found"));

        return mapToResponse(notification);
    }


    // =========================
    // GET USER NOTIFICATIONS
    // =========================
    public List<NotificationResponseDTO> getMyNotifications(
            String email,
            RecipientType recipientType,
            Long recipientId) {

        validateRecipientOwnership(
                email,
                recipientType,
                recipientId
        );

        return notificationRepository
                .findByRecipientTypeAndRecipientId(
                        recipientType,
                        recipientId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    private void validateRecipientOwnership(
            String email,
            RecipientType recipientType,
            Long recipientId) {

        switch (recipientType) {

            case CANDIDATE:

                Candidate candidate = candidateRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException("Candidate not found"));

                if (!candidate.getEmail().equalsIgnoreCase(email)) {
                    throw new RuntimeException(
                            "You are not authorized to access these notifications"
                    );
                }
                break;


            case EMPLOYER:

                Employer employer = employerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException("Employer not found"));

                if (!employer.getEmail().equalsIgnoreCase(email)) {
                    throw new RuntimeException(
                            "You are not authorized to access these notifications"
                    );
                }
                break;


            case RECRUITMENT_OFFICER:

                RecruitmentOfficer officer = recruitmentOfficerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"
                                ));

                if (!officer.getEmail().equalsIgnoreCase(email)) {
                    throw new RuntimeException(
                            "You are not authorized to access these notifications"
                    );
                }
                break;


            case INTERVIEWER:

                Interviewer interviewer = interviewerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException("Interviewer not found"));

                if (!interviewer.getEmail().equalsIgnoreCase(email)) {
                    throw new RuntimeException(
                            "You are not authorized to access these notifications"
                    );
                }
                break;


            case ADMIN:

                Admin admin = adminRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException("Admin not found"));

                if (!admin.getEmail().equalsIgnoreCase(email)) {
                    throw new RuntimeException(
                            "You are not authorized to access these notifications"
                    );
                }
                break;


            default:
                throw new RuntimeException(
                        "Unsupported recipient type"
                );
        }
    }


    // =========================
    // GET UNREAD NOTIFICATIONS
    // =========================
    public List<NotificationResponseDTO> getUnreadNotifications(
            String email,
            RecipientType recipientType,
            Long recipientId) {

        validateRecipientOwnership(
                email,
                recipientType,
                recipientId
        );

        return notificationRepository
                .findByRecipientTypeAndRecipientIdAndIsRead(
                        recipientType,
                        recipientId,
                        false)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }


    // =========================
    // MARK AS READ (owner only)
    // =========================
    // callerType = the recipient type that matches the caller's login role
    // (the controller works it out from the JWT), so an employer can't touch a
    // candidate's notification even if both accounts use the same email.
    public NotificationResponseDTO markAsRead(
            String email,
            RecipientType callerType,
            Long id) {

        Notification notification = findOwnedNotification(email, callerType, id);

        notification.setRead(true);
        notification.setStatus(NotificationStatus.READ);
        notification.setReadAt(LocalDateTime.now());

        Notification updated =
                notificationRepository.save(notification);

        return mapToResponse(updated);
    }


    // =========================
    // DELETE MY NOTIFICATION (owner only)
    // =========================
    public void deleteMyNotification(
            String email,
            RecipientType callerType,
            Long id) {

        Notification notification = findOwnedNotification(email, callerType, id);

        notificationRepository.delete(notification);
    }


    // Removes every notification of an account (used when staff are deleted for good)
    public void deleteAllForRecipient(
            RecipientType recipientType,
            Long recipientId) {

        notificationRepository.deleteAll(
                notificationRepository.findByRecipientTypeAndRecipientId(
                        recipientType,
                        recipientId
                )
        );
    }


    // Loads a notification and makes sure it belongs to the caller
    private Notification findOwnedNotification(
            String email,
            RecipientType callerType,
            Long id) {

        Notification notification =
                notificationRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Notification not found"));

        if (notification.getRecipientType() != callerType) {
            throw new RuntimeException(
                    "You are not authorized to access this notification");
        }

        validateRecipientOwnership(
                email,
                notification.getRecipientType(),
                notification.getRecipientId()
        );

        return notification;
    }


    // =========================
    // MARK ALL AS READ
    // =========================
    public int markAllAsRead(
            String email,
            RecipientType recipientType,
            Long recipientId) {

        validateRecipientOwnership(
                email,
                recipientType,
                recipientId
        );

        List<Notification> notifications =
                notificationRepository
                        .findByRecipientTypeAndRecipientIdAndIsRead(
                                recipientType,
                                recipientId,
                                false);

        for (Notification notification : notifications) {

            notification.setRead(true);
            notification.setStatus(NotificationStatus.READ);
            notification.setReadAt(LocalDateTime.now());
        }

        notificationRepository.saveAll(notifications);

        return notifications.size();
    }


    // =========================
    // SEND NOTIFICATION
    // =========================
    public NotificationResponseDTO sendNotification(Long id) {

        Notification notification =
                notificationRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Notification not found"));

        try {

            String recipientEmail =
                    getRecipientEmail(
                            notification.getRecipientType(),
                            notification.getRecipientId()
                    );

            emailService.sendNotificationEmail(
                    recipientEmail,
                    notification.getTitle(),
                    notification.getMessage()
            );

            notification.setStatus(
                    NotificationStatus.DELIVERED);

            notification.setSentAt(
                    LocalDateTime.now());

            notification.setDeliveredAt(
                    LocalDateTime.now());

            Notification updated =
                    notificationRepository.save(notification);

            return mapToResponse(updated);

        } catch (Exception e) {

            notification.setStatus(
                    NotificationStatus.FAILED);

            notification.setRetryCount(
                    notification.getRetryCount() + 1);

            notificationRepository.save(notification);

            throw new RuntimeException(
                    "Notification sending failed: "
                            + e.getMessage());
        }
    }


    // =========================
    // RETRY NOTIFICATION
    // =========================
    public NotificationResponseDTO retryNotification(Long id) {

        Notification notification =
                notificationRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Notification not found"));

        if (notification.getStatus()
                != NotificationStatus.FAILED) {

            throw new RuntimeException(
                    "Only failed notifications can be retried");
        }

        notification.setRetryCount(
                notification.getRetryCount() + 1);

        notification.setStatus(
                NotificationStatus.PENDING);

        Notification updated =
                notificationRepository.save(notification);

        return mapToResponse(updated);
    }


    // =========================
    // GET RECIPIENT EMAIL
    // =========================
    private String getRecipientEmail(
            RecipientType recipientType,
            Long recipientId) {

        switch (recipientType) {

            case EMPLOYER:

                return employerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Employer not found"))
                        .getEmail();


            case CANDIDATE:

                return candidateRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate not found"))
                        .getEmail();


            case RECRUITMENT_OFFICER:

                return recruitmentOfficerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Recruitment Officer not found"))
                        .getEmail();


            case INTERVIEWER:

                return interviewerRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Interviewer not found"))
                        .getEmail();


            case ADMIN:

                return adminRepository
                        .findById(recipientId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Admin not found"))
                        .getEmail();


            default:

                throw new RuntimeException(
                        "Unsupported recipient type");
        }
    }


    // =========================
    // GET RECIPIENT NAME (for the email greeting)
    // =========================
    // First name for people, company name for employers.
    // Returns null if not found, so the email just says "Hello,".
    private String getRecipientName(
            RecipientType recipientType,
            Long recipientId) {

        try {
            switch (recipientType) {

                case CANDIDATE:
                    return candidateRepository.findById(recipientId)
                            .map(Candidate::getFirstName).orElse(null);

                case EMPLOYER:
                    return employerRepository.findById(recipientId)
                            .map(e -> e.getCompanyProfile() != null
                                    ? e.getCompanyProfile().getCompanyName()
                                    : null)
                            .orElse(null);

                case RECRUITMENT_OFFICER:
                    return recruitmentOfficerRepository.findById(recipientId)
                            .map(RecruitmentOfficer::getFirstName).orElse(null);

                case INTERVIEWER:
                    return interviewerRepository.findById(recipientId)
                            .map(Interviewer::getFirstName).orElse(null);

                case ADMIN:
                    return adminRepository.findById(recipientId)
                            .map(Admin::getFirstName).orElse(null);

                default:
                    return null;
            }
        } catch (Exception e) {
            return null;
        }
    }


    // =========================
    // MAPPER
    // =========================
    private NotificationResponseDTO mapToResponse(
            Notification notification) {

        return new NotificationResponseDTO(

                notification.getNotificationId(),

                notification.getRecipientType(),
                notification.getRecipientId(),

                notification.getSenderType(),
                notification.getSenderId(),

                notification.getTitle(),
                notification.getMessage(),

                notification.getNotificationType(),
                notification.getChannel(),

                notification.getStatus(),

                notification.isRead(),

                notification.getRetryCount(),

                notification.getCreatedAt(),

                notification.getSentAt(),
                notification.getDeliveredAt(),
                notification.getReadAt()
        );
    }


    // =========================
    // GET RECRUITMENT OFFICER BY INDUSTRY
    // =========================
    // Returns null when the industry has no active officer. Before, this threw an
    // exception AFTER the request / application was already saved, so the user saw
    // an error for something that had worked. createNotification() now skips a
    // notification that has no recipient, so the main action always succeeds.
    public Long getRecruitmentOfficerIdByIndustry(Long industryId) {

        return recruitmentOfficerRepository
                .findByIndustry_IndustryId(industryId)
                .stream()
                .filter(RecruitmentOfficer::isActive)
                .findFirst()
                .map(RecruitmentOfficer::getOfficerId)
                .orElseGet(() -> {
                    System.out.println("[HireNova] No active Recruitment Officer for industry "
                            + industryId + " - officer notification skipped.");
                    return null;
                });
    }
}