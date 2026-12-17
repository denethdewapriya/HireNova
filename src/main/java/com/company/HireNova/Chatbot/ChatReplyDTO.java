package com.company.HireNova.Chatbot;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;


@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatReplyDTO {

    private String reply;


    private boolean matched;

    private Long faqId;

    private List<String> suggestions;

    private String linkLabel;
    private String linkUrl;
}