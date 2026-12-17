package com.company.HireNova.Entity.Candidate;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "candidate_profiles")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CandidateProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long profileId;

    private String dateOfBirth;

    private String gender;

    private String address;

    private String city;

    private String province;

    private String country;

    @Column(length = 2000)
    private String professionalSummary;

    private String highestEducation;

    private String skills;

    private String workExperience;

    private String cvUrl;

    @OneToOne
    @JoinColumn(
            name = "candidate_id",
            nullable = false,
            unique = true
    )
    private Candidate candidate;
}
