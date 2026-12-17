package com.company.HireNova.DTO.RecruitmentOfficer;

import lombok.Data;

import java.util.List;

@Data
public class RecommendationBatchResponseDTO {

    private String message;

    private Long requestId;

    private String jobTitle;

    private Integer candidateCount;

    private List<Long> applicationIds;
}