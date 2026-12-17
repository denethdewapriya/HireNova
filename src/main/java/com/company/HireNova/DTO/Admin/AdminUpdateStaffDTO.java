package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminUpdateStaffDTO {

    @NotBlank(message = "First name is required")
    @Pattern(regexp = NAME, message = "First name " + NAME_MSG)
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Pattern(regexp = NAME, message = "Last name " + NAME_MSG)
    private String lastName;

    @Pattern(regexp = PHONE_OPTIONAL, message = PHONE_MSG)
    private String contactNumber;
}