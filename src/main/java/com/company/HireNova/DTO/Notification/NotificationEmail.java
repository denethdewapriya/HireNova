package com.company.HireNova.DTO.Notification;

import java.util.LinkedHashMap;
import java.util.Map;


public class NotificationEmail {

    private String subject;
    private String intro;
    private final Map<String, String> details = new LinkedHashMap<>();
    private String noteTitle;
    private String noteText;
    private String buttonText;
    private String buttonLink;


    public NotificationEmail subject(String subject) { this.subject = subject; return this; }

    public NotificationEmail intro(String intro) { this.intro = intro; return this; }


    public NotificationEmail detail(String label, Object value) {
        if (value != null && !String.valueOf(value).isBlank()) {
            details.put(label, String.valueOf(value).trim());
        }
        return this;
    }

    public NotificationEmail note(String title, String text) {
        this.noteTitle = title;
        this.noteText = text;
        return this;
    }

    public NotificationEmail button(String text, String link) {
        this.buttonText = text;
        this.buttonLink = link;
        return this;
    }

    // ---------- getters (used by EmailService) ----------

    public String getSubject() { return subject; }
    public String getIntro() { return intro; }
    public Map<String, String> getDetails() { return details; }
    public String getNoteTitle() { return noteTitle; }
    public String getNoteText() { return noteText; }
    public String getButtonText() { return buttonText; }
    public String getButtonLink() { return buttonLink; }
}