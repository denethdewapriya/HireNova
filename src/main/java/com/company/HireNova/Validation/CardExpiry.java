package com.company.HireNova.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;


@Documented
@Constraint(validatedBy = CardExpiryValidator.class)
@Target({ElementType.FIELD})
@Retention(RetentionPolicy.RUNTIME)
public @interface CardExpiry {

    String message() default "Enter the expiry date as MM/YY";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}