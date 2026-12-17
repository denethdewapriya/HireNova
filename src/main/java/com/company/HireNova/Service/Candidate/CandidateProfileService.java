package com.company.HireNova.Service.Candidate;

import com.company.HireNova.DTO.Candidate.CandidateProfileDTO;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.CandidateProfile;
import com.company.HireNova.Repository.Candidate.CandidateProfileRepository;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CandidateProfileService {

    private final CandidateProfileRepository candidateProfileRepository;
    private final CandidateRepository candidateRepository;


    // CREATE / UPDATE PROFILE
    public CandidateProfileDTO saveProfile(
            String email,
            CandidateProfileDTO dto) {

        Candidate candidate = candidateRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new RuntimeException("Candidate not found"));

        CandidateProfile profile =
                candidateProfileRepository
                        .findByCandidateCandidateId(
                                candidate.getCandidateId())
                        .orElseGet(CandidateProfile::new);

        profile.setDateOfBirth(dto.getDateOfBirth());
        profile.setGender(dto.getGender());
        profile.setAddress(dto.getAddress());
        profile.setCity(dto.getCity());
        profile.setProvince(dto.getProvince());
        profile.setCountry(dto.getCountry());
        profile.setProfessionalSummary(
                dto.getProfessionalSummary());
        profile.setHighestEducation(
                dto.getHighestEducation());
        profile.setSkills(dto.getSkills());
        profile.setWorkExperience(
                dto.getWorkExperience());
        profile.setCvUrl(dto.getCvUrl());

        profile.setCandidate(candidate);

        CandidateProfile savedProfile =
                candidateProfileRepository.save(profile);

        return convertToDTO(savedProfile);
    }


    // GET PROFILE
    public CandidateProfileDTO getProfile(String email) {

        Candidate candidate = candidateRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new RuntimeException("Candidate not found"));

        CandidateProfile profile =
                candidateProfileRepository
                        .findByCandidateCandidateId(
                                candidate.getCandidateId())
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Candidate profile not found"));

        return convertToDTO(profile);
    }


    // CONVERT ENTITY → DTO
    private CandidateProfileDTO convertToDTO(
            CandidateProfile profile) {

        CandidateProfileDTO dto =
                new CandidateProfileDTO();

        dto.setCandidateId(profile.getCandidate().getCandidateId());
        dto.setDateOfBirth(profile.getDateOfBirth());
        dto.setGender(profile.getGender());
        dto.setAddress(profile.getAddress());
        dto.setCity(profile.getCity());
        dto.setProvince(profile.getProvince());
        dto.setCountry(profile.getCountry());

        dto.setProfessionalSummary(
                profile.getProfessionalSummary());

        dto.setHighestEducation(
                profile.getHighestEducation());

        dto.setSkills(profile.getSkills());

        dto.setWorkExperience(
                profile.getWorkExperience());

        dto.setCvUrl(profile.getCvUrl());

        return dto;
    }
}
