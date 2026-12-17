package com.company.HireNova.DTO.Admin;

import jakarta.validation.constraints.*;
import lombok.Data;


@Data
public class IndustryRequestDTO {

    @NotBlank(message = "Industry name is required")
    @Size(min = 2, max = 60, message = "Industry name must be 2-60 characters")
    private String industryName;

    @Size(max = 500, message = "Description can be at most 500 characters")
    private String description;
}