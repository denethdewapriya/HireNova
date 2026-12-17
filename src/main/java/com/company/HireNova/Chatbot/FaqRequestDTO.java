package com.company.HireNova.Chatbot;

import jakarta.validation.constraints.*;
import lombok.Data;


@Data
public class FaqRequestDTO {

    @NotBlank(message = "Question is required")
    @Size(min = 5, max = 200, message = "Question must be 5-200 characters")
    private String question;

    @NotBlank(message = "Answer is required")
    @Size(min = 5, max = 1500, message = "Answer must be 5-1500 characters")
    private String answer;

    @Size(max = 500, message = "Keywords must be under 500 characters")
    private String keywords;

    @NotBlank(message = "Audience is required")
    @Pattern(regexp = "ALL|CANDIDATE|EMPLOYER", message = "Audience must be All, Candidate or Employer")
    private String audience;

    @Size(max = 40, message = "Category must be under 40 characters")
    private String category;

    @Size(max = 60, message = "Button text must be under 60 characters")
    private String linkLabel;

    @Size(max = 300, message = "Link must be under 300 characters")
    @Pattern(regexp = "^$|^https?://\\S+$|^[A-Za-z0-9_-]+\\.html(\\?\\S*)?$",
            message = "Use a page like register.html or a full link starting with https://")
    private String linkUrl;

    @NotNull(message = "Order is required")
    @Min(value = 0, message = "Order must be 0 or more")
    @Max(value = 9999, message = "Order must be 9999 or less")
    private Integer sortOrder;

    /** optional on create (defaults to true) */
    private Boolean active;
}