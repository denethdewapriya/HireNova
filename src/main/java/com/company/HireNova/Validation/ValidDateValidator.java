package com.company.HireNova.Validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

public class ValidDateValidator implements ConstraintValidator<ValidDate, String> {

    private ValidDate rule;

    @Override
    public void initialize(ValidDate rule) {
        this.rule = rule;
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {

        if (value == null || value.isBlank()) {
            return true;    // use @NotBlank when the date is required
        }

        LocalDate date;
        try {
            // accepts "2026-10-31" and also "2026-10-31T00:00:00"
            date = LocalDate.parse(value.trim().length() >= 10 ? value.trim().substring(0, 10) : value.trim());
        } catch (DateTimeParseException e) {
            return fail(context, "Enter a valid date (yyyy-mm-dd)");
        }

        LocalDate today = LocalDate.now();

        if (rule.future() && !date.isAfter(today)) {
            return fail(context, "The date must be in the future");
        }
        if (rule.maxMonthsAhead() > 0 && date.isAfter(today.plusMonths(rule.maxMonthsAhead()))) {
            return fail(context, "The date can't be more than " + rule.maxMonthsAhead() + " months from today");
        }
        if (rule.minAge() > 0 && date.isAfter(today.minusYears(rule.minAge()))) {
            return fail(context, "You must be at least " + rule.minAge() + " years old");
        }
        if (rule.maxAge() > 0 && date.isBefore(today.minusYears(rule.maxAge()))) {
            return fail(context, "Please check the date of birth");
        }
        return true;
    }

    private boolean fail(ConstraintValidatorContext context, String message) {
        context.disableDefaultConstraintViolation();
        context.buildConstraintViolationWithTemplate(message).addConstraintViolation();
        return false;
    }
}