package com.company.HireNova.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

@Documented
@Constraint(validatedBy = ValidInterviewValidator.class)
@Target({ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface ValidInterview {

    String message() default "Interview details are incomplete";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}