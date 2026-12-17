package com.company.HireNova.Entity.Interviewer;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "interview_feedback")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class InterviewFeedback {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long feedbackId;

    @Column(nullable = false)
    private Integer rating;

    @Column(length = 1000)
    private String technicalSkills;

    @Column(length = 1000)
    private String communicationSkills;

    @Column(length = 2000)
    private String comments;

    private String recommendation;

    @Column(nullable = false)
    private LocalDateTime createdDate;

    private LocalDateTime updatedDate;

    @OneToOne
    @JoinColumn(name = "interview_id", nullable = false, unique = true)
    private com.company.HireNova.Entity.Interviewer.Interview interview;
}