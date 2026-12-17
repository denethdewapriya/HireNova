package com.company.HireNova.Chatbot;

import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;


@Component
public class ChatRateLimiter {

    static final int MAX_MESSAGES = 20;
    static final long WINDOW_MS = 60_000;

    private final ConcurrentHashMap<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    /** true = allowed, false = too many messages, try again later */
    public boolean allow(String key) {
        return allow(key, System.currentTimeMillis());
    }

    boolean allow(String key, long now) {
        Deque<Long> times = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > WINDOW_MS) {
                times.pollFirst();
            }
            if (times.size() >= MAX_MESSAGES) {
                return false;
            }
            times.addLast(now);
            return true;
        }
    }

    /** forget addresses that have been quiet for a while (called now and then) */
    public void cleanUp() {
        long now = System.currentTimeMillis();
        hits.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                return e.getValue().isEmpty() || now - e.getValue().peekLast() > WINDOW_MS;
            }
        });
    }
}