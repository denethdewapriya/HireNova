package com.company.HireNova.Chatbot;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class UnansweredResponseDTO {

    private Long id;
    private String question;
    private String audience;
    private int timesAsked;
    private boolean handled;
    private LocalDateTime createdAt;
    private LocalDateTime lastAskedAt;
}