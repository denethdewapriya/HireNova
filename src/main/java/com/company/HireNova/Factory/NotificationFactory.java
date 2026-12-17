package com.company.HireNova.Factory;

import com.company.HireNova.DTO.Notification.NotificationCreateDTO;
import com.company.HireNova.DTO.Notification.NotificationEmail;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Employer.Employer;
import com.company.HireNova.Entity.Employer.PremiumPackage;
import com.company.HireNova.Entity.Employer.RecruitmentRequest;
import com.company.HireNova.Entity.Interviewer.Interview;
import com.company.HireNova.Entity.Interviewer.InterviewType;
import com.company.HireNova.Entity.Interviewer.Interviewer;
import com.company.HireNova.Entity.Notification.NotificationChannel;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Entity.Notification.SenderType;
import com.company.HireNova.Entity.Payment.Payment;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component
public class NotificationFactory {

    // Frontend pages used by the email buttons
    private static final String CANDIDATE_APPLICATIONS = "candidate-applications.html";
    private static final String CANDIDATE_JOBS = "candidate-jobs.html";
    private static final String EMPLOYER_REQUESTS = "recruitment-requests.html";
    private static final String EMPLOYER_RECOMMENDED = "recommended-candidates.html";
    private static final String RO_APPLICATIONS = "ro-applications.html";
    private static final String RO_REQUESTS = "ro-recruitment-requests.html";
    private static final String RO_INTERVIEWS = "ro-interviews.html";
    private static final String RO_FEEDBACK = "ro-feedback.html";
    private static final String INTERVIEWER_INTERVIEWS = "interviewer-interviews.html";


