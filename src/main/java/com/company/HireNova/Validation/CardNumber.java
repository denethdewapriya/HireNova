package com.company.HireNova.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;


@Documented
@Constraint(validatedBy = CardNumberValidator.class)
@Target({ElementType.FIELD})
@Retention(RetentionPolicy.RUNTIME)
public @interface CardNumber {

    String message() default "Enter a valid card number";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}