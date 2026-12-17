package com.company.HireNova.Entity.Admin;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "industries", uniqueConstraints =
        {@UniqueConstraint(columnNames = "industry_name") }
    )
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Industry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long industryId;

    @Column(name = "industry_name", nullable = false, unique = true)
    private String industryName;

    @Column(length = 1000)
    private String description;

    @Column(nullable = false)
    private boolean active = true;
}