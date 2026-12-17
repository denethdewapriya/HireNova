package com.company.HireNova.Controller.Payment;

import com.company.HireNova.DTO.Payment.CardPaymentDTO;
import com.company.HireNova.DTO.Payment.CheckoutRequestDTO;
import com.company.HireNova.DTO.Payment.PaymentResponseDTO;
import com.company.HireNova.Service.Payment.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/employers/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping
    public ResponseEntity<PaymentResponseDTO> createCheckout(
            Authentication authentication,
            @Valid @RequestBody CheckoutRequestDTO dto) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(paymentService.createCheckout(authentication.getName(), dto));
    }

    @GetMapping
    public ResponseEntity<List<PaymentResponseDTO>> myPayments(Authentication authentication) {
        return ResponseEntity.ok(paymentService.myPayments(authentication.getName()));
    }

    @GetMapping("/{reference}")
    public ResponseEntity<PaymentResponseDTO> getPayment(
            Authentication authentication,
            @PathVariable String reference) {

        return ResponseEntity.ok(paymentService.getPayment(authentication.getName(), reference));
    }

    @PostMapping("/{reference}/pay")
    public ResponseEntity<PaymentResponseDTO> pay(
            Authentication authentication,
            @PathVariable String reference,
            @Valid @RequestBody CardPaymentDTO card) {

        return ResponseEntity.ok(paymentService.pay(authentication.getName(), reference, card));
    }

    @PostMapping("/{reference}/cancel")
    public ResponseEntity<PaymentResponseDTO> cancel(
            Authentication authentication,
            @PathVariable String reference) {

        return ResponseEntity.ok(paymentService.cancel(authentication.getName(), reference));
    }
}