package com.company.HireNova.Service.Candidate;

import com.company.HireNova.DTO.Candidate.CandidateLoginDTO;
import com.company.HireNova.DTO.Candidate.CandidateLoginResponseDTO;
import com.company.HireNova.DTO.Candidate.CandidateRegistrationDTO;
import com.company.HireNova.DTO.Candidate.CandidateResponseDTO;
import com.company.HireNova.DTO.Employer.RecruitmentRequestDTO;
import com.company.HireNova.Entity.Admin.Industry;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Employer.RequestStatus;
import com.company.HireNova.Exception.DuplicateEmailException;
import com.company.HireNova.Exception.FieldValidationException;
import com.company.HireNova.Repository.Admin.IndustryRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Security.JwtUtil;
import com.company.HireNova.Service.Notification.OtpService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private final CandidateRepository candidateRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final OtpService otpService;

    // Industry repository
    private final IndustryRepository industryRepository;


    // =========================
    // REGISTER CANDIDATE
    // =========================

    public CandidateResponseDTO registerCandidate(
            CandidateRegistrationDTO dto) {

        if (candidateRepository.existsByEmail(dto.getEmail())) {
            throw new DuplicateEmailException(
                    "Email already registered"
            );
        }


        if (!dto.getPassword().equals(dto.getConfirmPassword())) {
            throw new FieldValidationException(
                    "confirmPassword",
                    "Passwords do not match"
            );
        }

        // VALIDATION: one account per NIC
        if (candidateRepository.existsByNicIgnoreCase(dto.getNic().trim())) {
            throw new FieldValidationException(
                    "nic",
                    "An account with this NIC already exists"
            );
        }


        if (!otpService.isEmailVerified(dto.getEmail())) {
            throw new RuntimeException(
                    "Please verify your email before registering"
            );
        }



        // =========================
        // CREATE CANDIDATE
        // =========================

        Candidate candidate = new Candidate();

        // =========================
        // FIND SELECTED INDUSTRY
        // =========================

        Industry industry = industryRepository
                .findById(dto.getIndustryId())
                .orElseThrow(() ->
                        new RuntimeException("Industry not found")
                );

        if (!industry.isActive()) {
            throw new RuntimeException(
                    "Selected industry is inactive"
            );
        }

        candidate.setIndustry(industry);

        candidate.setFirstName(dto.getFirstName());

        candidate.setLastName(dto.getLastName());

        candidate.setEmail(dto.getEmail());

        candidate.setPassword(
                passwordEncoder.encode(dto.getPassword())
        );

        candidate.setContactNumber(
                dto.getContactNumber()
        );

        candidate.setNic(
                dto.getNic().trim().toUpperCase()
        );

        candidate.setEmailVerified(true);

        candidate.setActive(true);


        // =========================
        // LINK INDUSTRY
        // =========================

        candidate.setIndustry(industry);


        // =========================
        // SAVE CANDIDATE
        // =========================

        Candidate savedCandidate =
                candidateRepository.save(candidate);


        return new CandidateResponseDTO(
                savedCandidate.getCandidateId(),
                savedCandidate.getFirstName(),
                savedCandidate.getLastName(),
                savedCandidate.getEmail(),
                savedCandidate.getContactNumber(),
                savedCandidate.getNic()
        );
    }


    // =========================
    // GET CANDIDATE INDUSTRY
    // =========================

    public Long getCandidateIndustryId(String email) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException("Candidate not found")
                        );

        if (candidate.getIndustry() == null) {
            throw new RuntimeException(
                    "Candidate is not assigned to an industry"
            );
        }

        return candidate.getIndustry().getIndustryId();
    }


    // =========================
    // LOGIN CANDIDATE
    // =========================

    public CandidateLoginResponseDTO loginCandidate(
            CandidateLoginDTO dto) {

        Candidate candidate =
                candidateRepository
                        .findByEmail(dto.getEmail())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Invalid email or password"
                                ));


        if (!candidate.isActive()) {
            throw new RuntimeException(
                    "Candidate account is inactive"
            );
        }


        if (!passwordEncoder.matches(
                dto.getPassword(),
                candidate.getPassword())) {

            throw new RuntimeException(
                    "Invalid email or password"
            );
        }


        String token =
                jwtUtil.generateToken(
                        candidate.getEmail(),
                        "CANDIDATE"
                );


        return new CandidateLoginResponseDTO(
                "Login successful",
                token
        );
    }


}