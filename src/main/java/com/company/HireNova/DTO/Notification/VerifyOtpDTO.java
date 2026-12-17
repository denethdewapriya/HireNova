package com.company.HireNova.DTO.Notification;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
public class VerifyOtpDTO {

    @NotBlank(message = "Email is required")
    @Email(message = EMAIL_MSG)
    private String email;

    @NotBlank(message = "Please enter the verification code")
    @Pattern(regexp = OTP, message = OTP_MSG)
    private String otp;
}