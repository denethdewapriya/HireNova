package com.company.HireNova.DTO.RecruitmentOfficer;

import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

import java.util.List;

@Data
public class RecommendCandidatesDTO {

    @NotEmpty(message = "Please select at least one candidate")
    @Size(max = 50, message = "You can recommend at most 50 candidates at once")
    private List<Long> applicationIds;
}