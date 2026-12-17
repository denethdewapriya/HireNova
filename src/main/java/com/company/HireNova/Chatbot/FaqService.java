package com.company.HireNova.Chatbot;

import com.company.HireNova.Exception.FieldValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;


@Service
@RequiredArgsConstructor
public class FaqService {

    private final FaqRepository faqRepository;
    private final UnansweredQuestionRepository unansweredRepository;


    // =====================================================
    // FAQs
    // =====================================================

    @Transactional(readOnly = true)
    public List<FaqResponseDTO> listFaqs() {
        return faqRepository.findAllByOrderBySortOrderAscFaqIdAsc().stream().map(this::toDTO).toList();
    }

    @Transactional
    public FaqResponseDTO create(FaqRequestDTO dto) {
        Faq faq = new Faq();
        apply(faq, dto);
        faq.setActive(dto.getActive() == null || dto.getActive());
        faq.setCreatedAt(LocalDateTime.now());
        faq.setUpdatedAt(LocalDateTime.now());
        return toDTO(faqRepository.save(faq));
    }

    @Transactional
    public FaqResponseDTO update(Long id, FaqRequestDTO dto) {
        Faq faq = find(id);
        apply(faq, dto);
        if (dto.getActive() != null) faq.setActive(dto.getActive());
        faq.setUpdatedAt(LocalDateTime.now());
        return toDTO(faqRepository.save(faq));
    }

    @Transactional
    public FaqResponseDTO setActive(Long id, boolean active) {
        Faq faq = find(id);
        faq.setActive(active);
        faq.setUpdatedAt(LocalDateTime.now());
        return toDTO(faqRepository.save(faq));
    }

    @Transactional
    public void delete(Long id) {
        faqRepository.delete(find(id));
    }

    private Faq find(Long id) {
        return faqRepository.findById(id).orElseThrow(() -> new RuntimeException("FAQ not found"));
    }

    /** copies the form into the entity and tidies it (trim, clean keyword list, link rules) */
    private void apply(Faq faq, FaqRequestDTO dto) {

        String url = blankToNull(dto.getLinkUrl());
        String label = blankToNull(dto.getLinkLabel());
        if (url != null && label == null) {
            throw new FieldValidationException("linkLabel", "Button text is required when you add a link");
        }
        if (url == null && label != null) {
            throw new FieldValidationException("linkUrl", "Add the page or link for the button, or clear the button text");
        }

        String keywords = cleanKeywords(dto.getKeywords());
        if (keywords != null && keywords.length() > 500) {
            throw new FieldValidationException("keywords", "Keywords must be under 500 characters");
        }

        faq.setQuestion(dto.getQuestion().trim());
        faq.setAnswer(dto.getAnswer().trim());
        faq.setKeywords(keywords);
        faq.setAudience(dto.getAudience());
        faq.setCategory(blankToNull(dto.getCategory()));
        faq.setLinkLabel(label);
        faq.setLinkUrl(url);
        faq.setSortOrder(dto.getSortOrder());
    }

    /** "join,  Sign up ,join" -> "join, Sign up" */
    private String cleanKeywords(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .collect(Collectors.joining(", "));
        return cleaned.isEmpty() ? null : cleaned;
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private FaqResponseDTO toDTO(Faq f) {
        FaqResponseDTO d = new FaqResponseDTO();
        d.setFaqId(f.getFaqId());
        d.setQuestion(f.getQuestion());
        d.setAnswer(f.getAnswer());
        d.setKeywords(f.getKeywords());
        d.setAudience(f.getAudience());
        d.setCategory(f.getCategory());
        d.setLinkLabel(f.getLinkLabel());
        d.setLinkUrl(f.getLinkUrl());
        d.setSortOrder(f.getSortOrder());
        d.setActive(f.isActive());
        d.setTimesAnswered(f.getTimesAnswered());
        d.setCreatedAt(f.getCreatedAt());
        d.setUpdatedAt(f.getUpdatedAt());
        return d;
    }


    // =====================================================
    // QUESTIONS THE BOT COULD NOT ANSWER
    // =====================================================

    @Transactional(readOnly = true)
    public List<UnansweredResponseDTO> listUnanswered() {
        return unansweredRepository.findAllByOrderByHandledAscLastAskedAtDesc().stream().map(q -> {
            UnansweredResponseDTO d = new UnansweredResponseDTO();
            d.setId(q.getId());
            d.setQuestion(q.getQuestion());
            d.setAudience(q.getAudience());
            d.setTimesAsked(q.getTimesAsked());
            d.setHandled(q.isHandled());
            d.setCreatedAt(q.getCreatedAt());
            d.setLastAskedAt(q.getLastAskedAt());
            return d;
        }).toList();
    }

    @Transactional
    public void markHandled(Long id, boolean handled) {
        UnansweredQuestion q = unansweredRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Question not found"));
        q.setHandled(handled);
        unansweredRepository.save(q);
    }

    @Transactional
    public void deleteUnanswered(Long id) {
        UnansweredQuestion q = unansweredRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Question not found"));
        unansweredRepository.delete(q);
    }
}