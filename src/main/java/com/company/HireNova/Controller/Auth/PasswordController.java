package com.company.HireNova.Controller.Auth;

import com.company.HireNova.DTO.Auth.ChangePasswordDTO;
import com.company.HireNova.DTO.Auth.ForgotPasswordDTO;
import com.company.HireNova.DTO.Auth.ResetPasswordDTO;
import com.company.HireNova.Service.Auth.AuthRateLimiter;
import com.company.HireNova.Service.Auth.PasswordService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.Map;


@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class PasswordController {

    private static final long TEN_MINUTES = 10 * 60_000L;
    private static final long ONE_HOUR = 60 * 60_000L;

    private final PasswordService passwordService;
    private final AuthRateLimiter rateLimiter;

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@Valid @RequestBody ForgotPasswordDTO dto,
                                            HttpServletRequest request) {

        // getRemoteAddr(), not X-Forwarded-For: that header can be faked to dodge the limit
        String email = dto.getEmail().trim().toLowerCase();
        if (!rateLimiter.allow("forgot-ip:" + request.getRemoteAddr(), 5, TEN_MINUTES)
                || !rateLimiter.allow("forgot-mail:" + email, 5, ONE_HOUR)) {
            return tooMany();
        }

        passwordService.requestReset(dto.getEmail(), dto.getRole());

        // the same answer whether or not the e-mail has an account
        return ResponseEntity.ok(Map.of("message",
                "If an account exists for that email, we have sent a 6-digit code. It is valid for 10 minutes."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@Valid @RequestBody ResetPasswordDTO dto,
                                           HttpServletRequest request) {

        if (!rateLimiter.allow("reset-ip:" + request.getRemoteAddr(), 10, TEN_MINUTES)) {
            return tooMany();
        }

        passwordService.resetPassword(dto);

        return ResponseEntity.ok(Map.of("message", "Your password was changed. You can log in now."));
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(@Valid @RequestBody ChangePasswordDTO dto,
                                            Authentication authentication) {

        // the role comes from the login token, never from the request
        String role = roleOf(authentication);

        // someone holding a stolen token must not be able to guess the current password
        if (!rateLimiter.allow("change:" + authentication.getName(), 5, TEN_MINUTES)) {
            return tooMany();
        }

        passwordService.changePassword(authentication.getName(), role, dto);

        return ResponseEntity.ok(Map.of("message", "Your password was changed."));
    }


    private ResponseEntity<?> tooMany() {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(Map.of("message", "Too many attempts. Please wait a few minutes and try again."));
    }

    private String roleOf(Authentication authentication) {
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            if ("ROLE_CANDIDATE".equals(authority.getAuthority())) return "CANDIDATE";
            if ("ROLE_EMPLOYER".equals(authority.getAuthority())) return "EMPLOYER";
        }
        throw new RuntimeException("Only candidates and employers can change their password here");
    }
}