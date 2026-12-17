package com.company.HireNova.Repository.Candidate;

import com.company.HireNova.Entity.Candidate.CandidateProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CandidateProfileRepository
        extends JpaRepository<CandidateProfile, Long> {

    Optional<CandidateProfile> findByCandidateCandidateId(Long candidateId);
}
