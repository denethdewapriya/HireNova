package com.company.HireNova.Chatbot;


import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;


@RestController
@RequestMapping("/api/chatbot")
@RequiredArgsConstructor
public class ChatbotController {

    private final ChatbotService chatbotService;
    private final ChatRateLimiter rateLimiter;

    @PostMapping("/chat")
    public ResponseEntity<?> chat(@Valid @RequestBody ChatRequestDTO dto,
                                  Authentication authentication,
                                  HttpServletRequest request) {

        if (!rateLimiter.allow(request.getRemoteAddr())) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "You are sending messages too fast. Please wait a moment and try again."));
        }

        ChatReplyDTO reply = chatbotService.chat(dto.getMessage(), audienceOf(authentication), emailOf(authentication));
        return ResponseEntity.ok(reply);
    }

    // The chips shown when the chat window opens.
    @GetMapping("/suggestions")
    public ResponseEntity<List<String>> suggestions(Authentication authentication) {
        return ResponseEntity.ok(chatbotService.startSuggestions(audienceOf(authentication)));
    }


    // CANDIDATE / EMPLOYER / STAFF, or null for a visitor
    private String audienceOf(Authentication authentication) {
        if (!loggedIn(authentication)) return null;
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            switch (authority.getAuthority()) {
                case "ROLE_CANDIDATE": return "CANDIDATE";
                case "ROLE_EMPLOYER":  return "EMPLOYER";
                default: break;
            }
        }
        return "STAFF";
    }

    private String emailOf(Authentication authentication) {
        return loggedIn(authentication) ? authentication.getName() : null;
    }

    private boolean loggedIn(Authentication authentication) {
        return authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken);
    }
}