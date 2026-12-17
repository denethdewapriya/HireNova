package com.company.HireNova.Repository.Candidate;

import com.company.HireNova.Entity.Candidate.Candidate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface CandidateRepository
        extends JpaRepository<Candidate, Long> {

    Optional<Candidate> findByEmail(String email);

    boolean existsByEmail(String email);

    // NIC must be unique (checked when a candidate registers)
    boolean existsByNicIgnoreCase(String nic);

    // Get candidates who have applications
    // belonging to a specific industry
    @Query("""
            SELECT DISTINCT c
            FROM Candidate c
            JOIN JobApplication ja
                ON ja.candidate.candidateId = c.candidateId
            WHERE ja.recruitmentRequest.industry.industryId = :industryId
            """)
    List<Candidate> findByIndustryId(Long industryId);
}