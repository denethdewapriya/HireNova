package com.company.HireNova.Validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class CardNumberValidator implements ConstraintValidator<CardNumber, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true;    // @NotBlank reports empty
        }
        String digits = digitsOnly(value);
        return value.matches("[\\d\\s-]+")
                && digits.length() >= 13 && digits.length() <= 19
                && luhn(digits);
    }

    public static String digitsOnly(String value) {
        return value == null ? "" : value.replaceAll("[\\s-]", "");
    }

    /**
     * Luhn check (used by all card networks to catch typing mistakes):
     * from the right, double every second digit (minus 9 if > 9); the total must end in 0.
     */
    public static boolean luhn(String digits) {
        int sum = 0;
        boolean doubleIt = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int d = digits.charAt(i) - '0';
            if (doubleIt) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
            doubleIt = !doubleIt;
        }
        return sum % 10 == 0;
    }
}