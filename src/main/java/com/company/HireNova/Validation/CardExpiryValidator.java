package com.company.HireNova.Validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.time.YearMonth;

public class CardExpiryValidator implements ConstraintValidator<CardExpiry, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {

        if (value == null || value.isBlank()) {
            return true;    // @NotBlank reports empty
        }

        String v = value.trim();
        if (!v.matches("^(0[1-9]|1[0-2])\\s?/\\s?\\d{2}$")) {
            return fail(context, "Enter the expiry date as MM/YY");
        }

        String[] parts = v.replace(" ", "").split("/");
        YearMonth expiry = YearMonth.of(2000 + Integer.parseInt(parts[1]), Integer.parseInt(parts[0]));
        YearMonth now = YearMonth.now();

        if (expiry.isBefore(now)) {
            return fail(context, "This card has expired");
        }
        if (expiry.isAfter(now.plusYears(15))) {
            return fail(context, "Please check the expiry date");
        }
        return true;
    }

    private boolean fail(ConstraintValidatorContext context, String message) {
        context.disableDefaultConstraintViolation();
        context.buildConstraintViolationWithTemplate(message).addConstraintViolation();
        return false;
    }
}