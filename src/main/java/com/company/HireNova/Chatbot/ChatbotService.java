package com.company.HireNova.Chatbot;

import com.company.HireNova.Chatbot.ChatReplyDTO;
import com.company.HireNova.Chatbot.Faq;
import com.company.HireNova.Chatbot.UnansweredQuestion;
import com.company.HireNova.Entity.Notification.Notification;
import com.company.HireNova.Entity.Notification.RecipientType;
import com.company.HireNova.Repository.Candidate.CandidateRepository;
import com.company.HireNova.Repository.Employer.EmployerRepository;
import com.company.HireNova.Repository.Notification.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * The HireNova assistant (24/7 FAQ chatbot).
 * The matching itself is in FaqMatcher; this class reads the FAQs from the database,
 * builds the reply and remembers the questions it could not answer.
 */
@Service
@RequiredArgsConstructor
public class ChatbotService {

    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("dd MMM, HH:mm");

    private final FaqRepository faqRepository;
    private final UnansweredQuestionRepository unansweredRepository;
    private final CandidateRepository candidateRepository;
    private final EmployerRepository employerRepository;
    private final NotificationRepository notificationRepository;


    // CHAT
    @Transactional
    public ChatReplyDTO chat(String message, String loginAudience, String email) {

        String text = message == null ? "" : message.trim();
        List<FaqMatcher.Entry> entries = entries();
        String audience = FaqMatcher.effectiveAudience(loginAudience, text);

        switch (FaqMatcher.detectIntent(text)) {

            case GREETING:
                return reply("Hi! I'm the HireNova assistant and I'm here 24/7. Ask me a question or tap one below.",
                        entries, audience, 5);

            case THANKS:
                return reply("You're welcome! Is there anything else I can help you with?",
                        entries, audience, 4);

            case GOODBYE:
                return reply("Goodbye! Come back any time, I'm here 24/7.", entries, audience, 0);

            case HELP:
                return reply("I can answer questions about joining HireNova, jobs and applications, interviews, "
                                + "notifications, payments and Premium. Tap a question or type your own.",
                        entries, audience, 6);

            case MY_NOTIFICATIONS:
                return myNotifications(loginAudience, email, entries, audience);

            default:
                break;
        }

        FaqMatcher.Match match = FaqMatcher.bestMatch(text, entries, audience);

        if (match == null) {
            rememberUnanswered(text, audience);
            ChatReplyDTO fallback = reply("Sorry, I couldn't find an answer to that. I can help with questions like "
                    + "these, or you can contact the HireNova admin team.", entries, audience, 5);
            fallback.setMatched(false);
            return fallback;
        }

        Long faqId = match.entry().id();
        Faq faq = faqRepository.findById(faqId).orElse(null);
        if (faq == null) {                                  // deleted a moment ago
            rememberUnanswered(text, audience);
            ChatReplyDTO fallback = reply("Sorry, I couldn't find an answer to that.", entries, audience, 5);
            fallback.setMatched(false);
            return fallback;
        }

        faqRepository.incrementTimesAnswered(faqId);

        ChatReplyDTO dto = new ChatReplyDTO();
        dto.setReply(faq.getAnswer());
        dto.setMatched(true);
        dto.setFaqId(faqId);
        dto.setLinkLabel(faq.getLinkLabel());
        dto.setLinkUrl(faq.getLinkUrl());
        dto.setSuggestions(questions(FaqMatcher.suggestions(entries, audience, faqId, 3)));
        return dto;
    }

    /** The quick-reply chips shown when the chat window opens. */
    @Transactional(readOnly = true)
    public List<String> startSuggestions(String loginAudience) {
        return questions(FaqMatcher.suggestions(entries(), loginAudience == null ? "VISITOR" : loginAudience, null, 5));
    }



