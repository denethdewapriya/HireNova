package com.company.HireNova.Chatbot;

import java.util.*;


public final class FaqMatcher {

    private FaqMatcher() { }

    public record Entry(Long id, String question, String keywords, String audience) { }

    public record Match(Entry entry, double score) { }

    public enum Intent { GREETING, THANKS, GOODBYE, HELP, MY_NOTIFICATIONS, NONE }

    public static final double MIN_SCORE = 3.0;

    // ---------------------------------------------------------------- word lists

    private static final Map<String, String> SLANG = Map.ofEntries(
            Map.entry("u", "you"), Map.entry("ur", "your"), Map.entry("r", "are"),
            Map.entry("pls", "please"), Map.entry("plz", "please"), Map.entry("thx", "thanks"),
            Map.entry("hw", "how"), Map.entry("wat", "what"), Map.entry("cv", "cv"),
            Map.entry("resume", "cv"), Map.entry("signup", "sign up"), Map.entry("hii", "hi"),
            Map.entry("helo", "hello"));

    /** Removed before comparing question words (they carry no meaning). */
    private static final Set<String> STOP = Set.of(
            "a", "an", "the", "is", "are", "am", "was", "were", "be", "do", "does", "did", "can", "could",
            "would", "should", "will", "i", "me", "my", "we", "you", "your", "to", "of", "in", "on", "for",
            "and", "or", "it", "this", "that", "there", "how", "what", "when", "where", "why", "who", "which",
            "get", "have", "has", "need", "want", "please", "tell", "about", "with", "if", "so", "any", "some",
            "at", "by", "from", "as", "us", "our");

    /** Only these are ignored inside keyword phrases ("get a job" = "get job"). */
    private static final Set<String> FILLER = Set.of("a", "an", "the", "to", "of", "please");

    private static final Set<String> GREET = Set.of("hi", "hello", "hey", "yo", "howdy", "greetings", "sup",
            "good", "morning", "afternoon", "evening", "there", "how", "are", "you", "doing", "today", "ayubowan");
    private static final Set<String> THANKS = Set.of("thank", "thanks", "you", "ok", "okay", "great", "nice",
            "cool", "awesome", "perfect", "got", "it", "much", "so", "very", "appreciated", "helpful", "alright",
            "a", "lot");
    private static final Set<String> THANKS_TRIGGER = Set.of("thank", "thanks", "great", "nice", "cool",
            "awesome", "perfect", "okay", "ok", "alright", "appreciated", "helpful");
    private static final Set<String> BYE = Set.of("bye", "goodbye", "good", "night", "see", "you", "later",
            "cya", "take", "care", "ok");
    private static final Set<String> BYE_TRIGGER = Set.of("bye", "goodbye", "cya", "later", "night", "care");
    private static final Set<String> HELP = Set.of("help", "me", "what", "can", "you", "do", "how", "options",
            "option", "menu", "support", "assist", "please", "need", "topics", "topic", "i", "ask", "questions",
            "question");
    private static final Set<String> HELP_TRIGGER = Set.of("help", "option", "options", "menu", "assist", "topic",
            "topics");
    private static final Set<String> NOTIF_WORD = Set.of("notification", "notifications", "notif", "notifs",
            "alert", "alerts");
    private static final Set<String> OWNER_WORD = Set.of("my", "new", "latest", "recent", "any", "unread",
            "check", "show", "see", "view", "open");
    private static final Set<String> NOTIF_PHRASES = Set.of("whats new", "what is new", "any news",
            "any updates", "latest updates", "latest news");

    private static final Set<String> CANDIDATE_WORDS = Set.of("candidate", "candidates", "jobseeker",
            "jobseekers", "applicant", "applicants");
    private static final Set<String> EMPLOYER_WORDS = Set.of("employer", "employers", "company", "companies",
            "recruiter", "recruiters", "business");

    // ---------------------------------------------------------------- cleaning

    /** lower case, letters and digits only, one space between words, slang expanded. */
    public static String normalize(String text) {
        if (text == null) return "";
        String s = text.toLowerCase(Locale.ROOT).replace("'", "").replace("’", "");
        s = s.replaceAll("[^a-z0-9]+", " ").trim();
        if (s.isEmpty()) return "";
        List<String> out = new ArrayList<>();
        for (String w : s.split(" ")) {
            out.add(SLANG.getOrDefault(w, w));
        }
        return String.join(" ", out).replaceAll("\\s+", " ").trim();
    }

