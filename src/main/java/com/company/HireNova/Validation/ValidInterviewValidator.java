package com.company.HireNova.Validation;

import com.company.HireNova.DTO.Interviewer.InterviewDTO;
import com.company.HireNova.Entity.Interviewer.InterviewType;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class ValidInterviewValidator implements ConstraintValidator<ValidInterview, InterviewDTO> {

    @Override
    public boolean isValid(InterviewDTO dto, ConstraintValidatorContext context) {

        if (dto == null || dto.getInterviewType() == null) {
            return true;    // @NotNull on interviewType reports this
        }

        context.disableDefaultConstraintViolation();

        if (dto.getInterviewType() == InterviewType.ONLINE) {
            String link = dto.getMeetingLink() == null ? "" : dto.getMeetingLink().trim();
            if (link.isEmpty()) {
                return fail(context, "meetingLink", "A meeting link is required for an online interview");
            }
            if (!link.matches(ValidationRules.URL)) {
                return fail(context, "meetingLink", ValidationRules.URL_MSG);
            }
        }

        if (dto.getInterviewType() == InterviewType.ONSITE) {
            if (dto.getLocation() == null || dto.getLocation().trim().length() < 3) {
                return fail(context, "location", "A location is required for an on-site interview");
            }
        }
        return true;
    }

    private boolean fail(ConstraintValidatorContext context, String field, String message) {
        context.buildConstraintViolationWithTemplate(message)
                .addPropertyNode(field)
                .addConstraintViolation();
        return false;
    }
}