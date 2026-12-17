package com.company.HireNova.DTO.Admin;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class AdminResponseDTO {

    private Long adminId;
    private String firstName;
    private String lastName;
    private String email;
    private boolean active;
}