    // CANDIDATE APPLICATIONS
    // Send notify to the industry's recruitment officer.
    public NotificationCreateDTO applicationSubmittedToOfficer(Long officerId, JobApplication application) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("New application: " + name(c) + " for " + job(r))
                .intro(name(c) + " has applied for " + job(r) + " at " + company(r) + ".")
                .detail("Candidate", name(c))
                .detail("Email", c.getEmail())
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Applied on", application.getAppliedDate())
                .note("Next step", "Review the application and CV, then shortlist or reject it.")
                .button("Review applications", RO_APPLICATIONS);

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.CANDIDATE, c.getCandidateId(),
                "New Job Application",
                name(c) + " has applied for " + job(r) + ".",
                NotificationType.APPLICATION_SUBMITTED, NotificationChannel.BOTH, email);
    }

    // RO shortlisted the application -> tell the candidate. */
    public NotificationCreateDTO applicationShortlisted(JobApplication application, Long officerId) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("You're shortlisted for " + job(r) + " at " + company(r))
                .intro("Great news! Your application for " + job(r) + " at " + company(r)
                        + " has been shortlisted.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Location", r.getLocation())
                .detail("Status", "Shortlisted")
                .note("What happens next", "Our recruitment team will schedule an interview with you. "
                        + "You'll get another email with the date, time and how to join.")
                .button("View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, c.getCandidateId(),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Application Shortlisted",
                "Congratulations " + c.getFirstName()
                        + "! Your application for the position of " + job(r) + " has been shortlisted.",
                NotificationType.APPLICATION_SHORTLISTED, NotificationChannel.BOTH, email);
    }

    // RO rejected the application -> tell the candidate. */
    public NotificationCreateDTO applicationRejectedByOfficer(JobApplication application, Long officerId) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Update on your application for " + job(r))
                .intro("Thank you for applying for " + job(r) + " at " + company(r)
                        + ". After careful review, we won't be moving your application forward this time.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Status", "Not selected for the next stage")
                .note("Keep going", "This decision is only about this role. New jobs are added often, "
                        + "and keeping your profile and CV up to date helps you stand out.")
                .button("Browse other jobs", CANDIDATE_JOBS);

        return build(RecipientType.CANDIDATE, c.getCandidateId(),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Application Rejected",
                "Your application for " + job(r) + " was not selected for the next stage.",
                NotificationType.APPLICATION_REJECTED, NotificationChannel.BOTH, email);
    }



    // RECRUITMENT REQUESTS (employer and recruitment officer)
    // Employer submitted a new request -> tell the RO. */
    public NotificationCreateDTO requestSubmittedToOfficer(Long officerId, RecruitmentRequest r) {

        NotificationEmail email = requestSummary(new NotificationEmail(), r)
                .subject("New recruitment request: " + job(r) + " from " + company(r))
                .intro(company(r) + " has submitted a new recruitment request that needs your review.")
                .note("Next step", "Review the request and approve or reject it.")
                .button("Review request", RO_REQUESTS);

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "New Recruitment Request",
                "Employer " + company(r) + " has submitted a new recruitment request for " + job(r),
                NotificationType.RECRUITMENT_REQUEST_SUBMITTED, NotificationChannel.BOTH, email);
    }

    // Confirmation to the employer that the request was submitted. */
    public NotificationCreateDTO requestSubmittedToEmployer(RecruitmentRequest r) {

        NotificationEmail email = requestSummary(new NotificationEmail(), r)
                .subject("We received your request: " + job(r))
                .intro("Thank you! Your recruitment request for " + job(r) + " has been submitted.")
                .detail("Status", "Pending review")
                .note("What happens next", "A recruitment officer will review your request. "
                        + "We'll email you as soon as it's approved, and then candidates can start applying.")
                .button("View my requests", EMPLOYER_REQUESTS);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.SYSTEM, null,
                "Recruitment Request Submitted",
                "Your recruitment request for " + job(r) + " has been submitted successfully.",
                NotificationType.RECRUITMENT_REQUEST_SUBMITTED, NotificationChannel.BOTH, email);
    }

    // Employer updated a request -> tell the RO (bell only). */
    public NotificationCreateDTO requestUpdatedToOfficer(Long officerId, RecruitmentRequest r) {

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "Recruitment Request Updated",
                "Employer " + company(r) + " has updated the recruitment request for " + job(r),
                NotificationType.RECRUITMENT_REQUEST_UPDATED, NotificationChannel.IN_APP, null);
    }

    // Confirmation to the employer that the request was updated (bell only). */
    public NotificationCreateDTO requestUpdatedToEmployer(RecruitmentRequest r) {

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.SYSTEM, null,
                "Recruitment Request Updated",
                "Your recruitment request for " + job(r) + " has been updated successfully.",
                NotificationType.RECRUITMENT_REQUEST_UPDATED, NotificationChannel.IN_APP, null);
    }

    // Employer cancelled a request -> tell the RO (now also by email). */
    public NotificationCreateDTO requestCancelledToOfficer(Long officerId, RecruitmentRequest r) {

        NotificationEmail email = requestSummary(new NotificationEmail(), r)
                .subject("Request cancelled: " + job(r) + " (" + company(r) + ")")
                .intro(company(r) + " has cancelled their recruitment request for " + job(r) + ".")
                .detail("Status", "Cancelled")
                .note("Please check", "If interviews were already scheduled for this job, "
                        + "make sure the candidates and interviewers know.")
                .button("View requests", RO_REQUESTS);

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "Recruitment Request Cancelled",
                "Employer " + company(r) + " has cancelled the recruitment request for " + job(r),
                NotificationType.RECRUITMENT_REQUEST_CANCELLED, NotificationChannel.BOTH, email);
    }

    // Confirmation to the employer that the request was cancelled (now also by email). */
    public NotificationCreateDTO requestCancelledToEmployer(RecruitmentRequest r) {

        NotificationEmail email = new NotificationEmail()
                .subject("Your request for " + job(r) + " was cancelled")
                .intro("Your recruitment request for " + job(r) + " has been cancelled, as you asked.")
                .detail("Position", job(r))
                .detail("Status", "Cancelled")
                .note("Need it again?", "You can create a new recruitment request at any time.")
                .button("View my requests", EMPLOYER_REQUESTS);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.SYSTEM, null,
                "Recruitment Request Cancelled",
                "Your recruitment request for " + job(r) + " has been cancelled successfully.",
                NotificationType.RECRUITMENT_REQUEST_CANCELLED, NotificationChannel.BOTH, email);
    }

    // RO approved or rejected a request -> tell the employer. */
    public NotificationCreateDTO requestReviewed(RecruitmentRequest r, Long officerId, boolean approved) {

        if (approved) {
            NotificationEmail email = requestSummary(new NotificationEmail(), r)
                    .subject("Approved: your request for " + job(r) + " is live")
                    .intro("Good news! Your recruitment request for " + job(r)
                            + " has been approved and is now open to candidates.")
                    .detail("Status", "Approved")
                    .note("What happens next", "Candidates can now apply. Our recruitment officer will "
                            + "screen and interview them, and recommend the best candidates to you. "
                            + "Tip: upgrade this job to Premium to show it at the top of the job list.")
                    .button("View my requests", EMPLOYER_REQUESTS);

            return build(RecipientType.EMPLOYER, employerId(r),
                    SenderType.RECRUITMENT_OFFICER, officerId,
                    "Recruitment Request Approved",
                    "Your recruitment request for " + job(r) + " has been approved.",
                    NotificationType.RECRUITMENT_REQUEST_APPROVED, NotificationChannel.BOTH, email);
        }

        NotificationEmail email = requestSummary(new NotificationEmail(), r)
                .subject("Your request for " + job(r) + " was not approved")
                .intro("We've reviewed your recruitment request for " + job(r)
                        + ", and unfortunately it was not approved.")
                .detail("Status", "Not approved")
                .note("What you can do", "Please check that the job details are complete and clear "
                        + "(job description, required skills, salary range and deadline), "
                        + "then submit a new request. If you have questions, contact the HireNova team.")
                .button("View my requests", EMPLOYER_REQUESTS);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Recruitment Request Rejected",
                "Your recruitment request for " + job(r) + " has been rejected.",
                NotificationType.RECRUITMENT_REQUEST_REJECTED, NotificationChannel.BOTH, email);
    }



    // PREMIUM//

    // Employer bought premium -> tell the RO (bell only). */
    public NotificationCreateDTO premiumPurchasedToOfficer(Long officerId, RecruitmentRequest r) {

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "Premium Package Purchased",
                "Employer " + company(r) + " has purchased a premium package for the recruitment request: " + job(r),
                NotificationType.PREMIUM_PACKAGE_PURCHASED, NotificationChannel.IN_APP, null);
    }

    // Payment succeeded and Premium is active -> receipt email to the employer. */
    public NotificationCreateDTO premiumActivatedToEmployer(RecruitmentRequest r, PremiumPackage p, Payment payment) {

        String card = payment != null && payment.getCardLast4() != null
                ? (payment.getCardBrand() == null ? "Card" : payment.getCardBrand()) + " ending " + payment.getCardLast4()
                : null;

        NotificationEmail email = new NotificationEmail()
                .subject("Payment received - Premium is live for " + job(r))
                .intro("Thank you! We received your payment and " + job(r)
                        + " is now Premium, so it is shown at the top of the job list.")
                .detail("Payment reference", payment != null ? payment.getReference() : null)
                .detail("Job", job(r))
                .detail("Package", p != null ? p.getPackageName() : null)
                .detail("Duration", p != null && p.getDurationDays() != null
                        ? p.getDurationDays() + (p.getDurationDays() == 1 ? " day" : " days") : null)
                .detail("Amount paid", payment != null && payment.getAmount() != null
                        ? String.format(Locale.ENGLISH, "%s %,.2f", payment.getCurrency(), payment.getAmount()) : null)
                .detail("Paid with", card)
                .detail("Premium from", r.getPremiumStartDate() != null ? dateTime(r.getPremiumStartDate()) : null)
                .detail("Premium until", r.getPremiumEndDate() != null ? dateTime(r.getPremiumEndDate()) : null)
                .note("Keep this email", "This is your receipt. You can also open or print it any time from Payments in HireNova.")
                .button("View receipt", payment != null
                        ? "employer-checkout.html?ref=" + payment.getReference()
                        : EMPLOYER_REQUESTS);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.SYSTEM, null,
                "Premium Package Activated",
                "Premium package has been activated successfully for your recruitment request: " + job(r),
                NotificationType.PREMIUM_PACKAGE_PURCHASED, NotificationChannel.BOTH, email);
    }

    // Premium period is over (PremiumExpiryJob) -> tell the employer, with a renew button. */
    public NotificationCreateDTO premiumEndedToEmployer(RecruitmentRequest r) {

        NotificationEmail email = new NotificationEmail()
                .subject("Premium has ended for " + job(r))
                .intro("The Premium period for " + job(r) + " has ended. The job is still open, "
                        + "but it is no longer shown at the top of the job list.")
                .detail("Job", job(r))
                .detail("Premium ended", r.getPremiumEndDate() != null ? dateTime(r.getPremiumEndDate()) : null)
                .note("Want more applicants?", "You can buy Premium again for 1, 3 or 7 days from your recruitment requests.")
                .button("Renew Premium", EMPLOYER_REQUESTS);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.SYSTEM, null,
                "Premium Ended",
                "Premium has ended for your recruitment request: " + job(r),
                NotificationType.PREMIUM_PACKAGE_PURCHASED, NotificationChannel.BOTH, email);
    }



    // INTERVIEWS //
    // Interview scheduled -> tell the candidate (with everything needed to attend). */
    public NotificationCreateDTO interviewScheduledToCandidate(Interview i, Long officerId) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = interviewDetails(new NotificationEmail(), i)
                .subject("Interview scheduled: " + job(r) + " at " + company(r) + " \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("Good news! Your interview for "
                        + job(r) + " at " + company(r) + " has been scheduled.")
                .detail("Interviewer", interviewerName(i))
                .note("Before your interview", isOnline(i)
                        ? "Test your camera, microphone and internet connection, and join 5 minutes early. "
                        + "Have your CV ready and read about the company and the role."
                        : "Please arrive 10 minutes early and bring a copy of your CV and your NIC. "
                        + "Read about the company and the role before you go.");

        addInterviewButton(email, i, "View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, a.getCandidate().getCandidateId(),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Interview Scheduled",
                "Your interview for the position of " + job(r)
                        + " has been scheduled for " + dateTime(i.getInterviewDateTime()) + ".",
                NotificationType.INTERVIEW_SCHEDULED, NotificationChannel.BOTH, email);
    }

    // Interview scheduled -> tell the assigned interviewer (now also by email). */
    public NotificationCreateDTO interviewAssignedToInterviewer(Interview i, Long officerId) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = interviewDetails(new NotificationEmail(), i)
                .subject("New interview: " + name(a.getCandidate()) + " for " + job(r) + " \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("You've been assigned a new interview.")
                .detail("Candidate", name(a.getCandidate()))
                .note("After the interview", "Mark the interview as completed in HireNova and submit your feedback, "
                        + "so the recruitment officer can make a recommendation.");

        addInterviewButton(email, i, "View my interviews", INTERVIEWER_INTERVIEWS);

        return build(RecipientType.INTERVIEWER, i.getInterviewer().getInterviewerId(),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "New Interview Assigned",
                "You have been assigned an interview for " + job(r) + " on " + dateTime(i.getInterviewDateTime()),
                NotificationType.INTERVIEW_SCHEDULED, NotificationChannel.BOTH, email);
    }

    // 24 hours before the interview (InterviewReminderJob) -> remind the candidate. */
    public NotificationCreateDTO interviewReminderToCandidate(Interview i) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = interviewDetails(new NotificationEmail(), i)
                .subject("Reminder: your interview for " + job(r) + " is coming up \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("This is a friendly reminder that your interview for "
                        + job(r) + " at " + company(r) + " is coming up soon.")
                .detail("Interviewer", interviewerName(i))
                .note("Be ready", isOnline(i)
                        ? "Test your camera, microphone and internet connection, and join 5 minutes early."
                        : "Please arrive 10 minutes early and bring a copy of your CV and your NIC.");

        addInterviewButton(email, i, "View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, a.getCandidate().getCandidateId(),
                SenderType.SYSTEM, null,
                "Interview Reminder",
                "Reminder: your interview for " + job(r) + " is on " + dateTime(i.getInterviewDateTime()) + ".",
                NotificationType.INTERVIEW_REMINDER, NotificationChannel.BOTH, email);
    }

    // 24 hours before the interview (InterviewReminderJob) -> remind the interviewer. */
    public NotificationCreateDTO interviewReminderToInterviewer(Interview i) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = interviewDetails(new NotificationEmail(), i)
                .subject("Reminder: interview with " + name(a.getCandidate()) + " \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("You have an interview coming up soon.")
                .detail("Candidate", name(a.getCandidate()))
                .note("After the interview", "Mark it as completed in HireNova and submit your feedback.");

        addInterviewButton(email, i, "View my interviews", INTERVIEWER_INTERVIEWS);

        return build(RecipientType.INTERVIEWER, i.getInterviewer().getInterviewerId(),
                SenderType.SYSTEM, null,
                "Interview Reminder",
                "Reminder: you have an interview for " + job(r) + " on " + dateTime(i.getInterviewDateTime()) + ".",
                NotificationType.INTERVIEW_REMINDER, NotificationChannel.BOTH, email);
    }

    // Interviewer completed the interview -> tell the RO. */
    public NotificationCreateDTO interviewCompletedToOfficer(Long officerId, Interview i) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Interview completed: " + name(a.getCandidate()) + " for " + job(r))
                .intro(interviewerName(i) + " has completed the interview with "
                        + name(a.getCandidate()) + " for " + job(r) + ".")
                .detail("Candidate", name(a.getCandidate()))
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Interviewer", interviewerName(i))
                .detail("Interview date", dateTime(i.getInterviewDateTime()))
                .note("Next step", "Review the interviewer's feedback and decide whether to recommend "
                        + "the candidate to the employer.")
                .button("Review feedback", RO_FEEDBACK);

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.INTERVIEWER, i.getInterviewer().getInterviewerId(),
                "Interview Completed",
                "Interview for " + job(r) + " has been completed by " + interviewerName(i) + ".",
                NotificationType.INTERVIEW_COMPLETED, NotificationChannel.BOTH, email);
    }

    // Interviewer completed the interview -> tell the candidate (bell only). */
    public NotificationCreateDTO interviewCompletedToCandidate(Interview i) {

        JobApplication a = i.getJobApplication();

        return build(RecipientType.CANDIDATE, a.getCandidate().getCandidateId(),
                SenderType.INTERVIEWER, i.getInterviewer().getInterviewerId(),
                "Interview Completed",
                "Your interview for " + job(a.getRecruitmentRequest()) + " has been completed. "
                        + "Please wait for your feedback.",
                NotificationType.INTERVIEW_COMPLETED, NotificationChannel.IN_APP, null);
    }

    // Interview cancelled (by the RO or by an admin) -> tell the candidate (now also by email). */
    public NotificationCreateDTO interviewCancelledToCandidate(Interview i, SenderType cancelledBy, Long senderId) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Interview cancelled: " + job(r) + " \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("We're sorry, but your interview for "
                        + job(r) + " at " + company(r) + " has been cancelled.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Was scheduled for", dateTime(i.getInterviewDateTime()))
                .detail("Type", typeLabel(i))
                .note("Please note", "You don't need to attend this interview. If a new time is arranged, "
                        + "you'll receive a new email with the details.")
                .button("View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, a.getCandidate().getCandidateId(),
                cancelledBy, senderId,
                "Interview Cancelled",
                "Your interview for " + job(r) + " has been cancelled" + byAdminSuffix(cancelledBy),
                NotificationType.INTERVIEW_CANCELLED, NotificationChannel.BOTH, email);
    }

    // Interview cancelled (by the RO or by an admin) -> tell the interviewer (now also by email). */
    public NotificationCreateDTO interviewCancelledToInterviewer(Interview i, SenderType cancelledBy, Long senderId) {

        JobApplication a = i.getJobApplication();
        RecruitmentRequest r = a.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Interview cancelled: " + name(a.getCandidate()) + " \u00B7 " + shortDate(i.getInterviewDateTime()))
                .intro("The interview with " + name(a.getCandidate()) + " for " + job(r) + " has been cancelled.")
                .detail("Candidate", name(a.getCandidate()))
                .detail("Position", job(r))
                .detail("Was scheduled for", dateTime(i.getInterviewDateTime()))
                .note("Please note", "This interview has been removed from your schedule.")
                .button("View my interviews", INTERVIEWER_INTERVIEWS);

        return build(RecipientType.INTERVIEWER, i.getInterviewer().getInterviewerId(),
                cancelledBy, senderId,
                "Interview Cancelled",
                "The interview for " + job(r) + " has been cancelled" + byAdminSuffix(cancelledBy),
                NotificationType.INTERVIEW_CANCELLED, NotificationChannel.BOTH, email);
    }

    // An admin cancelled an interview -> tell the RO (bell only).
    public NotificationCreateDTO interviewCancelledByAdminToOfficer(Long officerId, Interview i, Long adminId) {

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.ADMIN, adminId,
                "Interview Cancelled by Admin",
                "The interview for " + job(i.getJobApplication().getRecruitmentRequest())
                        + " has been cancelled by the administrator.",
                NotificationType.INTERVIEW_CANCELLED, NotificationChannel.IN_APP, null);
    }

    // Interviewer submitted feedback -> tell the RO (bell only). */
    public NotificationCreateDTO feedbackSubmittedToOfficer(Long officerId, Interview i, Long interviewerId) {

        JobApplication a = i.getJobApplication();

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.INTERVIEWER, interviewerId,
                "Interview Feedback Submitted",
                "Interview feedback has been submitted for " + name(a.getCandidate())
                        + " for the position " + job(a.getRecruitmentRequest()),
                NotificationType.FEEDBACK_SUBMITTED, NotificationChannel.IN_APP, null);
    }


    // RECOMMENDATIONS & HIRING //

    // RO recommended one candidate -> tell the employer.
    public NotificationCreateDTO candidateRecommendedToEmployer(JobApplication application, Long officerId) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Candidate recommended for " + job(r) + ": " + name(c))
                .intro("Our recruitment officer has interviewed and recommended " + name(c)
                        + " for your " + job(r) + " position.")
                .detail("Candidate", name(c))
                .detail("Position", job(r))
                .detail("Status", "Recommended")
                .note("Next step", "Review the candidate's profile, CV and interview feedback, "
                        + "then choose Hire or Reject.")
                .button("Review candidate", EMPLOYER_RECOMMENDED);

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Candidate Recommended",
                "Candidate " + name(c) + " has been recommended for the position of " + job(r)
                        + ". Please review the candidate details and interview feedback.",
                NotificationType.CANDIDATE_RECOMMENDED, NotificationChannel.BOTH, email);
    }


     // RO recommended several candidates at once ---> ONE bell notification to the employer.
    public NotificationCreateDTO candidatesRecommendedToEmployer(RecruitmentRequest r, int count, Long officerId) {

        return build(RecipientType.EMPLOYER, employerId(r),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Candidates Recommended",
                count + " candidates have been recommended for the position of " + job(r)
                        + ". Please review their profiles, CVs and interview feedback.",
                NotificationType.CANDIDATE_RECOMMENDED, NotificationChannel.IN_APP, null);
    }

    // RO recommended the candidate -> tell the candidate.
    public NotificationCreateDTO applicationRecommendedToCandidate(JobApplication application, Long officerId) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("You've been recommended for " + job(r) + " at " + company(r))
                .intro("Well done! After your interview, our recruitment team has "
                        + "recommended you to " + company(r) + " for the " + job(r) + " position.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Status", "Recommended to the employer")
                .note("What happens next", "The employer will review your profile and interview feedback "
                        + "and make the final decision. We'll email you as soon as they decide.")
                .button("View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, c.getCandidateId(),
                SenderType.RECRUITMENT_OFFICER, officerId,
                "Application Recommended",
                "Your application for the position of " + job(r) + " has been recommended to the employer.",
                NotificationType.CANDIDATE_RECOMMENDED, NotificationChannel.BOTH, email);
    }

    // Employer selected (hired) the candidate -> tell the candidate.
    public NotificationCreateDTO candidateSelected(JobApplication application) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();
        Employer e = r.getEmployer();

        NotificationEmail email = new NotificationEmail()
                .subject("Congratulations! You've been selected for " + job(r) + " at " + company(r))
                .intro("Congratulations! " + company(r)
                        + " has selected you for the " + job(r) + " position.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Employment type", r.getEmploymentType())
                .detail("Location", r.getLocation())
                .detail("Contact person", e != null && e.getCompanyProfile() != null ? e.getCompanyProfile().getContactPerson() : null)
                .detail("Employer email", e != null ? e.getEmail() : null)
                .detail("Employer phone", e != null ? e.getContactNumber() : null)
                .note("What happens next", "The employer will contact you about the offer, your start date "
                        + "and any documents they need. You can also contact them using the details above.")
                .button("View my applications", CANDIDATE_APPLICATIONS);

        return build(RecipientType.CANDIDATE, c.getCandidateId(),
                SenderType.EMPLOYER, employerId(r),
                "Congratulations! You Have Been Selected",
                "Congratulations " + c.getFirstName()
                        + "! You have been selected for the position of " + job(r) + ".",
                NotificationType.CANDIDATE_SELECTED, NotificationChannel.BOTH, email);
    }

    //Employer hired the candidate -> tell the RO (bell only).
    public NotificationCreateDTO candidateHiredToOfficer(Long officerId, JobApplication application) {

        RecruitmentRequest r = application.getRecruitmentRequest();

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "Candidate Hired",
                "Employer has hired candidate " + name(application.getCandidate()) + " for the position of " + job(r),
                NotificationType.CANDIDATE_SELECTED, NotificationChannel.IN_APP, null);
    }

    // Employer did not select the candidate -> tell the candidate (now also by email).
    public NotificationCreateDTO candidateNotSelected(JobApplication application) {

        Candidate c = application.getCandidate();
        RecruitmentRequest r = application.getRecruitmentRequest();

        NotificationEmail email = new NotificationEmail()
                .subject("Update on your application for " + job(r) + " at " + company(r))
                .intro("Thank you for your time and effort during the process for " + job(r) + " at "
                        + company(r) + ". After reviewing all candidates, the employer has decided "
                        + "not to move forward with your application.")
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Status", "Not selected")
                .note("Keep going", "Reaching the final stage is a strong result. "
                        + "Keep your profile up to date and apply for other roles that match your skills.")
                .button("Browse other jobs", CANDIDATE_JOBS);

        return build(RecipientType.CANDIDATE, c.getCandidateId(),
                SenderType.EMPLOYER, employerId(r),
                "Application Update",
                "Your application for the position of " + job(r) + " has not been selected by the employer.",
                NotificationType.CANDIDATE_REJECTED, NotificationChannel.BOTH, email);
    }

    // Employer rejected the candidate -> tell the RO (bell only).
    public NotificationCreateDTO candidateRejectedToOfficer(Long officerId, JobApplication application) {

        RecruitmentRequest r = application.getRecruitmentRequest();

        return build(RecipientType.RECRUITMENT_OFFICER, officerId,
                SenderType.EMPLOYER, employerId(r),
                "Candidate Rejected",
                "Employer has rejected candidate " + name(application.getCandidate()) + " for the position of " + job(r),
                NotificationType.CANDIDATE_REJECTED, NotificationChannel.IN_APP, null);
    }



    // NOTIFICATION OBJECT ASSEMBLED
    private NotificationCreateDTO build(
            RecipientType recipientType, Long recipientId,
            SenderType senderType, Long senderId,
            String title, String message,
            NotificationType type, NotificationChannel channel,
            NotificationEmail emailContent) {

        NotificationCreateDTO dto = new NotificationCreateDTO();
        dto.setRecipientType(recipientType);
        dto.setRecipientId(recipientId);
        dto.setSenderType(senderType);
        dto.setSenderId(senderId);
        dto.setTitle(title);
        dto.setMessage(message);
        dto.setNotificationType(type);
        dto.setChannel(channel);
        dto.setEmailContent(emailContent);
        return dto;
    }



    // SHARED PIECES
    // The job details box used by the recruitment-request emails. */
    private NotificationEmail requestSummary(NotificationEmail email, RecruitmentRequest r) {
        return email
                .detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Industry", r.getIndustry() != null ? r.getIndustry().getIndustryName() : null)
                .detail("Vacancies", r.getNumberOfVacancies())
                .detail("Employment type", r.getEmploymentType())
                .detail("Location", r.getLocation())
                .detail("Salary range", r.getSalaryRange())
                .detail("Application deadline", r.getApplicationDeadline());
    }

    // The interview details box: what, when, how.
    private NotificationEmail interviewDetails(NotificationEmail email, Interview i) {
        RecruitmentRequest r = i.getJobApplication().getRecruitmentRequest();
        email.detail("Position", job(r))
                .detail("Company", company(r))
                .detail("Date", date(i.getInterviewDateTime()))
                .detail("Time", time(i.getInterviewDateTime()) + " (Sri Lanka time)")
                .detail("Type", typeLabel(i));
        if (isOnline(i)) {
            email.detail("Meeting link", i.getMeetingLink());
        } else {
            email.detail("Location", i.getLocation());
        }
        return email;
    }

    // Online interview with a valid link -> "Join meeting"; otherwise a button to the right page. */
    private void addInterviewButton(NotificationEmail email, Interview i, String fallbackText, String fallbackPage) {
        String link = i.getMeetingLink();
        if (isOnline(i) && link != null && (link.startsWith("https://") || link.startsWith("http://"))) {
            email.button("Join meeting", link);
        } else {
            email.button(fallbackText, fallbackPage);
        }
    }

    private boolean isOnline(Interview i) {
        return i.getInterviewType() == InterviewType.ONLINE;
    }

    private String typeLabel(Interview i) {
        if (i.getInterviewType() == null) return null;
        return i.getInterviewType() == InterviewType.ONLINE ? "Online" : "On-site";
    }

    private String interviewerName(Interview i) {
        Interviewer iv = i.getInterviewer();
        return iv == null ? "The interviewer" : (iv.getFirstName() + " " + iv.getLastName()).trim();
    }

    private String job(RecruitmentRequest r) {
        return r == null || r.getJobTitle() == null ? "this position" : r.getJobTitle();
    }

    private String company(RecruitmentRequest r) {
        if (r != null && r.getEmployer() != null && r.getEmployer().getCompanyProfile() != null
                && r.getEmployer().getCompanyProfile().getCompanyName() != null) {
            return r.getEmployer().getCompanyProfile().getCompanyName();
        }
        return "the employer";
    }

    private Long employerId(RecruitmentRequest r) {
        return r.getEmployer() != null ? r.getEmployer().getEmployerId() : null;
    }

    private String name(Candidate c) {
        return c == null ? "A candidate" : (c.getFirstName() + " " + c.getLastName()).trim();
    }


    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH);

    private String date(LocalDateTime d) { return d == null ? "" : d.format(DATE); }
    private String time(LocalDateTime d) { return d == null ? "" : d.format(TIME); }
    private String shortDate(LocalDateTime d) { return d == null ? "" : d.format(SHORT); }
    private String dateTime(LocalDateTime d) { return d == null ? "" : date(d) + " at " + time(d); }

    private String byAdminSuffix(SenderType cancelledBy) {
        return cancelledBy == SenderType.ADMIN ? " by the administrator." : ".";
    }
}