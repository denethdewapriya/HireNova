package com.company.HireNova.Service.Notification;

import com.company.HireNova.Entity.Notification.NotificationType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Year;


@Component
public class EmailTemplates {

    // ---- Brand (same values as the website's style.css) ----
    static final String FONT = "'Plus Jakarta Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    static final String INK = "#0b1026";        // dark navy header
    static final String TEXT = "#0f172a";       // headings
    static final String TEXT_2 = "#475569";     // body text
    static final String MUTED = "#8a94a8";      // footer text
    static final String BG = "#f6f7fb";         // page background
    static final String BORDER = "#e4e7ef";
    static final String PRIMARY = "#4f46e5";    // indigo
    static final String VIOLET = "#7c3aed";

    /** Where the frontend runs, used for the buttons. Override with hirenova.frontend-url. */
    @Value("${hirenova.frontend-url:http://localhost:5500}")
    private String frontendUrl;

    public String frontendUrl() {
        return frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }


    // =====================================================
    // THEME PER NOTIFICATION TYPE (badge text + colours)
    // =====================================================

    /** A badge: label, text colour, background colour. */
    public record Theme(String label, String color, String soft) { }

    private static final Theme GREEN  = new Theme("", "#15803d", "#dcfce7");
    private static final Theme ROSE   = new Theme("", "#be123c", "#ffe4e6");
    private static final Theme SKY    = new Theme("", "#0369a1", "#e0f2fe");
    private static final Theme VIOLET_T = new Theme("", "#6d28d9", "#ede9fe");
    private static final Theme AMBER  = new Theme("", "#b45309", "#fef3c7");
    private static final Theme INDIGO = new Theme("", "#4338ca", "#e0e7ff");

    public Theme themeFor(NotificationType type) {
        if (type == null) return with(INDIGO, "Update");
        switch (type) {
            case APPLICATION_SUBMITTED:          return with(INDIGO, "New application");
            case APPLICATION_SHORTLISTED:        return with(GREEN, "Shortlisted");
            case APPLICATION_REJECTED:           return with(ROSE, "Application update");
            case INTERVIEW_SCHEDULED:            return with(SKY, "Interview scheduled");
            case INTERVIEW_UPDATED:              return with(SKY, "Interview updated");
            case INTERVIEW_REMINDER:             return with(SKY, "Interview reminder");
            case INTERVIEW_COMPLETED:            return with(SKY, "Interview completed");
            case INTERVIEW_CANCELLED:            return with(ROSE, "Interview cancelled");
            case FEEDBACK_SUBMITTED:             return with(INDIGO, "Interview feedback");
            case RECRUITMENT_REQUEST_SUBMITTED:  return with(INDIGO, "Request submitted");
            case RECRUITMENT_REQUEST_UPDATED:    return with(INDIGO, "Request updated");
            case RECRUITMENT_REQUEST_CANCELLED:  return with(ROSE, "Request cancelled");
            case RECRUITMENT_REQUEST_APPROVED:   return with(GREEN, "Request approved");
            case RECRUITMENT_REQUEST_REJECTED:   return with(ROSE, "Request not approved");
            case CANDIDATE_SELECTED:             return with(GREEN, "Selected");
            case CANDIDATE_REJECTED:             return with(ROSE, "Application update");
            case CANDIDATE_RECOMMENDED:          return with(VIOLET_T, "Recommendation");
            case PREMIUM_PACKAGE_PURCHASED:      return with(AMBER, "Premium");
            case SYSTEM_ALERT:                   return with(AMBER, "Alert");
            default:                             return with(INDIGO, "Update");
        }
    }

    private static Theme with(Theme t, String label) {
        return new Theme(label, t.color(), t.soft());
    }


    // =====================================================
    // LAYOUT
    // =====================================================

