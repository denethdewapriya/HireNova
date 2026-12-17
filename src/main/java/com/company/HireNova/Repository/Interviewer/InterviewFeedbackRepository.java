package com.company.HireNova.Repository.Interviewer;

import com.company.HireNova.Entity.Interviewer.InterviewFeedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InterviewFeedbackRepository
        extends JpaRepository<InterviewFeedback, Long> {

    Optional<InterviewFeedback> findByInterviewInterviewId(
            Long interviewId
    );

    List<InterviewFeedback> findByInterviewInterviewerInterviewerId(
            Long interviewerId
    );

    List<InterviewFeedback>
    findByInterviewJobApplicationRecruitmentRequestRequestId(
            Long requestId
    );
}