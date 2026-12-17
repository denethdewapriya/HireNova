package com.company.HireNova.Chatbot;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminChatbotController {

    private final FaqService faqService;


    // ---------- FAQs ----------

    @GetMapping("/faqs")
    public ResponseEntity<List<FaqResponseDTO>> listFaqs() {
        return ResponseEntity.ok(faqService.listFaqs());
    }

    @PostMapping("/faqs")
    public ResponseEntity<FaqResponseDTO> createFaq(@Valid @RequestBody FaqRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(faqService.create(dto));
    }

    @PutMapping("/faqs/{id}")
    public ResponseEntity<FaqResponseDTO> updateFaq(@PathVariable Long id,
                                                    @Valid @RequestBody FaqRequestDTO dto) {
        return ResponseEntity.ok(faqService.update(id, dto));
    }

    @PutMapping("/faqs/{id}/active")
    public ResponseEntity<FaqResponseDTO> setActive(@PathVariable Long id, @RequestParam boolean value) {
        return ResponseEntity.ok(faqService.setActive(id, value));
    }

    @DeleteMapping("/faqs/{id}")
    public ResponseEntity<Void> deleteFaq(@PathVariable Long id) {
        faqService.delete(id);
        return ResponseEntity.noContent().build();
    }


    // ---------- questions the bot could not answer ----------

    @GetMapping("/chatbot/unanswered")
    public ResponseEntity<List<UnansweredResponseDTO>> unanswered() {
        return ResponseEntity.ok(faqService.listUnanswered());
    }

    @PutMapping("/chatbot/unanswered/{id}/handled")
    public ResponseEntity<Void> markHandled(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean value) {
        faqService.markHandled(id, value);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/chatbot/unanswered/{id}")
    public ResponseEntity<Void> deleteUnanswered(@PathVariable Long id) {
        faqService.deleteUnanswered(id);
        return ResponseEntity.noContent().build();
    }
}