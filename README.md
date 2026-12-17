# HireNova

HireNova is a Java 21 and Spring Boot recruitment backend. It connects candidates, employers, recruitment officers, interviewers and administrators.

## How hiring works

Candidates submit applications for recruitment requests. The service notifies the officer responsible for the industry. Before scheduling an interview, HireNova checks that the officer and interviewer work in the same industry as the request. Interviewers can then record feedback for each interview.

## Other features

- JWT authentication, email verification and password recovery
- CV uploads, candidate recommendations and interview reminders
- FAQ matching and premium subscriptions with simulated card payments

## Local setup

1. Install JDK 21 and start MySQL. Create a database for HireNova.
2. Create a local `secrets.properties` beside `pom.xml`. Set `DB_URL` (a MySQL JDBC URL), `DB_USERNAME`, `DB_PASSWORD`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `JWT_SECRET` (at least 32 random characters), `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Use a development mail account with Gmail SMTP. Keep this file private.
3. Run `sh mvnw spring-boot:run` on macOS or Linux, or `mvnw.cmd spring-boot:run` on Windows.

This repository contains the backend only. The payment gateway is a simulation. Use fictional data for demos.
