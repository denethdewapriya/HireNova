package com.company.HireNova.Service.Payment;

import com.company.HireNova.DTO.Payment.CardPaymentDTO;

import java.math.BigDecimal;


public interface PaymentGateway {


    PaymentResult charge(String reference, BigDecimal amount, String currency, CardPaymentDTO card);


    boolean isTestMode();


    record PaymentResult(boolean success, String message, String cardBrand, String cardLast4) { }
}