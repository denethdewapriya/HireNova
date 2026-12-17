package com.company.HireNova.Repository.Interviewer;

import com.company.HireNova.Entity.Interviewer.Interview;
import com.company.HireNova.Entity.Interviewer.InterviewStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface InterviewRepository
        extends JpaRepository<Interview, Long> {

    List<Interview> findByInterviewerInterviewerId(Long interviewerId);

    List<Interview> findByJobApplicationApplicationId(Long applicationId);

    // Interviews that start soon and have not had their reminder yet (InterviewReminderJob)
    @Query("select i from Interview i where i.status = :status "
            + "and (i.reminderSent is null or i.reminderSent = false) "
            + "and i.interviewDateTime > :from and i.interviewDateTime <= :to")
    List<Interview> findDueForReminder(@Param("status") InterviewStatus status,
                                       @Param("from") LocalDateTime from,
                                       @Param("to") LocalDateTime to);
}