package com.company.HireNova.Entity.Candidate;

import com.company.HireNova.Entity.Admin.Industry;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "candidates")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Candidate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long candidateId;

    @Column(nullable = false)
    private String firstName;

    @Column(nullable = false)
    private String lastName;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false)
    private String password;

    private String contactNumber;

    private String nic;

    private boolean emailVerified;

    private boolean active;

    @ManyToOne
    @JoinColumn(name = "industry_id", nullable = false)
    private Industry industry;
}
