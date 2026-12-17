package com.company.HireNova.DTO.Payment;

import jakarta.validation.constraints.NotNull;
import lombok.Data;


@Data
public class CheckoutRequestDTO {

    @NotNull(message = "Please choose a recruitment request")
    private Long requestId;

    @NotNull(message = "Please choose a Premium package")
    private Long packageId;
}