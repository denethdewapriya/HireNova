package com.company.HireNova.DTO.Auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class ForgotPasswordDTO {

    @NotBlank(message = "Email is required")
    @Email(message = "Please provide a valid email address")
    private String email;

    @NotBlank(message = "Please choose Candidate or Employer")
    @Pattern(regexp = "CANDIDATE|EMPLOYER", message = "Please choose Candidate or Employer")
    private String role;
}