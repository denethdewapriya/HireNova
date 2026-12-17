package com.company.HireNova.Entity.Payment;

import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Employer.PremiumPackage;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;


@Entity
@Table(name = "payments")
@Data
@NoArgsConstructor
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long paymentId;

    @Column(nullable = false, unique = true, length = 40)
    private String reference;

    @ManyToOne(optional = false)
    @JoinColumn(name = "employer_id", nullable = false)
    private Employer employer;

    @ManyToOne(optional = false)
    @JoinColumn(name = "request_id", nullable = false)
    private RecruitmentRequest recruitmentRequest;

    @ManyToOne(optional = false)
    @JoinColumn(name = "package_id", nullable = false)
    private PremiumPackage premiumPackage;

    @Column(nullable = false, length = 100)
    private String packageName;

    @Column(nullable = false)
    private Integer durationDays;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency = "LKR";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PaymentStatus status;

    @Column(length = 20)
    private String method;

    @Column(length = 20)
    private String cardBrand;

    @Column(length = 4)
    private String cardLast4;

    @Column(length = 60)
    private String cardHolder;

    @Column(length = 255)
    private String failureReason;

    @Column(nullable = false)
    private int attempts;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    private LocalDateTime paidAt;

    private LocalDateTime premiumStart;

    private LocalDateTime premiumEnd;
}