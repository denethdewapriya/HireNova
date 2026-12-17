package com.company.HireNova.Entity.Auth;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * One "forgot password" code. Table: password_reset_codes.
 * The code itself is never stored - only its BCrypt hash (like a password).
 */
@Entity
@Table(name = "password_reset_codes")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PasswordResetCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long resetId;

    @Column(nullable = false)
    private String email;

    /** CANDIDATE or EMPLOYER (the same email can exist in both tables) */
    @Column(nullable = false, length = 20)
    private String role;

    @Column(nullable = false)
    private String codeHash;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime expiresAt;

    /** wrong guesses so far - the code dies after MAX_ATTEMPTS */
    @Column(nullable = false)
    private int attempts;

    /** true = used, replaced by a newer code, or locked */
    @Column(nullable = false)
    private boolean used;
}