    /**
     * The full email page.
     *
     * @param preheader  short text shown next to the subject in the inbox list
     * @param badge      coloured pill above the title (may be null)
     * @param title      big heading
     * @param bodyHtml   the main content (already safe HTML)
     * @param buttonText call-to-action text (null = no button)
     * @param buttonUrl  call-to-action link
     */
    public String layout(String preheader, Theme badge, String title, String bodyHtml,
                         String buttonText, String buttonUrl) {

        String badgeHtml = badge == null ? "" :
                "<div style=\"margin:0 0 14px 0;\">"
                        + "<span style=\"display:inline-block;padding:5px 12px;border-radius:999px;"
                        + "background:" + badge.soft() + ";color:" + badge.color() + ";"
                        + "font-size:12px;font-weight:700;letter-spacing:.3px;text-transform:uppercase;\">"
                        + esc(badge.label()) + "</span></div>";

        String accent = badge == null ? PRIMARY : badge.color();

        String buttonHtml = buttonText == null ? "" :
                "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:28px 0 4px 0;\"><tr>"
                        + "<td style=\"border-radius:12px;background:" + PRIMARY + ";"
                        + "background-image:linear-gradient(135deg,#4f46e5 0%,#7c3aed 55%,#a855f7 100%);\">"
                        + "<a href=\"" + esc(buttonUrl) + "\" target=\"_blank\" "
                        + "style=\"display:inline-block;padding:13px 26px;font-family:" + FONT + ";"
                        + "font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;\">"
                        + esc(buttonText) + " &rarr;</a></td></tr></table>";

        return "<!DOCTYPE html><html lang=\"en\"><head>"
                + "<meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<meta name=\"color-scheme\" content=\"light\"><title>" + esc(title) + "</title>"
                + "<link href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap\" rel=\"stylesheet\">"
                + "</head>"
                + "<body style=\"margin:0;padding:0;background:" + BG + ";\">"

                // hidden inbox preview text
                + "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;\">"
                + esc(preheader) + "</div>"

                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:" + BG + ";\">"
                + "<tr><td align=\"center\" style=\"padding:32px 16px;\">"

                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" "
                + "style=\"max-width:600px;background:#ffffff;border:1px solid " + BORDER + ";border-radius:18px;overflow:hidden;\">"

                // ---- header ----
                + "<tr><td style=\"background:" + INK + ";padding:22px 32px;\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>"
                + "<td style=\"font-family:" + FONT + ";font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-.3px;\">"
                + "Hire<span style=\"color:#a5b4fc;\">Nova</span></td>"
                + "<td align=\"right\" style=\"font-family:" + FONT + ";font-size:12px;color:#a5abba;\">Smart recruitment, simplified</td>"
                + "</tr></table></td></tr>"

                // ---- accent line in the badge colour ----
                + "<tr><td style=\"height:4px;line-height:4px;font-size:0;background:" + accent + ";\">&nbsp;</td></tr>"

                // ---- content ----
                + "<tr><td style=\"padding:32px 32px 28px 32px;font-family:" + FONT + ";\">"
                + badgeHtml
                + "<h1 style=\"margin:0 0 18px 0;font-family:" + FONT + ";font-size:24px;line-height:1.3;font-weight:800;color:" + TEXT + ";\">"
                + esc(title) + "</h1>"
                + "<div style=\"font-family:" + FONT + ";font-size:15px;line-height:1.7;color:" + TEXT_2 + ";\">"
                + bodyHtml + "</div>"
                + buttonHtml
                + "</td></tr>"

                // ---- signature ----
                + "<tr><td style=\"padding:0 32px 28px 32px;font-family:" + FONT + ";font-size:14px;line-height:1.6;color:" + TEXT_2 + ";\">"
                + "Regards,<br><strong style=\"color:" + TEXT + ";\">The HireNova Team</strong></td></tr>"

                // ---- footer ----
                + "<tr><td style=\"background:#f8fafc;border-top:1px solid " + BORDER + ";padding:18px 32px;"
                + "font-family:" + FONT + ";font-size:12px;line-height:1.6;color:" + MUTED + ";\">"
                + "You're receiving this email because you have a HireNova account. "
                + "This is an automated message, so please don't reply.<br>"
                + "&copy; " + Year.now().getValue() + " HireNova Recruitment Solutions"
                + "</td></tr>"

                + "</table>"
                + "</td></tr></table></body></html>";
    }


    // =====================================================
    // SMALL HELPERS
    // =====================================================

    /** A grey box with label / value rows (date, time, position, ...). */
    public String detailsTable(java.util.Map<String, String> details) {
        if (details == null || details.isEmpty()) return "";
        StringBuilder rows = new StringBuilder();
        boolean first = true;
        for (java.util.Map.Entry<String, String> row : details.entrySet()) {
            String border = first ? "" : "border-top:1px solid " + BORDER + ";";
            String value = esc(row.getValue());
            // make links clickable (only real http/https links)
            if (row.getValue().startsWith("https://") || row.getValue().startsWith("http://")) {
                value = "<a href=\"" + value + "\" target=\"_blank\" style=\"color:" + PRIMARY
                        + ";text-decoration:underline;word-break:break-all;\">" + value + "</a>";
            }
            rows.append("<tr>")
                    .append("<td valign=\"top\" style=\"").append(border).append("padding:11px 16px;width:38%;")
                    .append("font-family:").append(FONT).append(";font-size:13px;font-weight:600;color:").append(MUTED).append(";\">")
                    .append(esc(row.getKey())).append("</td>")
                    .append("<td valign=\"top\" style=\"").append(border).append("padding:11px 16px;")
                    .append("font-family:").append(FONT).append(";font-size:14px;font-weight:600;color:").append(TEXT).append(";\">")
                    .append(value).append("</td></tr>");
            first = false;
        }
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" "
                + "style=\"margin:18px 0 6px 0;background:#f8fafc;border:1px solid " + BORDER + ";border-radius:12px;\">"
                + rows + "</table>";
    }

    /** A highlighted box for "What happens next" / "Before your interview" etc. */
    public String noteBox(String title, String text, Theme theme) {
        if (text == null || text.isBlank()) return "";
        String color = theme != null ? theme.color() : PRIMARY;
        String soft = theme != null ? theme.soft() : "#e0e7ff";
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:18px 0 0 0;\"><tr>"
                + "<td style=\"background:" + soft + ";border-left:4px solid " + color + ";border-radius:10px;padding:14px 16px;"
                + "font-family:" + FONT + ";font-size:14px;line-height:1.6;color:" + TEXT + ";\">"
                + (title == null ? "" : "<strong style=\"display:block;margin-bottom:4px;color:" + color + ";\">" + esc(title) + "</strong>")
                + esc(text) + "</td></tr></table>";
    }

    /** A paragraph of (escaped) text. */
    public String paragraph(String text) {
        return "<p style=\"margin:0 0 14px 0;\">" + esc(text) + "</p>";
    }

    /** Escapes text so names/job titles typed by users can't break the email's HTML. */
    public static String esc(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}