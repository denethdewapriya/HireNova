package com.company.HireNova.Service.Notification;

import com.company.HireNova.Entity.Notification.EmailVerification;
import com.company.HireNova.Repository.Notification.EmailVerificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import com.company.HireNova.DTO.Notification.VerifyOtpDTO;

import java.time.LocalDateTime;
import java.util.Random;

@Service
@RequiredArgsConstructor
public class OtpService {

    private final EmailVerificationRepository emailVerificationRepository;

    public EmailVerification generateOtp(String email) {

        String otp = String.format("%06d", new Random().nextInt(1000000));

        EmailVerification verification = new EmailVerification();

        verification.setEmail(email);
        verification.setVerificationCode(otp);
        verification.setCreatedDate(LocalDateTime.now());
        verification.setExpiryDate(LocalDateTime.now().plusMinutes(10));
        verification.setStatus("PENDING");

        return emailVerificationRepository.save(verification);
    }

    // VERIFY OTP
    public void verifyOtp(VerifyOtpDTO dto) {

        EmailVerification verification =
                emailVerificationRepository
                        .findByEmailAndVerificationCode(
                                dto.getEmail(),
                                dto.getOtp()
                        )
                        .orElseThrow(() ->
                                new RuntimeException("Invalid OTP"));

        // Check expiry
        if (LocalDateTime.now().isAfter(verification.getExpiryDate())) {

            verification.setStatus("EXPIRED");
            emailVerificationRepository.save(verification);

            throw new RuntimeException("OTP has expired");
        }

        // Check already verified
        if (verification.getStatus().equals("VERIFIED")) {
            throw new RuntimeException("OTP already verified");
        }

        // Verify OTP
        verification.setStatus("VERIFIED");
        verification.setVerifiedDate(LocalDateTime.now());

        emailVerificationRepository.save(verification);
    }

    public boolean isEmailVerified(String email) {

        return emailVerificationRepository
                .findFirstByEmailOrderByCreatedDateDesc(email)
                .map(verification ->
                        verification.getStatus().equals("VERIFIED"))
                .orElse(false);
    }

}
