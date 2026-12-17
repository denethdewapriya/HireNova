package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminSubAdminResponseDTO {

    private Long adminId;

    private String firstName;

    private String lastName;

    private String email;

    private boolean active;

    private Long industryId;

    private String industryName;
}