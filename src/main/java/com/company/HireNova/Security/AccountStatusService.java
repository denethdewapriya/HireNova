package com.company.HireNova.Security;

import com.company.HireNova.Entity.Admin.Admin;
import com.company.HireNova.Repository.Admin.AdminRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/*
 * SECURITY FIX (H1)
 * Checks, on every request, that the account behind a JWT still exists and is ACTIVE.
 *
 * Before: the JWT filter trusted the token for its whole 24 hours, so a user
 * deactivated by an admin could keep using the system until the token expired.
 * Now: deactivation takes effect on the very next request.
 */
@Service
@RequiredArgsConstructor
public class AccountStatusService {

    private final CandidateRepository candidateRepository;
    private final EmployerRepository employerRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final InterviewerRepository interviewerRepository;
    private final AdminRepository adminRepository;


    public boolean isActiveAccount(String email, String role) {

        if (email == null || role == null) {
            return false;
        }

        switch (role) {

            case "CANDIDATE":
                return candidateRepository.findByEmail(email)
                        .map(c -> c.isActive())
                        .orElse(false);

            case "EMPLOYER":
                return employerRepository.findByEmail(email)
                        .map(e -> e.isActive())
                        .orElse(false);

            case "RECRUITMENT_OFFICER":
                return recruitmentOfficerRepository.findByEmail(email)
                        .map(o -> o.isActive())
                        .orElse(false);

            case "INTERVIEWER":
                return interviewerRepository.findByEmail(email)
                        .map(i -> i.isActive())
                        .orElse(false);

            case "MAIN_ADMIN":
            case "SUB_ADMIN":
                // Also checks the admin type still matches the token
                return adminRepository.findByEmail(email)
                        .map(a -> isAdminActiveWithType(a, role))
                        .orElse(false);

            default:
                return false;
        }
    }

    private boolean isAdminActiveWithType(Admin admin, String role) {
        return admin.isActive()
                && admin.getAdminType() != null
                && admin.getAdminType().name().equals(role);
    }
}