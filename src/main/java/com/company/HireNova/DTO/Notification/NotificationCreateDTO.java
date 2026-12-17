package com.company.HireNova.DTO.Notification;

import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.Notification.SenderType;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class NotificationCreateDTO {

    @NotNull
    private RecipientType recipientType;

    @NotNull
    private Long recipientId;

    private SenderType senderType;

    private Long senderId;

    @NotBlank
    private String title;

    @NotBlank
    private String message;

    @NotNull
    private NotificationType notificationType;

    @NotNull
    private NotificationChannel channel;

    // Optional: richer content for the EMAIL only (details box, button, subject).
    // Not saved in the database; the bell shows title + message as before.
    private NotificationEmail emailContent;
}