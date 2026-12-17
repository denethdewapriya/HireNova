package com.company.HireNova.Service.Notification;

import com.company.HireNova.DTO.Notification.NotificationEmail;
import com.company.HireNova.Entity.Candidate.Candidate;
import com.company.HireNova.Entity.Candidate.JobApplication;
import com.company.HireNova.Entity.Interviewer.InterviewFeedback;
import com.company.HireNova.Entity.Notification.NotificationType;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Repository.Interviewer.InterviewFeedbackRepository;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.List;

import static com.company.HireNova.Service.Notification.EmailTemplates.esc;


@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    private final InterviewFeedbackRepository interviewFeedbackRepository;
    private final EmailTemplates templates;


    // =====================================================
    // OTP EMAIL
    // =====================================================
    public void sendOtpEmail(String recipientEmail, String otp) {

        String code = esc(otp);

        String body =
                templates.paragraph("Hello,")
                        + templates.paragraph("Use this code to verify your email address and finish creating your HireNova account:")
                        + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:22px 0;\"><tr>"
                        + "<td style=\"background:#eef2ff;border:1px dashed #a5b4fc;border-radius:14px;padding:16px 28px;"
                        + "font-family:'Courier New',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#3730a3;\">"
                        + code + "</td></tr></table>"
                        + "<p style=\"margin:0 0 14px 0;\">This code expires in <strong style=\"color:#0f172a;\">10 minutes</strong>.</p>"
                        + "<p style=\"margin:0;font-size:13px;color:#8a94a8;\">Didn't try to sign up? You can safely ignore this email; "
                        + "nobody can use your email address without this code.</p>";

        String html = templates.layout(
                "Your HireNova verification code is " + otp,
                new EmailTemplates.Theme("Email verification", "#4338ca", "#e0e7ff"),
                "Verify your email",
                body,
                null, null);

        String text = "Your HireNova verification code is: " + otp
                + "\n\nThis code will expire in 10 minutes.";

        send(recipientEmail, "Your HireNova verification code: " + otp, html, text);
    }


    // =====================================================
    // PASSWORD RESET CODE + "PASSWORD CHANGED" NOTICE
    // =====================================================
    public void sendPasswordResetEmail(String recipientEmail, String code) {

        String body =
                templates.paragraph("Hello,")
                        + templates.paragraph("We received a request to reset your HireNova password. Enter this code on the reset page:")
                        + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:22px 0;\"><tr>"
                        + "<td style=\"background:#eef2ff;border:1px dashed #a5b4fc;border-radius:14px;padding:16px 28px;"
                        + "font-family:'Courier New',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#3730a3;\">"
                        + esc(code) + "</td></tr></table>"
                        + "<p style=\"margin:0 0 14px 0;\">This code expires in <strong style=\"color:#0f172a;\">10 minutes</strong>.</p>"
                        + "<p style=\"margin:0;font-size:13px;color:#8a94a8;\">Didn't ask for this? You can ignore this email. "
                        + "Your password stays the same, and nobody can change it without this code.</p>";

        String html = templates.layout(
                "Your HireNova password reset code is " + code,
                new EmailTemplates.Theme("Password reset", "#4338ca", "#e0e7ff"),
                "Reset your password",
                body,
                null, null);

        String text = "Your HireNova password reset code is: " + code
                + "\n\nThis code will expire in 10 minutes."
                + "\nIf you did not ask for this, ignore this email - your password stays the same.";

        send(recipientEmail, "Your HireNova password reset code: " + code, html, text);
    }

    public void sendPasswordChangedEmail(String recipientEmail) {

        String body =
                templates.paragraph("Hello,")
                        + templates.paragraph("The password of your HireNova account was just changed.")
                        + templates.noteBox("Was this not you?",
                        "Reset your password straight away with \"Forgot password\" on the login page, "
                                + "and contact the HireNova support team.",
                        templates.themeFor(NotificationType.SYSTEM_ALERT));

        String html = templates.layout(
                "Your HireNova password was changed",
                new EmailTemplates.Theme("Security", "#b45309", "#fef3c7"),
                "Your password was changed",
                body,
                "Log in", templates.frontendUrl() + "/login.html");

        String text = "The password of your HireNova account was just changed."
                + "\n\nWas this not you? Use \"Forgot password\" on the login page right away and contact HireNova support."
                + "\n\nLog in: " + templates.frontendUrl() + "/login.html";

        send(recipientEmail, "Your HireNova password was changed", html, text);
    }


    // =====================================================
    // NOTIFICATION EMAIL
    // =====================================================

    /** Old signature, still works (used when re-sending a notification). */
    public void sendNotificationEmail(String recipientEmail, String subject, String messageText) {
        sendNotificationEmail(recipientEmail, subject, messageText, null, null, null, null);
    }

    /** Without extra email content (basic branded email). */
    public void sendNotificationEmail(
            String recipientEmail, String subject, String messageText,
            NotificationType type, RecipientType recipientType, String recipientName) {
        sendNotificationEmail(recipientEmail, subject, messageText, type, recipientType, recipientName, null);
    }

    /**
     * Branded notification email.
     *
     * @param title         notification title (the email heading)
     * @param messageText   the short notification message (used when there is no intro)
     * @param type          decides the coloured badge (green approved, red rejected, ...)
     * @param recipientType decides which login page the default button opens
     * @param recipientName used in the greeting ("Hi Nimal,"); null = "Hello,"
     * @param extra         optional rich content from NotificationFactory:
     *                      subject, intro, details box, note box and button
     */
    public void sendNotificationEmail(
            String recipientEmail,
            String title,
            String messageText,
            NotificationType type,
            RecipientType recipientType,
            String recipientName,
            NotificationEmail extra) {

        EmailTemplates.Theme theme = templates.themeFor(type);

        String greeting = (recipientName == null || recipientName.isBlank())
                ? "Hello,"
                : "Hi " + recipientName.trim() + ",";

        String intro = extra != null && extra.getIntro() != null ? extra.getIntro() : messageText;

        // ---- button: a full https link (e.g. a meeting) or a page of the site ----
        String buttonText = "Open HireNova";
        String buttonUrl = loginUrl(recipientType);
        if (extra != null && extra.getButtonText() != null && extra.getButtonLink() != null) {
            buttonText = extra.getButtonText();
            String link = extra.getButtonLink();
            buttonUrl = (link.startsWith("https://") || link.startsWith("http://"))
                    ? link
                    : templates.frontendUrl() + "/" + link;
        }

        String body =
                templates.paragraph(greeting)
                        + "<p style=\"margin:0 0 6px 0;font-size:16px;color:#0f172a;\">" + esc(intro) + "</p>"
                        + (extra != null ? templates.detailsTable(extra.getDetails()) : "")
                        + (extra != null ? templates.noteBox(extra.getNoteTitle(), extra.getNoteText(), theme) : "")
                        + (extra == null ? templates.paragraph("Log in to HireNova to see the details and take any next steps.") : "");

        String html = templates.layout(intro, theme, title, body, buttonText, buttonUrl);

        // ---- plain-text version ----
        StringBuilder text = new StringBuilder(greeting).append("\n\n").append(intro).append("\n");
        if (extra != null) {
            for (java.util.Map.Entry<String, String> row : extra.getDetails().entrySet()) {
                text.append("\n").append(row.getKey()).append(": ").append(row.getValue());
            }
            if (extra.getNoteText() != null) {
                text.append("\n\n").append(extra.getNoteTitle() != null ? extra.getNoteTitle() + ": " : "")
                        .append(extra.getNoteText());
            }
        }
        text.append("\n\n").append(buttonText).append(": ").append(buttonUrl)
                .append("\n\nThe HireNova Team");

        String subject = extra != null && extra.getSubject() != null ? extra.getSubject() : title;

        send(recipientEmail, subject + " | HireNova", html, text.toString());
    }


    // =====================================================
    // CANDIDATE RECOMMENDATION EMAIL (to the employer)
    // =====================================================
    public void sendRecommendationEmail(
            String recipientEmail,
            String jobTitle,
            List<JobApplication> applications) {

        StringBuilder cards = new StringBuilder();
        StringBuilder text = new StringBuilder();

        int number = 1;

        for (JobApplication application : applications) {

            Candidate candidate = application.getCandidate();
            String candidateName = candidate.getFirstName() + " " + candidate.getLastName();

            // Find this candidate's interview feedback
            String rating = "N/A";
            String technicalSkills = "N/A";
            String communicationSkills = "N/A";
            String comments = "No feedback available";

            List<InterviewFeedback> feedbackList =
                    interviewFeedbackRepository
                            .findByInterviewJobApplicationRecruitmentRequestRequestId(
                                    application.getRecruitmentRequest().getRequestId());

            for (InterviewFeedback feedback : feedbackList) {
                // null-safe: skip feedback rows whose interview/application is missing
                if (feedback.getInterview() == null
                        || feedback.getInterview().getJobApplication() == null
                        || !application.getApplicationId().equals(
                        feedback.getInterview().getJobApplication().getApplicationId())) {
                    continue;
                }

                rating = feedback.getRating() != null ? feedback.getRating() + " / 5" : "N/A";
                technicalSkills = feedback.getTechnicalSkills() != null ? feedback.getTechnicalSkills() : "N/A";
                communicationSkills = feedback.getCommunicationSkills() != null ? feedback.getCommunicationSkills() : "N/A";
                comments = feedback.getComments() != null ? feedback.getComments() : "No comments";
                break;
            }

            cards.append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" ")
                    .append("style=\"margin:0 0 14px 0;border:1px solid #e4e7ef;border-radius:14px;\">")
                    .append("<tr><td style=\"padding:18px 20px;\">")

                    // name + rating
                    .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>")
                    .append("<td style=\"font-size:16px;font-weight:700;color:#0f172a;\">")
                    .append(number).append(". ").append(esc(candidateName)).append("</td>")
                    .append("<td align=\"right\"><span style=\"display:inline-block;padding:4px 10px;border-radius:999px;")
                    .append("background:#fef3c7;color:#b45309;font-size:12px;font-weight:700;\">&#9733; ")
                    .append(esc(rating)).append("</span></td></tr></table>")

                    .append(detail("Technical skills", technicalSkills))
                    .append(detail("Communication skills", communicationSkills))
                    .append(detail("Interviewer comments", comments))
                    .append("</td></tr></table>");

            text.append(number).append(". ").append(candidateName)
                    .append(" (rating: ").append(rating).append(")\n");

            number++;
        }

        String body =
                templates.paragraph("Hello,")
                        + "<p style=\"margin:0 0 20px 0;\">Our recruitment officer has recommended "
                        + "<strong style=\"color:#0f172a;\">" + applications.size() + " candidate"
                        + (applications.size() == 1 ? "" : "s") + "</strong> for the position of "
                        + "<strong style=\"color:#0f172a;\">" + esc(jobTitle) + "</strong>.</p>"
                        + cards
                        + "<p style=\"margin:18px 0 0 0;\">Please review their profiles, CVs and interview feedback "
                        + "before making your final <strong style=\"color:#0f172a;\">Hire / Reject</strong> decision.</p>";

        String html = templates.layout(
                applications.size() + " candidates recommended for " + jobTitle,
                templates.themeFor(NotificationType.CANDIDATE_RECOMMENDED),
                "Recommended candidates for " + jobTitle,
                body,
                "Review candidates",
                templates.frontendUrl() + "/recommended-candidates.html");

        String plain = "Our recruitment officer has recommended " + applications.size()
                + " candidates for " + jobTitle + ":\n\n" + text
                + "\nReview them in HireNova: " + templates.frontendUrl() + "/recommended-candidates.html";

        send(recipientEmail, "Recommended candidates for " + jobTitle + " | HireNova", html, plain);
    }


    // =====================================================
    // HELPERS
    // =====================================================

    private String detail(String label, String value) {
        return "<p style=\"margin:12px 0 0 0;font-size:14px;line-height:1.6;\">"
                + "<span style=\"display:block;font-size:12px;font-weight:700;color:#8a94a8;"
                + "text-transform:uppercase;letter-spacing:.3px;\">" + esc(label) + "</span>"
                + "<span style=\"color:#334155;\">" + esc(value) + "</span></p>";
    }

    /** Candidates and employers log in on login.html, staff on staff-login.html. */
    private String loginUrl(RecipientType recipientType) {
        String page = (recipientType == null
                || recipientType == RecipientType.CANDIDATE
                || recipientType == RecipientType.EMPLOYER)
                ? "/login.html"
                : "/staff-login.html";
        return templates.frontendUrl() + page;
    }

    /** Sends one email with an HTML version and a plain-text version. */
    @org.springframework.beans.factory.annotation.Value("${BREVO_API_KEY:}")
    private String brevoKey;

    @org.springframework.beans.factory.annotation.Value("${MAIL_USERNAME:}")
    private String senderAddress;

    private void send(String to, String subject, String html, String plainText) {
        if (!brevoKey.isBlank()) {
            var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
            factory.setConnectTimeout(5000);
            factory.setReadTimeout(10000);
            try {
                org.springframework.web.client.RestClient.builder().requestFactory(factory).build()
                    .post().uri("https://api.brevo.com/v3/smtp/email")
                    .header("api-key", brevoKey)
                    .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                    .body(java.util.Map.of(
                        "sender", java.util.Map.of("email", senderAddress, "name", "HireNova"),
                        "to", List.of(java.util.Map.of("email", to)),
                        "subject", subject, "htmlContent", html, "textContent", plainText))
                    .retrieve().toBodilessEntity();
            } catch (org.springframework.web.client.RestClientException ex) {
                throw new IllegalStateException("Email delivery failed. Check the provider settings.");
            }
            return;
        }


        MimeMessage message = mailSender.createMimeMessage();

        try {
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(plainText, html);   // plain text + HTML
            mailSender.send(message);

        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send email: " + e.getMessage(), e);
        }
    }
}