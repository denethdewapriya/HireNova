package com.company.HireNova.Repository.Auth;

import com.company.HireNova.Entity.Auth.PasswordResetCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PasswordResetCodeRepository extends JpaRepository<PasswordResetCode, Long> {

    Optional<PasswordResetCode> findFirstByEmailAndRoleAndUsedFalseOrderByCreatedAtDesc(String email, String role);

    List<PasswordResetCode> findByEmailAndRoleAndUsedFalse(String email, String role);
}