package com.company.HireNova.Entity.Candidate;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "candidate_cvs")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CandidateCV {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long cvId;

    @Column(nullable = false)
    private String fileName;

    @Column(nullable = false)
    private String fileUrl;

    private String uploadedDate;

    @OneToOne
    @JoinColumn(
            name = "candidate_id",
            nullable = false,
            unique = true
    )
    private Candidate candidate;
}