    // "SHOW MY NOTIFICATIONS" - ties the chatbot to the notification module
    private ChatReplyDTO myNotifications(String loginAudience, String email,
                                         List<FaqMatcher.Entry> entries, String audience) {

        if (loginAudience == null || email == null) {
            ChatReplyDTO dto = reply("Please log in to see your notifications.", entries, audience, 3);
            dto.setLinkLabel("Log in");
            dto.setLinkUrl("login.html");
            return dto;
        }

        Optional<Long> recipientId;
        RecipientType type;

        if (loginAudience.equals("CANDIDATE")) {
            type = RecipientType.CANDIDATE;
            recipientId = candidateRepository.findByEmail(email).map(c -> c.getCandidateId());
        } else if (loginAudience.equals("EMPLOYER")) {
            type = RecipientType.EMPLOYER;
            recipientId = employerRepository.findByEmail(email).map(e -> e.getEmployerId());
        } else {
            return reply("You can see your notifications under the bell icon at the top of the page.",
                    entries, audience, 3);
        }

        if (recipientId.isEmpty()) {
            return reply("I couldn't find your account. Please log in again.", entries, audience, 3);
        }

        List<Notification> mine = notificationRepository
                .findByRecipientTypeAndRecipientId(type, recipientId.get())
                .stream()
                .sorted(Comparator.comparing(Notification::getCreatedAt).reversed())
                .toList();

        if (mine.isEmpty()) {
            return reply("You have no notifications yet. They appear here and under the bell icon when something "
                    + "happens on your account.", entries, audience, 3);
        }

        long unread = mine.stream().filter(n -> !n.isRead()).count();
        StringBuilder sb = new StringBuilder();
        sb.append(unread == 0
                ? "You're all caught up, no unread notifications."
                : "You have " + unread + " unread notification" + (unread == 1 ? "" : "s") + ".");
        sb.append(" Your latest:");
        mine.stream().limit(3).forEach(n ->
                sb.append("\n• ").append(n.getTitle())
                        .append(" (").append(n.getCreatedAt().format(WHEN)).append(")"));
        sb.append("\nOpen the bell icon to read them in full.");

        return reply(sb.toString(), entries, audience, 3);
    }


    // =====================================================
    // HELPERS
    // =====================================================

    private List<FaqMatcher.Entry> entries() {
        return faqRepository.findByActiveTrueOrderBySortOrderAscFaqIdAsc().stream()
                .map(f -> new FaqMatcher.Entry(f.getFaqId(), f.getQuestion(), f.getKeywords(), f.getAudience()))
                .toList();
    }

    private ChatReplyDTO reply(String text, List<FaqMatcher.Entry> entries, String audience, int chips) {
        ChatReplyDTO dto = new ChatReplyDTO();
        dto.setReply(text);
        dto.setMatched(true);
        dto.setSuggestions(chips == 0 ? List.of() : questions(FaqMatcher.suggestions(entries, audience, null, chips)));
        return dto;
    }

    private List<String> questions(List<FaqMatcher.Entry> list) {
        return list.stream().map(FaqMatcher.Entry::question).toList();
    }

    /** Saves a question the bot could not answer (e-mails and long numbers are hidden first). */
    private void rememberUnanswered(String text, String audience) {

        String masked = text
                .replaceAll("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+", "[email]")
                .replaceAll("\\+?\\d[\\d\\s-]{5,}\\d", "[number]")
                .trim();
        if (masked.length() > 300) masked = masked.substring(0, 300);

        String normalized = FaqMatcher.normalize(masked);
        if (normalized.length() < 3) return;                // "???" or "a" is not worth keeping
        if (normalized.length() > 300) normalized = normalized.substring(0, 300);

        LocalDateTime now = LocalDateTime.now();
        Optional<UnansweredQuestion> existing = unansweredRepository.findByNormalizedAndHandledFalse(normalized);

        if (existing.isPresent()) {
            UnansweredQuestion q = existing.get();
            q.setTimesAsked(q.getTimesAsked() + 1);
            q.setLastAskedAt(now);
            unansweredRepository.save(q);
            return;
        }

        UnansweredQuestion q = new UnansweredQuestion();
        q.setQuestion(masked);
        q.setNormalized(normalized);
        q.setAudience(audience.length() > 20 ? audience.substring(0, 20) : audience);
        q.setCreatedAt(now);
        q.setLastAskedAt(now);
        unansweredRepository.save(q);
    }
}