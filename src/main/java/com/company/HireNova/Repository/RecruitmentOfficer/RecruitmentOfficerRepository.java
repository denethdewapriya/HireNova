package com.company.HireNova.Repository.RecruitmentOfficer;

import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecruitmentOfficerRepository
        extends JpaRepository<RecruitmentOfficer, Long> {

    Optional<RecruitmentOfficer> findByEmail(String email);

    List<RecruitmentOfficer> findByIndustry_IndustryId(Long industryId);

    boolean existsByEmail(String email);

}
