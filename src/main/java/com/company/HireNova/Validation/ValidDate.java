package com.company.HireNova.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;


@Documented
@Constraint(validatedBy = ValidDateValidator.class)
@Target({ElementType.FIELD})
@Retention(RetentionPolicy.RUNTIME)
public @interface ValidDate {

    String message() default "Enter a valid date";

    /** Date must be after today. */
    boolean future() default false;

    /** If > 0: date can't be more than this many months from today. */
    int maxMonthsAhead() default 0;

    /** If > 0: the person must be at least this old (date of birth). */
    int minAge() default 0;

    /** If > 0: the person can't be older than this (date of birth). */
    int maxAge() default 0;

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}