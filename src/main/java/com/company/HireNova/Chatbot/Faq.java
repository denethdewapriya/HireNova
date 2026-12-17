package com.company.HireNova.Chatbot;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;


@Entity
@Table(name = "chatbot_faqs")
@Data
@NoArgsConstructor
public class Faq {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long faqId;

    @Column(nullable = false, length = 200)
    private String question;

    @Column(nullable = false, length = 1500)
    private String answer;

    /** comma separated words / phrases that should lead to this answer */
    @Column(length = 500)
    private String keywords;

    @Column(nullable = false, length = 20)
    private String audience = "ALL";

    @Column(length = 40)
    private String category;

    /** optional button under the answer, e.g. "Register now" -> register.html */
    @Column(length = 60)
    private String linkLabel;

    @Column(length = 300)
    private String linkUrl;

    /** smaller number = shown earlier in the suggestion chips */
    @Column(nullable = false)
    private int sortOrder = 100;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    private long timesAnswered = 0;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;
}