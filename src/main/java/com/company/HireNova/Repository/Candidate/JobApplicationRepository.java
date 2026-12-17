package com.company.HireNova.Repository.Candidate;

import com.company.HireNova.Entity.Candidate.ApplicationStatus;
import com.company.HireNova.Entity.Candidate.JobApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface JobApplicationRepository
        extends JpaRepository<JobApplication, Long> {

    List<JobApplication> findByCandidateCandidateId(
            Long candidateId);

    List<JobApplication> findByRecruitmentRequestRequestId(
            Long requestId
    );

    Optional<JobApplication>
    findByCandidateCandidateIdAndRecruitmentRequestRequestId(
            Long candidateId,
            Long requestId
    );

    List<JobApplication>
    findByRecruitmentRequestEmployerEmployerIdAndStatus(
            Long employerId,
            ApplicationStatus status
    );

    // Get applications belonging to an industry
    @Query("""
            SELECT ja
            FROM JobApplication ja
            WHERE ja.recruitmentRequest.industry.industryId = :industryId
            """)
    List<JobApplication>
    findByIndustryId(Long industryId);
}