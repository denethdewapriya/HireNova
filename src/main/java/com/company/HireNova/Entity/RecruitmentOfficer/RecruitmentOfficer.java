package com.company.HireNova.Entity.RecruitmentOfficer;

import com.company.HireNova.Entity.Admin.Industry;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "recruitment_officers")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RecruitmentOfficer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long officerId;

    @Column(nullable = false)
    private String firstName;

    @Column(nullable = false)
    private String lastName;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false)
    private String password;

    private String contactNumber;

    @Column(nullable = false)
    private boolean active;

    @ManyToOne
    @JoinColumn(name = "industry_id")
    private Industry industry;
}