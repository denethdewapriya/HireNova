package com.company.HireNova.Chatbot;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;


@Data
public class ChatRequestDTO {

    @NotBlank(message = "Please type a question")
    @Size(max = 300, message = "Please keep your question under 300 characters")
    private String message;
}