package com.company.HireNova.Repository.Candidate;


import com.company.HireNova.Entity.Candidate.CandidateCV;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CandidateCVRepository
        extends JpaRepository<CandidateCV, Long> {

    Optional<CandidateCV> findByCandidateCandidateId(
            Long candidateId);
}