package com.company.HireNova.Service.Admin;

import com.company.HireNova.Entity.Admin.AdminType;
import com.company.HireNova.Entity.Admin.Industry;
import com.company.HireNova.Repository.Admin.AdminRepository;
import com.company.HireNova.Repository.Admin.IndustryRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Employer.RecruitmentRequestRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class IndustryService {

    private final IndustryRepository industryRepository;


    private final AdminRepository adminRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final InterviewerRepository interviewerRepository;
    private final RecruitmentRequestRepository recruitmentRequestRepository;
    private final CandidateRepository candidateRepository;
    private final EmployerRepository employerRepository;


    // =====================================================
    // CREATE INDUSTRY
    // =====================================================

    public Industry createIndustry(Industry industry) {

        if (industry.getIndustryName() == null ||
                industry.getIndustryName().trim().isEmpty()) {
            throw new RuntimeException("Industry name is required");
        }

        String industryName = industry.getIndustryName().trim();

        if (industryRepository.existsByIndustryNameIgnoreCase(industryName)) {
            throw new RuntimeException("Industry already exists");
        }

        industry.setIndustryName(industryName);
        industry.setActive(true);

        return industryRepository.save(industry);
    }


    // =====================================================
    // GET ALL INDUSTRIES
    // =====================================================

    public List<Industry> getAllIndustries() {
        return industryRepository.findAll();
    }


    // =====================================================
    // GET ACTIVE INDUSTRIES
    // =====================================================

    public List<Industry> getActiveIndustries() {
        return industryRepository.findByActiveTrue();
    }


    // =====================================================
    // GET INDUSTRY BY ID
    // =====================================================

    public Industry getIndustryById(Long industryId) {
        return industryRepository.findById(industryId)
                .orElseThrow(() -> new RuntimeException("Industry not found"));
    }


    // =====================================================
    // UPDATE INDUSTRY  (name + description; status is changed
    // only with activate / deactivate)
    // =====================================================

    public Industry updateIndustry(Long industryId, Industry updatedIndustry) {

        Industry existingIndustry = getIndustryById(industryId);

        if (updatedIndustry.getIndustryName() == null ||
                updatedIndustry.getIndustryName().trim().isEmpty()) {
            throw new RuntimeException("Industry name is required");
        }

        String newName = updatedIndustry.getIndustryName().trim();

        Optional<Industry> duplicate = industryRepository.findByIndustryNameIgnoreCase(newName);

        if (duplicate.isPresent() && !duplicate.get().getIndustryId().equals(industryId)) {
            throw new RuntimeException("Industry already exists");
        }

        existingIndustry.setIndustryName(newName);
        existingIndustry.setDescription(updatedIndustry.getDescription());

        return industryRepository.save(existingIndustry);
    }


    // =====================================================
    // DEACTIVATE INDUSTRY
    // =====================================================

    public Industry deactivateIndustry(Long industryId) {
        Industry industry = getIndustryById(industryId);
        industry.setActive(false);
        return industryRepository.save(industry);
    }


    // =====================================================
    // ACTIVATE INDUSTRY
    // =====================================================

    public Industry activateIndustry(Long industryId) {
        Industry industry = getIndustryById(industryId);
        industry.setActive(true);
        return industryRepository.save(industry);
    }


    // =====================================================
    // DELETE INDUSTRY  (NEW)
    //
    // Only an industry that nothing uses can be deleted.
    // Otherwise the database would either refuse (foreign keys)
    // or leave sub admins / staff / requests without an industry.
    // If it is in use, the Main Admin should deactivate it instead.
    // =====================================================

    public void deleteIndustry(Long industryId) {

        Industry industry = getIndustryById(industryId);

        List<String> usedBy = new ArrayList<>();
        addIfUsed(usedBy, adminRepository
                .findByAdminTypeAndIndustry_IndustryId(AdminType.SUB_ADMIN, industryId).size(), "sub admin");
        addIfUsed(usedBy, recruitmentOfficerRepository.findByIndustry_IndustryId(industryId).size(), "recruitment officer");
        addIfUsed(usedBy, interviewerRepository.findByIndustry_IndustryId(industryId).size(), "interviewer");
        addIfUsed(usedBy, recruitmentRequestRepository.findByIndustry_IndustryId(industryId).size(), "recruitment request");
        addIfUsed(usedBy, candidateRepository.findByIndustryId(industryId).size(), "candidate");
        addIfUsed(usedBy, employerRepository.findByIndustryId(industryId).size(), "employer");

        if (!usedBy.isEmpty()) {
            throw new RuntimeException(
                    "\"" + industry.getIndustryName() + "\" can't be deleted because it is used by "
                            + String.join(", ", usedBy)
                            + ". Move them to another industry or deactivate this industry instead."
            );
        }

        try {
            industryRepository.delete(industry);
            industryRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new RuntimeException(
                    "\"" + industry.getIndustryName() + "\" is still linked to other records. "
                            + "Deactivate it instead."
            );
        }
    }

    private void addIfUsed(List<String> usedBy, int count, String label) {
        if (count > 0) {
            usedBy.add(count + " " + label + (count == 1 ? "" : "s"));
        }
    }
}