    /** one simple word-ending cut, so jobs/job and applying/apply meet. */
    static String stem(String w) {
        if (w.length() > 4 && w.endsWith("ies")) return w.substring(0, w.length() - 3) + "y";
        if (w.length() > 4 && w.endsWith("ied")) return w.substring(0, w.length() - 3) + "y";
        if (w.length() > 5 && w.endsWith("ing")) return w.substring(0, w.length() - 3);
        if (w.length() > 4 && w.endsWith("ed")) return w.substring(0, w.length() - 2);
        if (w.length() > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.substring(0, w.length() - 1);
        return w;
    }

    private static List<String> words(String text) {
        String n = normalize(text);
        return n.isEmpty() ? List.of() : Arrays.asList(n.split(" "));
    }

    /** meaningful (stemmed) words of a text - stop words removed. */
    static List<String> contentWords(String text) {
        List<String> out = new ArrayList<>();
        for (String w : words(text)) {
            if (!STOP.contains(w)) out.add(stem(w));
        }
        return out;
    }

    /** words of a keyword phrase - only fillers removed. */
    static List<String> phraseWords(String text) {
        List<String> out = new ArrayList<>();
        for (String w : words(text)) {
            if (!FILLER.contains(w)) out.add(stem(w));
        }
        return out;
    }

    private static String joined(List<String> list) {
        return " " + String.join(" ", list) + " ";
    }

    // ---------------------------------------------------------------- intents

    public static Intent detectIntent(String message) {
        List<String> raw = words(message);
        if (raw.isEmpty()) return Intent.NONE;
        Set<String> set = new HashSet<>(raw);
        List<String> stemmed = raw.stream().map(FaqMatcher::stem).toList();
        Set<String> stemSet = new HashSet<>(stemmed);
        String norm = String.join(" ", raw);

        if (GREET.containsAll(set) && !(set.contains("how") && set.size() == 1)) return Intent.GREETING;
        if (THANKS.containsAll(stemSet) && intersects(stemSet, THANKS_TRIGGER)) return Intent.THANKS;
        if (BYE.containsAll(set) && intersects(set, BYE_TRIGGER)) return Intent.GOODBYE;
        if (HELP.containsAll(set) && intersects(set, HELP_TRIGGER)) return Intent.HELP;
        if (norm.equals("what can you do")) return Intent.HELP;

        if ((intersects(set, NOTIF_WORD) && intersects(set, OWNER_WORD)) || NOTIF_PHRASES.contains(norm)) {
            return Intent.MY_NOTIFICATIONS;
        }
        return Intent.NONE;
    }

    private static boolean intersects(Set<String> a, Set<String> b) {
        for (String x : a) if (b.contains(x)) return true;
        return false;
    }

    // --------------------- audience

    public static String effectiveAudience(String loginAudience, String message) {

        if ("CANDIDATE".equals(loginAudience) || "EMPLOYER".equals(loginAudience)) return loginAudience;
        Set<String> set = new HashSet<>(words(message));
        boolean cand = intersects(set, CANDIDATE_WORDS);
        boolean emp = intersects(set, EMPLOYER_WORDS);
        if (cand && !emp) return "CANDIDATE";
        if (emp && !cand) return "EMPLOYER";
        return loginAudience == null ? "VISITOR" : loginAudience;
    }

    public static List<Entry> eligible(List<Entry> all, String audience) {
        List<Entry> out = new ArrayList<>();
        for (Entry e : all) {
            String a = e.audience() == null ? "ALL" : e.audience();
            if (a.equals("ALL") || a.equals(audience)) out.add(e);
        }
        return out;
    }

    // ---------------------------------------------------------------- scoring

    public static double score(Entry entry, String message, String audience) {
        List<String> qContent = contentWords(message);
        List<String> qAll = new ArrayList<>();
        for (String w : words(message)) if (!FILLER.contains(w)) qAll.add(stem(w));
        if (qAll.isEmpty()) return 0;

        // exact question (the suggestion chips send the question text)
        if (normalize(entry.question()).equals(normalize(message))) {
            return 100 + audienceBonus(entry, audience);
        }

        String qJoined = joined(qAll);
        Set<String> qSet = new HashSet<>(qAll);
        double keywordScore = 0;
        if (entry.keywords() != null) {
            for (String phrase : entry.keywords().split(",")) {
                List<String> pw = phraseWords(phrase);
                if (pw.isEmpty()) continue;
                if (qJoined.contains(joined(pw))) {
                    keywordScore += 3 + pw.size();
                } else if (pw.size() > 1 && qSet.containsAll(pw)) {
                    keywordScore += 2 * pw.size() - 1;
                }
            }
        }

        List<String> fq = contentWords(entry.question());
        Set<String> fSet = new HashSet<>(fq);
        Set<String> qContentSet = new HashSet<>(qContent);
        int common = 0;
        for (String w : fSet) if (qContentSet.contains(w)) common++;
        double overlap = common;
        if (fSet.size() >= 2 && common == fSet.size()) overlap += 2;

        if (keywordScore == 0 && common < 2) return 0;          // one shared word is not enough
        double total = keywordScore + overlap;
        if (total < MIN_SCORE) return 0;
        return total + audienceBonus(entry, audience);
    }

    private static double audienceBonus(Entry e, String audience) {
        return e.audience() != null && !e.audience().equals("ALL") && e.audience().equals(audience) ? 0.5 : 0;
    }

    /** The best FAQ for the message, or null when nothing reached the minimum score. */
    public static Match bestMatch(String message, List<Entry> entries, String audience) {
        Entry best = null;
        double bestScore = 0;
        for (Entry e : eligible(entries, audience)) {
            double s = score(e, message, audience);
            if (s >= MIN_SCORE && s > bestScore) {       // ties keep the earlier (lower sort order) FAQ
                best = e;
                bestScore = s;
            }
        }
        return best == null ? null : new Match(best, bestScore);
    }

    // ---------------------------------------------------------------- suggestions

    public static List<Entry> suggestions(List<Entry> entries, String audience, Long excludeId, int limit) {
        Map<String, Entry> byQuestion = new LinkedHashMap<>();
        for (Entry e : eligible(entries, audience)) {
            if (excludeId != null && excludeId.equals(e.id())) continue;
            String key = normalize(e.question());
            Entry old = byQuestion.get(key);
            boolean specific = e.audience() != null && !e.audience().equals("ALL");
            if (old == null) byQuestion.put(key, e);
            else if (specific && (old.audience() == null || old.audience().equals("ALL"))) byQuestion.put(key, e);
        }
        List<Entry> out = new ArrayList<>(byQuestion.values());
        return out.size() > limit ? new ArrayList<>(out.subList(0, limit)) : out;
    }
}