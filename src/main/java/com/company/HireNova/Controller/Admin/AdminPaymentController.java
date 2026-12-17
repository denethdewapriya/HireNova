package com.company.HireNova.Controller.Admin;

import com.company.HireNova.DTO.Payment.PaymentResponseDTO;
import com.company.HireNova.Service.Payment.PaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;


@RestController
@RequestMapping("/api/admin/payments")
@RequiredArgsConstructor
public class AdminPaymentController {

    private final PaymentService paymentService;

    @GetMapping
    public ResponseEntity<List<PaymentResponseDTO>> allPayments() {
        return ResponseEntity.ok(paymentService.allPayments());
    }
}