package com.company.HireNova.Service.Payment;

import com.company.HireNova.DTO.Payment.CardPaymentDTO;
import com.company.HireNova.DTO.Payment.CheckoutRequestDTO;
import com.company.HireNova.DTO.Payment.PaymentResponseDTO;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Employer.PremiumPackage;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Employer.RequestStatus;
import com.company.HireNova.Entity.Payment.Payment;
import com.company.HireNova.Entity.Payment.PaymentStatus;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Employer.PremiumPackageRepository;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Repository.Payment.PaymentRepository;
import com.company.HireNova.Service.Employer.RecruitmentRequestService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PaymentService {

    public static final int MAX_ATTEMPTS = 5;

    private final PaymentRepository paymentRepository;
    private final EmployerRepository employerRepository;
    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final PremiumPackageRepository premiumPackageRepository;
    private final RecruitmentRequestService recruitmentRequestService;

    // Strategy: the way of charging a card (now the simulated gateway)
    private final PaymentGateway paymentGateway;

    private static final SecureRandom RANDOM = new SecureRandom();


    // =====================================================
    // 1. CREATE CHECKOUT
    // =====================================================
    @Transactional
    public PaymentResponseDTO createCheckout(String email, CheckoutRequestDTO dto) {

        Employer employer = employerByEmail(email);

        RecruitmentRequest request = recruitmentRequestRepository.findById(dto.getRequestId())
                .orElseThrow(() -> new RuntimeException("Recruitment request not found"));

        checkCanBuyPremium(employer, request);

        PremiumPackage premiumPackage = premiumPackageRepository.findById(dto.getPackageId())
                .orElseThrow(() -> new RuntimeException("Premium package not found"));

        if (!premiumPackage.isActive()) {
            throw new RuntimeException("This Premium package is not available any more. Please choose another one.");
        }

        // Only one open checkout per request: older unpaid ones are cancelled
        for (Payment old : paymentRepository.findByRecruitmentRequestRequestIdAndStatusIn(
                request.getRequestId(), EnumSet.of(PaymentStatus.PENDING, PaymentStatus.FAILED))) {
            old.setStatus(PaymentStatus.CANCELLED);
            old.setUpdatedAt(LocalDateTime.now());
            paymentRepository.save(old);
        }

        Payment payment = new Payment();
        payment.setReference(newReference());
        payment.setEmployer(employer);
        payment.setRecruitmentRequest(request);
        payment.setPremiumPackage(premiumPackage);
        payment.setPackageName(premiumPackage.getPackageName());
        payment.setDurationDays(premiumPackage.getDurationDays());
        // price from the database, never from the browser
        payment.setAmount(BigDecimal.valueOf(premiumPackage.getPrice()).setScale(2, RoundingMode.HALF_UP));
        payment.setCurrency("LKR");
        payment.setStatus(PaymentStatus.PENDING);
        payment.setMethod("CARD");
        payment.setAttempts(0);
        payment.setCreatedAt(LocalDateTime.now());

        return toDTO(paymentRepository.save(payment));
    }


    // =====================================================
    // 2. PAY
    // =====================================================
    @Transactional
    public PaymentResponseDTO pay(String email, String reference, CardPaymentDTO card) {

        Payment payment = ownedPayment(email, reference);

        // Paying twice (double click, refresh) never charges twice
        if (payment.getStatus() == PaymentStatus.PAID) {
            return toDTO(payment);
        }
        if (payment.getStatus() == PaymentStatus.CANCELLED) {
            throw new RuntimeException("This checkout was cancelled. Please start again from your recruitment request.");
        }
        if (payment.getAttempts() >= MAX_ATTEMPTS) {
            throw new RuntimeException("Too many failed attempts for this checkout. Please start a new one.");
        }

        // The request may have changed since the checkout was created
        checkCanBuyPremium(payment.getEmployer(), payment.getRecruitmentRequest());

        PaymentGateway.PaymentResult result = paymentGateway.charge(
                payment.getReference(), payment.getAmount(), payment.getCurrency(), card);

        payment.setAttempts(payment.getAttempts() + 1);
        payment.setCardBrand(result.cardBrand());
        payment.setCardLast4(result.cardLast4());
        payment.setCardHolder(card.getCardHolder().trim());
        payment.setUpdatedAt(LocalDateTime.now());

        if (!result.success()) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(result.message());
            return toDTO(paymentRepository.save(payment));
        }

        // ---- success: mark PAID, then switch Premium on ----
        payment.setStatus(PaymentStatus.PAID);
        payment.setFailureReason(null);
        payment.setPaidAt(LocalDateTime.now());
        Payment saved = paymentRepository.save(payment);

        RecruitmentRequest request = recruitmentRequestService.activatePremium(
                saved.getRecruitmentRequest(), saved.getPremiumPackage(), saved);

        saved.setPremiumStart(request.getPremiumStartDate());
        saved.setPremiumEnd(request.getPremiumEndDate());

        return toDTO(paymentRepository.save(saved));
    }


    // =====================================================
    // 3. READ / CANCEL
    // =====================================================
    public PaymentResponseDTO getPayment(String email, String reference) {
        return toDTO(ownedPayment(email, reference));
    }

    public List<PaymentResponseDTO> myPayments(String email) {
        Employer employer = employerByEmail(email);
        return paymentRepository.findByEmployerEmployerIdOrderByCreatedAtDesc(employer.getEmployerId())
                .stream().map(this::toDTO).toList();
    }

    @Transactional
    public PaymentResponseDTO cancel(String email, String reference) {
        Payment payment = ownedPayment(email, reference);
        if (payment.getStatus() == PaymentStatus.PENDING || payment.getStatus() == PaymentStatus.FAILED) {
            payment.setStatus(PaymentStatus.CANCELLED);
            payment.setUpdatedAt(LocalDateTime.now());
            paymentRepository.save(payment);
        }
        return toDTO(payment);
    }

    /** All payments (Main Admin). */
    public List<PaymentResponseDTO> allPayments() {
        return paymentRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toDTO).toList();
    }


    // =====================================================
    // RULES
    // =====================================================

    /** Same employer, approved request, not already Premium. */
    private void checkCanBuyPremium(Employer employer, RecruitmentRequest request) {

        if (!request.getEmployer().getEmployerId().equals(employer.getEmployerId())) {
            throw new RuntimeException("You can only buy Premium for your own recruitment requests");
        }
        if (request.getStatus() != RequestStatus.APPROVED) {
            throw new RuntimeException("Premium is available only after the recruitment request is approved.");
        }
        if (request.isPremium() && request.getPremiumEndDate() != null
                && request.getPremiumEndDate().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("This recruitment request is already Premium until "
                    + request.getPremiumEndDate().format(DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a")) + ".");
        }
    }

    private Payment ownedPayment(String email, String reference) {
        Employer employer = employerByEmail(email);
        Payment payment = paymentRepository.findByReference(reference)
                .orElseThrow(() -> new RuntimeException("Payment not found"));
        if (!payment.getEmployer().getEmployerId().equals(employer.getEmployerId())) {
            throw new RuntimeException("Payment not found");    // don't reveal other employers' payments
        }
        return payment;
    }

    private Employer employerByEmail(String email) {
        return employerRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Employer not found"));
    }

    /** e.g. HN-261002-7KQ4XZ (date + 6 random characters, no 0/O/1/I to avoid confusion) */
    private String newReference() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        String reference;
        do {
            StringBuilder sb = new StringBuilder("HN-")
                    .append(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMdd")))
                    .append('-');
            for (int i = 0; i < 6; i++) {
                sb.append(chars.charAt(RANDOM.nextInt(chars.length())));
            }
            reference = sb.toString();
        } while (paymentRepository.existsByReference(reference));
        return reference;
    }

    private PaymentResponseDTO toDTO(Payment p) {
        PaymentResponseDTO dto = new PaymentResponseDTO();
        dto.setReference(p.getReference());
        dto.setStatus(p.getStatus().name());
        dto.setAmount(p.getAmount());
        dto.setCurrency(p.getCurrency());
        dto.setPackageId(p.getPremiumPackage() != null ? p.getPremiumPackage().getPackageId() : null);
        dto.setPackageName(p.getPackageName());
        dto.setDurationDays(p.getDurationDays());
        dto.setRequestId(p.getRecruitmentRequest().getRequestId());
        dto.setJobTitle(p.getRecruitmentRequest().getJobTitle());
        Employer e = p.getEmployer();
        dto.setCompanyName(e.getCompanyProfile() != null ? e.getCompanyProfile().getCompanyName() : e.getEmail());
        dto.setMethod(p.getMethod());
        dto.setCardBrand(p.getCardBrand());
        dto.setCardLast4(p.getCardLast4());
        dto.setCardHolder(p.getCardHolder());
        dto.setFailureReason(p.getFailureReason());
        dto.setAttempts(p.getAttempts());
        dto.setAttemptsLeft(Math.max(0, MAX_ATTEMPTS - p.getAttempts()));
        dto.setCanPay((p.getStatus() == PaymentStatus.PENDING || p.getStatus() == PaymentStatus.FAILED)
                && p.getAttempts() < MAX_ATTEMPTS);
        dto.setCreatedAt(p.getCreatedAt());
        dto.setPaidAt(p.getPaidAt());
        dto.setPremiumStart(p.getPremiumStart());
        dto.setPremiumEnd(p.getPremiumEnd());
        dto.setTestMode(paymentGateway.isTestMode());
        return dto;
    }
}