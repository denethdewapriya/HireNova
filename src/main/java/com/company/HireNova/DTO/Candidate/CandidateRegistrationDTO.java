package com.company.HireNova.DTO.Candidate;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
public class CandidateRegistrationDTO {

    @NotBlank(message = "First name is required")
    @Pattern(regexp = NAME, message = "First name " + NAME_MSG)
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Pattern(regexp = NAME, message = "Last name " + NAME_MSG)
    private String lastName;

    @NotBlank(message = "Email is required")
    @Email(message = EMAIL_MSG)
    @Size(max = 120, message = "Email is too long")
    private String email;

    @NotBlank(message = "Password is required")
    @Pattern(regexp = PASSWORD, message = PASSWORD_MSG)
    private String password;

    @NotBlank(message = "Please confirm your password")
    private String confirmPassword;

    @NotBlank(message = "Contact number is required")
    @Pattern(regexp = PHONE, message = PHONE_MSG)
    private String contactNumber;

    @NotBlank(message = "NIC is required")
    @Pattern(regexp = NIC, message = NIC_MSG)
    private String nic;

    @NotNull(message = "Please select your industry")
    private Long industryId;
}