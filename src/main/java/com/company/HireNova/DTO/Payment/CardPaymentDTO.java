package com.company.HireNova.DTO.Payment;

import com.company.HireNova.Validation.CardExpiry;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;


@Data
public class CardPaymentDTO {

    @NotBlank(message = "Name on card is required")
    @Pattern(regexp = CARD_HOLDER, message = CARD_HOLDER_MSG)
    private String cardHolder;

    @NotBlank(message = "Card number is required")
    private String cardNumber;

    @NotBlank(message = "Expiry date is required")
    @CardExpiry
    private String expiry;

    @NotBlank(message = "CVV is required")
    @Pattern(regexp = CVV, message = CVV_MSG)
    private String cvv;
}