package com.company.HireNova.Security;

import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Entity.Admin.AdminType;
import com.company.HireNova.Repository.Admin.AdminRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.security.SecureRandom;
import java.util.Optional;

/*
 * SECURITY FIX (C4)
 * Before: every install created admin@hirenova.com with the same password written
 * in this file (and it never set adminType, which is NOT NULL, so on a fresh
 * database the insert failed).
 *
 * Now:
 *  - The first Main Admin's email/password come from secrets.properties
 *    (ADMIN_EMAIL / ADMIN_PASSWORD) or environment variables.
 *  - No password configured -> a random one is generated and printed ONCE in the console.
 *  - adminType is set to MAIN_ADMIN.
 *  - ADMIN_RESET_PASSWORD=true resets an EXISTING admin's password to ADMIN_PASSWORD
 *    (use once to replace the old default password, then set it back to false).
 */
@Configuration
@RequiredArgsConstructor
public class DataInitializer {

    private static final int MIN_PASSWORD_LENGTH = 10;

    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${hirenova.admin.email:admin@hirenova.com}")
    private String adminEmail;

    @Value("${hirenova.admin.password:}")
    private String adminPassword;

    @Value("${hirenova.admin.reset-password:false}")
    private boolean resetPassword;

    @Bean
    CommandLineRunner createDefaultAdmin() {

        return args -> {

            String email = adminEmail.trim().toLowerCase();
            String configured = adminPassword == null ? "" : adminPassword.trim();

            if (!configured.isEmpty() && configured.length() < MIN_PASSWORD_LENGTH) {
                System.out.println("[HireNova] ADMIN_PASSWORD is shorter than "
                        + MIN_PASSWORD_LENGTH + " characters - it was NOT used.");
                configured = "";
            }

            Optional<Admin> existing = adminRepository.findByEmail(email);

            // ---- Admin already exists ----
            if (existing.isPresent()) {

                Admin admin = existing.get();

                if (resetPassword) {
                    if (configured.isEmpty()) {
                        System.out.println("[HireNova] ADMIN_RESET_PASSWORD=true but no valid ADMIN_PASSWORD is set - nothing changed.");
                    } else {
                        admin.setPassword(passwordEncoder.encode(configured));
                        if (admin.getAdminType() == null) {
                            admin.setAdminType(AdminType.MAIN_ADMIN);
                        }
                        adminRepository.save(admin);
                        System.out.println("[HireNova] Password of " + email
                                + " was reset. Now set ADMIN_RESET_PASSWORD=false.");
                    }
                }
                return;
            }

            // ---- First start: create the Main Admin ----
            boolean generated = configured.isEmpty();
            String password = generated ? randomPassword() : configured;

            Admin admin = new Admin();
            admin.setFirstName("System");
            admin.setLastName("Admin");
            admin.setEmail(email);
            admin.setPassword(passwordEncoder.encode(password));
            admin.setAdminType(AdminType.MAIN_ADMIN);
            admin.setActive(true);

            adminRepository.save(admin);

            System.out.println("[HireNova] Main Admin created: " + email);
            if (generated) {
                System.out.println("==============================================================");
                System.out.println(" Generated Main Admin password (shown only once): " + password);
                System.out.println(" Save it now, or set ADMIN_PASSWORD in secrets.properties.");
                System.out.println("==============================================================");
            }
        };
    }

    private static String randomPassword() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%";
        SecureRandom random = new SecureRandom();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 16; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }
}