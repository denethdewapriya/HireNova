package com.company.HireNova.Chatbot;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * A question the chatbot could not answer. The Main Admin reads this list and adds a
 * FAQ for the common ones, so the bot gets better over time.
 * Only unanswered questions are saved (never normal chats), and e-mails / long numbers
 * are masked first.
 */
@Entity
@Table(name = "chatbot_unanswered")
@Data
@NoArgsConstructor
public class UnansweredQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 300)
    private String question;

    @Column(nullable = false, length = 300)
    private String normalized;


    @Column(nullable = false, length = 20)
    private String audience;

    @Column(nullable = false)
    private int timesAsked = 1;

    @Column(nullable = false)
    private boolean handled = false;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime lastAskedAt;
}