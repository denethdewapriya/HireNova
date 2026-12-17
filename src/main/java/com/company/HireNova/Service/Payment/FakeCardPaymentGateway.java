package com.company.HireNova.Service.Payment;

import com.company.HireNova.DTO.Payment.CardPaymentDTO;
import com.company.HireNova.Validation.CardNumberValidator;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;


@Component
public class FakeCardPaymentGateway implements PaymentGateway {

    public static final String SUCCESS_VISA = "4242424242424242";
    public static final String SUCCESS_MASTERCARD = "5555555555554444";
    public static final String DECLINED = "4000000000000002";
    public static final String INSUFFICIENT_FUNDS = "4000000000009995";

    @Override
    public PaymentResult charge(String reference, BigDecimal amount, String currency, CardPaymentDTO card) {

        String number = CardNumberValidator.digitsOnly(card.getCardNumber());
        String brand = brandOf(number);
        String last4 = number.length() >= 4 ? number.substring(number.length() - 4) : number;

        // American Express uses a 4-digit CVV, other cards 3 digits
        int cvvLength = card.getCvv() == null ? 0 : card.getCvv().trim().length();
        if (("AMEX".equals(brand) && cvvLength != 4) || (!"AMEX".equals(brand) && cvvLength != 3)) {
            return new PaymentResult(false, "The CVV doesn't match this card.", brand, last4);
        }

        switch (number) {
            case SUCCESS_VISA:
            case SUCCESS_MASTERCARD:
                return new PaymentResult(true, "Payment approved", brand, last4);
            case DECLINED:
                return new PaymentResult(false, "Your card was declined. Please use another card.", brand, last4);
            case INSUFFICIENT_FUNDS:
                return new PaymentResult(false, "Insufficient funds. Please use another card.", brand, last4);
            default:
                return new PaymentResult(false,
                        "Test mode: please use one of the test cards shown on the checkout page.", brand, last4);
        }
    }

    @Override
    public boolean isTestMode() {
        return true;
    }

    /** Card network from the first digits. */
    public static String brandOf(String number) {
        if (number == null || number.isEmpty()) return "CARD";
        if (number.startsWith("4")) return "VISA";
        if (number.matches("^(5[1-5]|2(2[2-9]|[3-6]\\d|7[01]|720)).*")) return "MASTERCARD";
        if (number.matches("^3[47].*")) return "AMEX";
        return "CARD";
    }
}