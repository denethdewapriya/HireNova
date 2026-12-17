package com.company.HireNova.Security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtFilter jwtFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})

                // SECURITY FIX (H1): not logged in / token expired / account deactivated
                // -> 401 (before: 403). The frontend logs out and redirects to login on 401.
                // Logged in but wrong role stays 403.
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, authException) -> {
                    Object reason = request.getAttribute(JwtFilter.AUTH_ERROR_ATTRIBUTE);
                    String message = reason != null ? reason.toString() : "Please log in to continue.";
                    response.setStatus(401);
                    response.setContentType("application/json");
                    response.setCharacterEncoding("UTF-8");
                    response.getWriter().write("{\"message\":\"" + message.replace("\"", "'") + "\"}");
                }))

                .authorizeHttpRequests(auth -> auth

                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // Spring's error page must stay reachable, otherwise a normal
                        // error (e.g. 404) would turn into a 401 and log the user out
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/", "/*.html", "/css/**", "/js/**", "/favicon.ico").permitAll()


                        // Employer public
                        .requestMatchers(
                                "/api/employers/register",
                                "/api/employers/verify",
                                "/api/employers/login",
                                "/api/employers/send-verification"
                        ).permitAll()

                        .requestMatchers("/api/employers/**").hasRole("EMPLOYER")

                        // Candidate public
                        .requestMatchers(
                                "/api/candidates/register",
                                "/api/candidates/verify",
                                "/api/candidates/login",
                                "/api/candidates/send-verification"
                        ).permitAll()

                        .requestMatchers("/api/candidates/**").hasRole("CANDIDATE")

                        // RO login public
                        .requestMatchers("/api/recruitment-officers/login").permitAll()

                        // Old create endpoint — Sub Admin only now
                        // (the admin pages use POST /api/admin/recruitment-officers)
                        .requestMatchers("/api/recruitment-officers/create").hasRole("SUB_ADMIN")

                        // Recruitment Officer protected
                        .requestMatchers(
                                "/api/recruitment-officers/**",
                                "/api/recruitment-officer/interviews/schedule",
                                "/api/recruitment-officer/interviews"
                        ).hasRole("RECRUITMENT_OFFICER")


                        // Deleting an interview (one id after /interviews) is for the Recruitment Officer only
                        .requestMatchers(HttpMethod.DELETE,
                                "/api/recruitment-officer/interviews/*"
                        ).hasRole("RECRUITMENT_OFFICER")


                        // =====================================================
                        // INTERVIEWER FEEDBACK
                        // =====================================================
                        .requestMatchers(
                                "/api/recruitment-officer/interviews/feedback",
                                "/api/recruitment-officer/interviews/feedback/**"
                        ).hasRole("INTERVIEWER")


                        // Interviewer login public
                        .requestMatchers("/api/interviewers/login").permitAll()

                        // SECURITY FIX (C1): everything else under /api/interviewers is for the
                        // logged-in interviewer only (/me and /interviews/**). Before, the list,
                        // get / edit / delete by id and reset-password were open to ANY role.
                        .requestMatchers("/api/interviewers/**").hasRole("INTERVIEWER")

                        // Interviewer + RO protected
                        .requestMatchers(
                                "/api/recruitment-officer/interviews/**"
                        ).hasAnyRole("INTERVIEWER", "RECRUITMENT_OFFICER")


                        // =========================
                        // CHATBOT (public: visitors can ask questions without logging in)
                        // =========================
                        .requestMatchers("/api/chatbot/**").permitAll()


                        // =========================
                        // ADMIN
                        // =========================
                        .requestMatchers("/api/admin/login").permitAll()

                        // Main Admin only — sub admin management
                        .requestMatchers("/api/admin/sub-admins", "/api/admin/sub-admins/**")
                        .hasRole("MAIN_ADMIN")

                        // Main Admin only — activate / deactivate candidates & employers
                        .requestMatchers(HttpMethod.PUT,
                                "/api/admin/candidates/*/deactivate",
                                "/api/admin/candidates/*/reactivate",
                                "/api/admin/employers/*/deactivate",
                                "/api/admin/employers/*/reactivate"
                        ).hasRole("MAIN_ADMIN")

                        // Sub Admin only — create / edit / deactivate / reactivate ROs & Interviewers
                        .requestMatchers(HttpMethod.POST,
                                "/api/admin/recruitment-officers",
                                "/api/admin/interviewers"
                        ).hasRole("SUB_ADMIN")
                        .requestMatchers(HttpMethod.PUT,
                                "/api/admin/recruitment-officers/**",
                                "/api/admin/interviewers/**"
                        ).hasRole("SUB_ADMIN")
                        .requestMatchers(HttpMethod.DELETE,
                                "/api/admin/recruitment-officers/**",
                                "/api/admin/interviewers/**"
                        ).hasRole("SUB_ADMIN")

                        // Premium payments (revenue) — Main Admin only
                        .requestMatchers("/api/admin/payments", "/api/admin/payments/**").hasRole("MAIN_ADMIN")

                        // Chatbot FAQs + unanswered questions — Main Admin only
                        .requestMatchers("/api/admin/faqs", "/api/admin/faqs/**",
                                "/api/admin/chatbot/**").hasRole("MAIN_ADMIN")

                        // Everything else under /api/admin — both admins (service filters by industry)
                        .requestMatchers("/api/admin/**").hasAnyRole("SUB_ADMIN", "MAIN_ADMIN")


                        // =========================
                        // INDUSTRIES
                        // =========================
                        .requestMatchers("/api/industries/active").permitAll()

                        // SECURITY FIX: before, ANY logged-in user could create/edit industries
                        .requestMatchers(HttpMethod.GET, "/api/industries", "/api/industries/**")
                        .hasAnyRole("MAIN_ADMIN", "SUB_ADMIN")
                        .requestMatchers("/api/industries", "/api/industries/**")
                        .hasRole("MAIN_ADMIN")


                        // Password reset (public) and change password (candidate / employer only)
                        .requestMatchers("/api/auth/forgot-password", "/api/auth/reset-password").permitAll()
                        .requestMatchers("/api/auth/change-password").hasAnyRole("CANDIDATE", "EMPLOYER")

                        // Everything else
                        .anyRequest().authenticated()
                )

                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}