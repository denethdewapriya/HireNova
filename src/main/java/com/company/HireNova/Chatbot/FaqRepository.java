package com.company.HireNova.Chatbot;


import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FaqRepository extends JpaRepository<Faq, Long> {

    List<Faq> findByActiveTrueOrderBySortOrderAscFaqIdAsc();

    List<Faq> findAllByOrderBySortOrderAscFaqIdAsc();


    @Modifying
    @Query("update Faq f set f.timesAnswered = f.timesAnswered + 1 where f.faqId = :id")
    void incrementTimesAnswered(@Param("id") Long id);
}