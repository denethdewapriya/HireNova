package com.company.HireNova.DTO.Notification;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;


@Data
public class SendVerificationDTO {

    @NotBlank(message = "Email is required")
    @Email(message = EMAIL_MSG)

    @Size(max = 120, message = "Email is too long")
    private String email;
}