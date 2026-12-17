package com.company.HireNova.Security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

/*
 * SECURITY FIX (H1)
 *  - After the token is validated, the account is loaded and must still be ACTIVE
 *    (AccountStatusService). A deactivated user is logged out on their next request.
 *  - No more printing every user's email and role to the console.
 *
 * When the token is missing, invalid, expired, or the account is inactive, the
 * request simply continues WITHOUT a logged-in user. Protected endpoints then answer
 * 401 (see SecurityConfig), and the frontend logs out and sends the user to login.
 * Public endpoints (login, register, ...) keep working.
 */
@Component
@RequiredArgsConstructor
public class JwtFilter extends OncePerRequestFilter {

    public static final String AUTH_ERROR_ATTRIBUTE = "hirenova.authError";

    private final JwtUtil jwtUtil;
    private final AccountStatusService accountStatusService;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String authorizationHeader = request.getHeader("Authorization");

        if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {

            String token = authorizationHeader.substring(7);

            try {

                if (jwtUtil.isTokenValid(token)) {

                    String email = jwtUtil.extractEmail(token);
                    String role = jwtUtil.extractRole(token);

                    if (accountStatusService.isActiveAccount(email, role)) {

                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(
                                        email,
                                        null,
                                        Collections.singletonList(
                                                new SimpleGrantedAuthority("ROLE_" + role)
                                        )
                                );

                        SecurityContextHolder.getContext().setAuthentication(authentication);

                    } else {
                        request.setAttribute(AUTH_ERROR_ATTRIBUTE,
                                "Your account is inactive or no longer exists. Please log in again or contact the administrator.");
                    }

                } else {
                    request.setAttribute(AUTH_ERROR_ATTRIBUTE,
                            "Your session has expired. Please log in again.");
                }

            } catch (Exception e) {
                request.setAttribute(AUTH_ERROR_ATTRIBUTE,
                        "Your session has expired. Please log in again.");
            }
        }

        filterChain.doFilter(request, response);
    }
}