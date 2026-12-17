package com.company.HireNova.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;


@Documented
@Constraint(validatedBy = SalaryRangeValidator.class)
@Target({ElementType.FIELD})
@Retention(RetentionPolicy.RUNTIME)
public @interface SalaryRange {

    String message() default "The minimum salary can't be higher than the maximum";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}