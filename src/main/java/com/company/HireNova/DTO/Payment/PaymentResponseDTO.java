package com.company.HireNova.DTO.Payment;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;


@Data
public class PaymentResponseDTO {

    private String reference;
    private String status;              // PENDING, PAID, FAILED, CANCELLED
    private BigDecimal amount;
    private String currency;

    private Long packageId;
    private String packageName;
    private Integer durationDays;

    private Long requestId;
    private String jobTitle;
    private String companyName;

    private String method;
    private String cardBrand;
    private String cardLast4;
    private String cardHolder;

    private String failureReason;
    private int attempts;
    private int attemptsLeft;
    private boolean canPay;

    private LocalDateTime createdAt;
    private LocalDateTime paidAt;
    private LocalDateTime premiumStart;
    private LocalDateTime premiumEnd;

    /** true = simulated gateway (no real money) */
    private boolean testMode;
}