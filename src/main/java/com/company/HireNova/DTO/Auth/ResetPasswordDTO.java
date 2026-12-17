package com.company.HireNova.DTO.Auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ResetPasswordDTO {

    @NotBlank(message = "Email is required")
    @Email(message = "Please provide a valid email address")
    private String email;

    @NotBlank(message = "Please choose Candidate or Employer")
    @Pattern(regexp = "CANDIDATE|EMPLOYER", message = "Please choose Candidate or Employer")
    private String role;

    @NotBlank(message = "Enter the 6-digit code")
    @Pattern(regexp = "\\d{6}", message = "The code is 6 digits")
    private String code;

    @NotBlank(message = "New password is required")
    @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters")
    private String newPassword;

    @NotBlank(message = "Confirm password is required")
    private String confirmPassword;
}