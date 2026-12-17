package com.company.HireNova.Repository.Admin;

import com.company.HireNova.Entity.Admin.Industry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IndustryRepository extends JpaRepository<Industry, Long> {

    Optional<Industry> findByIndustryNameIgnoreCase(String industryName);

    List<Industry> findByActiveTrue();

    boolean existsByIndustryNameIgnoreCase(String industryName);
}
