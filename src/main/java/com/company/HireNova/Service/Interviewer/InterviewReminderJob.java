package com.company.HireNova.Service.Interviewer;

import com.company.HireNova.Entity.Interviewer.Interview;
import com.company.HireNova.Entity.Interviewer.InterviewStatus;
import com.company.HireNova.Factory.NotificationFactory;
import com.company.HireNova.Repository.Interviewer.InterviewRepository;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;


@Component
@RequiredArgsConstructor
public class InterviewReminderJob {

    private static final long HOURS_BEFORE = 24;

    private final InterviewRepository interviewRepository;
    private final NotificationService notificationService;
    private final NotificationFactory notificationFactory;

    @Scheduled(fixedDelay = 10 * 60 * 1000, initialDelay = 60 * 1000)
    public void sendReminders() {

        LocalDateTime now = LocalDateTime.now();

        for (Interview interview : interviewRepository.findDueForReminder(
                InterviewStatus.SCHEDULED, now, now.plusHours(HOURS_BEFORE))) {

            try {
                String applicationStatus = interview.getJobApplication().getStatus().name();

                if (!"WITHDRAWN".equals(applicationStatus) && !"REJECTED".equals(applicationStatus)) {
                    notificationService.createNotification(
                            notificationFactory.interviewReminderToCandidate(interview));
                    notificationService.createNotification(
                            notificationFactory.interviewReminderToInterviewer(interview));
                    System.out.println("[HireNova] Interview reminder sent for interview "
                            + interview.getInterviewId());
                }

                interview.setReminderSent(true);
                interviewRepository.save(interview);

            } catch (Exception e) {
                // leave reminderSent unset: the next run tries again
                System.out.println("[HireNova] Interview reminder failed for interview "
                        + interview.getInterviewId() + ": " + e.getMessage());
            }
        }
    }
}