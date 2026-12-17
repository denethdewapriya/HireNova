package com.company.HireNova.Repository.Notification;

import com.company.HireNova.Entity.Notification.EmailVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailVerificationRepository
        extends JpaRepository<EmailVerification, Long> {

    Optional<EmailVerification> findByVerificationCode(String verificationCode);

    Optional<EmailVerification> findByEmailAndVerificationCode(
            String email,
            String verificationCode
    );

    Optional<EmailVerification> findFirstByEmailOrderByCreatedDateDesc(
            String email
    );
}