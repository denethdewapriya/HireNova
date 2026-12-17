package com.company.HireNova.Repository.Payment;

import com.company.HireNova.Entity.Payment.Payment;
import com.company.HireNova.Entity.Payment.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByReference(String reference);

    boolean existsByReference(String reference);

    List<Payment> findByEmployerEmployerIdOrderByCreatedAtDesc(Long employerId);

    List<Payment> findByRecruitmentRequestRequestIdAndStatusIn(Long requestId, Collection<PaymentStatus> statuses);

    List<Payment> findAllByOrderByCreatedAtDesc();
}