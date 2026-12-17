package com.company.HireNova.Repository.Notification;

import com.company.HireNova.Entity.Notification.Notification;
import com.company.HireNova.Entity.Notification.NotificationStatus;
import com.company.HireNova.Entity.Notification.RecipientType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository
        extends JpaRepository<Notification, Long> {

    List<Notification> findByRecipientTypeAndRecipientId(
            RecipientType recipientType,
            Long recipientId
    );

    List<Notification> findByRecipientTypeAndRecipientIdAndIsRead(
            RecipientType recipientType,
            Long recipientId,
            boolean isRead
    );

    List<Notification> findByStatus(NotificationStatus status);
}
