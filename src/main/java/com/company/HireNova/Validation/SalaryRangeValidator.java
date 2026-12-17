package com.company.HireNova.Validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class SalaryRangeValidator implements ConstraintValidator<SalaryRange, String> {

    private static final Pattern AMOUNT = Pattern.compile("\\d[\\d,]*(\\.\\d+)?");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {

        if (value == null || value.isBlank()) {
            return true;
        }

        List<Double> amounts = new ArrayList<>();
        Matcher m = AMOUNT.matcher(value);
        while (m.find()) {
            amounts.add(Double.parseDouble(m.group().replace(",", "")));
        }

        // "Negotiable" or a single amount is fine; two amounts must be min <= max
        return amounts.size() < 2 || amounts.get(0) <= amounts.get(1);
    }
}