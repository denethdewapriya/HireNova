package com.company.HireNova.Service.Payment;

import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;


@Component
@RequiredArgsConstructor
public class PremiumExpiryJob {

    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final NotificationService notificationService;
    private final NotificationFactory notificationFactory;

    @Scheduled(fixedDelay = 10 * 60 * 1000, initialDelay = 30 * 1000)
    public void expirePremium() {

        for (RecruitmentRequest request :
                recruitmentRequestRepository.findByPremiumTrueAndPremiumEndDateBefore(LocalDateTime.now())) {

            request.setPremium(false);
            recruitmentRequestRepository.save(request);

            try {
                notificationService.createNotification(
                        notificationFactory.premiumEndedToEmployer(request));
            } catch (Exception e) {
                System.out.println("[HireNova] Premium ended for request " + request.getRequestId()
                        + " but the notification failed: " + e.getMessage());
            }
            System.out.println("[HireNova] Premium ended for request " + request.getRequestId());
        }
    }
}