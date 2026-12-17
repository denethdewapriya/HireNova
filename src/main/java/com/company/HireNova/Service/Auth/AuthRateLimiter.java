package com.company.HireNova.Service.Auth;

import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limits the password endpoints (every "forgot password" call can send a real email, and the
 * reset / change calls could be used to guess codes or passwords).
 * The caller says how many calls are allowed in which time window, for example:
 *   allow("forgot-ip:1.2.3.4", 5, 10 minutes)
 * Sliding window kept in memory - simple and enough for this project.
 */
@Component
public class AuthRateLimiter {

    private static final long KEEP_MS = 60L * 60_000L;       // forget a key after one quiet hour

    private final ConcurrentHashMap<String, Deque<Long>> hits = new ConcurrentHashMap<>();
    private int calls = 0;

    /** true = allowed (and counted), false = too many, try again later */
    public boolean allow(String key, int max, long windowMs) {
        return allow(key, max, windowMs, System.currentTimeMillis());
    }

    boolean allow(String key, int max, long windowMs, long now) {
        maybeCleanUp(now);
        Deque<Long> times = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > windowMs) {
                times.pollFirst();
            }
            if (times.size() >= max) {
                return false;
            }
            times.addLast(now);
            return true;
        }
    }

    // every 200 calls, throw away keys that have been quiet for an hour
    private synchronized void maybeCleanUp(long now) {
        if (++calls % 200 != 0) return;
        hits.entrySet().removeIf(e -> {
            Deque<Long> times = e.getValue();
            synchronized (times) {
                return times.isEmpty() || now - times.peekLast() > KEEP_MS;
            }
        });
    }
}