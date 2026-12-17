package com.company.HireNova.Service.Auth;

import com.company.HireNova.DTO.Auth.ChangePasswordDTO;
import com.company.HireNova.DTO.Auth.ResetPasswordDTO;
import com.company.HireNova.Entity.Auth.PasswordResetCode;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Repository.Auth.PasswordResetCodeRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Service.Notification.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Optional;


@Service
@RequiredArgsConstructor
public class PasswordService {

    static final int CODE_MINUTES = 10;
    static final int MAX_ATTEMPTS = 5;
    static final int RESEND_SECONDS = 60;

    private static final String BAD_CODE = "That code is invalid or has expired. Please request a new one.";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PasswordResetCodeRepository codeRepository;
    private final CandidateRepository candidateRepository;
    private final EmployerRepository employerRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;


    // =====================================================
    // STEP 1 - send the code
    // =====================================================
    public void requestReset(String rawEmail, String role) {

        String email = clean(rawEmail);

        Optional<Account> account = findAccount(email, role);

        // unknown or deactivated e-mail: do nothing, and the caller still answers "if it exists..."
        if (account.isEmpty() || !account.get().isActive()) {
            return;
        }

        String key = email.toLowerCase();

        // one code per minute (also stops someone filling a stranger's inbox)
        Optional<PasswordResetCode> latest =
                codeRepository.findFirstByEmailAndRoleAndUsedFalseOrderByCreatedAtDesc(key, role);
        if (latest.isPresent()
                && latest.get().getCreatedAt().plusSeconds(RESEND_SECONDS).isAfter(LocalDateTime.now())) {
            return;
        }

        // the old codes stop working
        for (PasswordResetCode old : codeRepository.findByEmailAndRoleAndUsedFalse(key, role)) {
            old.setUsed(true);
            codeRepository.save(old);
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));

        PasswordResetCode row = new PasswordResetCode();
        row.setEmail(key);
        row.setRole(role);
        row.setCodeHash(passwordEncoder.encode(code));
        row.setCreatedAt(LocalDateTime.now());
        row.setExpiresAt(LocalDateTime.now().plusMinutes(CODE_MINUTES));
        row.setAttempts(0);
        row.setUsed(false);
        codeRepository.save(row);

        try {
            emailService.sendPasswordResetEmail(email, code);
        } catch (RuntimeException e) {
            // a mail problem must not tell a stranger that this account exists
            System.out.println("[HireNova] Password reset e-mail failed: " + e.getMessage());
        }
    }


    // =====================================================
    // STEP 2 - check the code, set the new password
    // =====================================================
    public void resetPassword(ResetPasswordDTO dto) {

        if (!dto.getNewPassword().equals(dto.getConfirmPassword())) {
            throw new RuntimeException("Passwords do not match");
        }

        String email = clean(dto.getEmail());
        String key = email.toLowerCase();
        String role = dto.getRole();

        PasswordResetCode row = codeRepository
                .findFirstByEmailAndRoleAndUsedFalseOrderByCreatedAtDesc(key, role)
                .orElseThrow(() -> new RuntimeException(BAD_CODE));

        if (LocalDateTime.now().isAfter(row.getExpiresAt()) || row.getAttempts() >= MAX_ATTEMPTS) {
            row.setUsed(true);
            codeRepository.save(row);
            throw new RuntimeException(BAD_CODE);
        }

        if (!passwordEncoder.matches(dto.getCode(), row.getCodeHash())) {
            row.setAttempts(row.getAttempts() + 1);
            if (row.getAttempts() >= MAX_ATTEMPTS) {
                row.setUsed(true);
            }
            codeRepository.save(row);
            throw new RuntimeException(BAD_CODE);
        }

        Account account = findAccount(email, role)
                .filter(Account::isActive)
                .orElseThrow(() -> new RuntimeException(BAD_CODE));

        account.savePassword(passwordEncoder.encode(dto.getNewPassword()));

        row.setUsed(true);
        codeRepository.save(row);

        sendChangedNotice(email);
    }


    // =====================================================
    // CHANGE PASSWORD (logged in)
    // =====================================================
    public void changePassword(String email, String role, ChangePasswordDTO dto) {

        if (!dto.getNewPassword().equals(dto.getConfirmPassword())) {
            throw new RuntimeException("Passwords do not match");
        }

        Account account = findAccount(email, role)
                .filter(Account::isActive)
                .orElseThrow(() -> new RuntimeException("Account not found"));

        if (!passwordEncoder.matches(dto.getCurrentPassword(), account.getPassword())) {
            throw new RuntimeException("Current password is incorrect");
        }

        if (dto.getNewPassword().equals(dto.getCurrentPassword())) {
            throw new RuntimeException("New password must be different from the current password");
        }

        account.savePassword(passwordEncoder.encode(dto.getNewPassword()));

        sendChangedNotice(email);
    }


    // =====================================================
    // HELPERS
    // =====================================================

    // "your password was changed" - so the owner notices if somebody else did it
    private void sendChangedNotice(String email) {
        try {
            emailService.sendPasswordChangedEmail(email);
        } catch (RuntimeException e) {
            System.out.println("[HireNova] Password changed e-mail failed: " + e.getMessage());
        }
    }

    private static String clean(String email) {
        return email == null ? "" : email.trim();
    }

    /** A candidate or an employer, seen through the same four calls. */
    private interface Account {
        String getPassword();
        boolean isActive();
        void savePassword(String encodedPassword);
    }

    private Optional<Account> findAccount(String email, String role) {

        if ("CANDIDATE".equals(role)) {
            return candidateRepository.findByEmail(email).map(c -> new Account() {
                public String getPassword() { return c.getPassword(); }
                public boolean isActive() { return c.isActive(); }
                public void savePassword(String encoded) {
                    c.setPassword(encoded);
                    candidateRepository.save(c);
                }
            });
        }

        if ("EMPLOYER".equals(role)) {
            return employerRepository.findByEmail(email).map(e -> new Account() {
                public String getPassword() { return e.getPassword(); }
                public boolean isActive() { return e.isActive(); }
                public void savePassword(String encoded) {
                    e.setPassword(encoded);
                    employerRepository.save(e);
                }
            });
        }

        return Optional.empty();
    }
}