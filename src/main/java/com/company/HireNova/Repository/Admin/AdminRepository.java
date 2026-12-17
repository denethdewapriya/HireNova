package com.company.HireNova.Repository.Admin;

import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Entity.Admin.AdminType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AdminRepository extends JpaRepository<Admin, Long> {

    Optional<Admin> findByEmail(String email);

    boolean existsByEmail(String email);

    List<Admin> findByAdminType(AdminType adminType);

    List<Admin> findByAdminTypeAndIndustry_IndustryId(
            AdminType adminType,
            Long industryId
    );
}