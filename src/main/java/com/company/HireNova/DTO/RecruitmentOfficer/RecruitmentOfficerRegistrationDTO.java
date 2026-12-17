package com.company.HireNova.DTO.RecruitmentOfficer;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
public class RecruitmentOfficerRegistrationDTO {

    @NotBlank(message = "First name is required")
    @Pattern(regexp = NAME, message = "First name " + NAME_MSG)
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Pattern(regexp = NAME, message = "Last name " + NAME_MSG)
    private String lastName;

    @NotBlank(message = "Email is required")
    @Email(message = EMAIL_MSG)
    private String email;

    @NotBlank(message = "Password is required")
    @Pattern(regexp = PASSWORD, message = PASSWORD_MSG)
    private String password;

    @NotBlank(message = "Please confirm your password")
    private String confirmPassword;

    @NotBlank(message = "Contact number is required")
    @Pattern(regexp = PHONE, message = PHONE_MSG)
    private String contactNumber;

    private Long industryId;
}