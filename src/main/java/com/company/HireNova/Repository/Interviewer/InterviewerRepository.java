package com.company.HireNova.Repository.Interviewer;

import com.company.HireNova.Entity.Interviewer.Interviewer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InterviewerRepository
        extends JpaRepository<Interviewer, Long> {

    Optional<Interviewer> findByEmail(String email);

    List<Interviewer> findByIndustry_IndustryId(Long industryId);

    boolean existsByEmail(String email);
}