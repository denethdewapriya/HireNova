package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminCreateStaffDTO {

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

    // optional
    @Pattern(regexp = PHONE_OPTIONAL, message = PHONE_MSG)
    private String contactNumber;
}