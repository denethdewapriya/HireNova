package com.company.HireNova.Chatbot;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class FaqResponseDTO {

    private Long faqId;
    private String question;
    private String answer;
    private String keywords;
    private String audience;
    private String category;
    private String linkLabel;
    private String linkUrl;
    private int sortOrder;
    private boolean active;
    private long timesAnswered;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}