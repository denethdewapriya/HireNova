package com.company.HireNova.DTO.RecruitmentOfficer;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ApplicationReviewDTO {

    @NotBlank(message = "Status is required")
    private String status;
}
