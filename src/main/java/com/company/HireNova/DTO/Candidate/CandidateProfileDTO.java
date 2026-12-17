package com.company.HireNova.DTO.Candidate;

import com.company.HireNova.Validation.ValidDate;
import jakarta.validation.constraints.*;
import lombok.Data;

import static com.company.HireNova.Validation.ValidationRules.*;

@Data
public class CandidateProfileDTO {

    private Long candidateId;

    @ValidDate(minAge = 16, maxAge = 70)
    private String dateOfBirth;

    @Pattern(regexp = GENDER, message = "Please choose a gender from the list")
    private String gender;

    @Size(max = 200, message = "Address can be at most 200 characters")
    private String address;

    @Size(max = 60, message = "City can be at most 60 characters")
    private String city;

    @Size(max = 60, message = "Province can be at most 60 characters")
    private String province;

    @Size(max = 60, message = "Country can be at most 60 characters")
    private String country;

    @Size(max = 2000, message = "Professional summary can be at most 2000 characters")
    private String professionalSummary;

    @Size(max = 150, message = "Highest education can be at most 150 characters")
    private String highestEducation;

    @Size(max = 1000, message = "Skills can be at most 1000 characters")
    private String skills;

    @Size(max = 4000, message = "Work experience can be at most 4000 characters")
    private String workExperience;

    @Size(max = 500, message = "CV link is too long")
    private String cvUrl;
}