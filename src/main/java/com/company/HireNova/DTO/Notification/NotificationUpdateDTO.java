package com.company.HireNova.DTO.Notification;

import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationStatus;
import com.company.HireNova.Entity.Notification.NotificationType;

import lombok.Data;

@Data
public class NotificationUpdateDTO {

    private String title;

    private String message;

    private NotificationType notificationType;

    private NotificationChannel channel;

    private NotificationStatus status;
}