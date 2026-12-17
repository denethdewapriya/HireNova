package com.company.HireNova.Service.Interviewer;

import com.company.HireNova.DTO.Interviewer.*;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Entity.RecruitmentOfficer.RecruitmentOfficer;
import com.company.HireNova.Repository.Interviewer.InterviewerRepository;
import com.company.HireNova.Repository.RecruitmentOfficer.RecruitmentOfficerRepository;
import com.company.HireNova.Security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;


@Service
@RequiredArgsConstructor
public class InterviewerService {

    private final InterviewerRepository interviewerRepository;
    private final RecruitmentOfficerRepository recruitmentOfficerRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;


    // LOGIN
    public InterviewerLoginResponseDTO loginInterviewer(InterviewerLoginDTO dto) {

        Interviewer interviewer = interviewerRepository
                .findByEmail(dto.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));

        if (!interviewer.isActive()) {
            throw new RuntimeException("Interviewer account is inactive");
        }

        if (!passwordEncoder.matches(dto.getPassword(), interviewer.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        String token = jwtUtil.generateToken(interviewer.getEmail(), "INTERVIEWER");

        return new InterviewerLoginResponseDTO("Login successful", token);
    }


    // MY PROFILE — the email comes from the JWT, so an interviewer can only see themself
    public InterviewerResponseDTO getMyProfile(String email) {

        Interviewer interviewer = interviewerRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Interviewer not found"));

        if (!interviewer.isActive()) {
            throw new RuntimeException("Interviewer account is inactive");
        }

        return convertToResponse(interviewer);
    }


    // RO SCHEDULE FORM — active interviewers in the officer's own industry only
    public List<InterviewerResponseDTO> getInterviewersForOfficer(String officerEmail) {

        RecruitmentOfficer officer = recruitmentOfficerRepository.findByEmail(officerEmail)
                .orElseThrow(() -> new RuntimeException("Recruitment officer not found"));

        if (officer.getIndustry() == null) {
            throw new RuntimeException("You are not assigned to an industry");
        }

        return interviewerRepository
                .findByIndustry_IndustryId(officer.getIndustry().getIndustryId())
                .stream()
                .filter(Interviewer::isActive)
                .sorted(Comparator.comparing(
                        (Interviewer i) -> (i.getFirstName() + " " + i.getLastName()).toLowerCase()))
                .map(this::convertToResponse)
                .toList();
    }


    private InterviewerResponseDTO convertToResponse(Interviewer interviewer) {

        return new InterviewerResponseDTO(
                interviewer.getInterviewerId(),
                interviewer.getFirstName(),
                interviewer.getLastName(),
                interviewer.getEmail(),
                interviewer.getContactNumber(),
                interviewer.isActive()
        );
    }
}