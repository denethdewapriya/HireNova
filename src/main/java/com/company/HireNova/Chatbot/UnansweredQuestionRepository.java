package com.company.HireNova.Chatbot;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UnansweredQuestionRepository extends JpaRepository<UnansweredQuestion, Long> {

    Optional<UnansweredQuestion> findByNormalizedAndHandledFalse(String normalized);

    List<UnansweredQuestion> findAllByOrderByHandledAscLastAskedAtDesc();
}