package com.company.HireNova.Chatbot;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;


@Component
@RequiredArgsConstructor
public class FaqInitializer implements CommandLineRunner {

    private final FaqRepository faqRepository;

    @Override
    public void run(String... args) {
        if (faqRepository.count() > 0) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        for (FaqSeed.Seed s : FaqSeed.all()) {
            Faq f = new Faq();
            f.setQuestion(s.question());
            f.setAnswer(s.answer());
            f.setKeywords(s.keywords());
            f.setAudience(s.audience());
            f.setCategory(s.category());
            f.setLinkLabel(s.linkLabel());
            f.setLinkUrl(s.linkUrl());
            f.setSortOrder(s.sortOrder());
            f.setActive(true);
            f.setCreatedAt(now);
            f.setUpdatedAt(now);
            faqRepository.save(f);
        }
        System.out.println("[HireNova] Chatbot: " + FaqSeed.all().size() + " starter FAQs created.");
    }
}