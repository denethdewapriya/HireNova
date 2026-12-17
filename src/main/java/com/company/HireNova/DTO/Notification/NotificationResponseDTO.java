package com.company.HireNova.DTO.Notification;

import com.company.HireNova.Entity.Notification.*;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
public class NotificationResponseDTO {

    private Long notificationId;

    private RecipientType recipientType;

    private Long recipientId;

    private SenderType senderType;

    private Long senderId;

    private String title;

    private String message;

    private NotificationType notificationType;

    private NotificationChannel channel;

    private NotificationStatus status;

    private boolean isRead;

    private Integer retryCount;

    private LocalDateTime createdAt;

    private LocalDateTime sentAt;

    private LocalDateTime deliveredAt;

    private LocalDateTime readAt;
}
