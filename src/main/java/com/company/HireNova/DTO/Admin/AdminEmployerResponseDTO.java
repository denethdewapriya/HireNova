package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminEmployerResponseDTO {

    private Long employerId;

    private String email;

    private String contactNumber;

    private String companyName;

    private boolean active;
}