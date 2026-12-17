package com.company.HireNova.Controller.Notification;

import com.company.HireNova.DTO.Notification.NotificationResponseDTO;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Service.Notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;


    // GET MY NOTIFICATIONS
    @GetMapping("/my")
    public ResponseEntity<List<NotificationResponseDTO>> getMyNotifications(
            Authentication authentication,
            @RequestParam RecipientType recipientType,
            @RequestParam Long recipientId) {

        requireOwnType(authentication, recipientType);

        return ResponseEntity.ok(
                notificationService.getMyNotifications(
                        authentication.getName(),
                        recipientType,
                        recipientId
                )
        );
    }


    // GET MY UNREAD NOTIFICATIONS
    @GetMapping("/unread")
    public ResponseEntity<List<NotificationResponseDTO>> getUnreadNotifications(
            Authentication authentication,
            @RequestParam RecipientType recipientType,
            @RequestParam Long recipientId) {

        requireOwnType(authentication, recipientType);

        return ResponseEntity.ok(
                notificationService.getUnreadNotifications(
                        authentication.getName(),
                        recipientType,
                        recipientId
                )
        );
    }


    // MARK ONE OF MY NOTIFICATIONS AS READ
    @PutMapping("/{id}/read")
    public ResponseEntity<NotificationResponseDTO> markAsRead(
            Authentication authentication,
            @PathVariable Long id) {

        return ResponseEntity.ok(
                notificationService.markAsRead(
                        authentication.getName(),
                        callerType(authentication),
                        id
                )
        );
    }


    // MARK ALL MY NOTIFICATIONS AS READ
    @PutMapping("/read-all")
    public ResponseEntity<String> markAllAsRead(
            Authentication authentication,
            @RequestParam RecipientType recipientType,
            @RequestParam Long recipientId) {

        requireOwnType(authentication, recipientType);

        int count =
                notificationService.markAllAsRead(
                        authentication.getName(),
                        recipientType,
                        recipientId
                );

        return ResponseEntity.ok(
                count + " notification(s) marked as read"
        );
    }


    // DELETE ONE OF MY NOTIFICATIONS
    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteNotification(
            Authentication authentication,
            @PathVariable Long id) {

        notificationService.deleteMyNotification(
                authentication.getName(),
                callerType(authentication),
                id
        );

        return ResponseEntity.ok(
                "Notification deleted successfully"
        );
    }


    private void requireOwnType(Authentication authentication, RecipientType requested) {

        if (callerType(authentication) != requested) {
            throw new RuntimeException("You are not authorized to access these notifications");
        }
    }

    // HELPERS
    // Which recipient type the caller is, based on the role in their JWT
    private RecipientType callerType(Authentication authentication) {

        for (GrantedAuthority authority : authentication.getAuthorities()) {
            switch (authority.getAuthority()) {
                case "ROLE_CANDIDATE":           return RecipientType.CANDIDATE;
                case "ROLE_EMPLOYER":            return RecipientType.EMPLOYER;
                case "ROLE_RECRUITMENT_OFFICER": return RecipientType.RECRUITMENT_OFFICER;
                case "ROLE_INTERVIEWER":         return RecipientType.INTERVIEWER;
                case "ROLE_MAIN_ADMIN":
                case "ROLE_SUB_ADMIN":           return RecipientType.ADMIN;
                default: break;
            }
        }
        throw new RuntimeException("You are not authorized to access these notifications");
    }
}