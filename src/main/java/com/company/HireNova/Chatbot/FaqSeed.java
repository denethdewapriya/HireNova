package com.company.HireNova.Chatbot;

import java.util.List;


public final class FaqSeed {

    private FaqSeed() { }

    public record Seed(String question, String answer, String keywords, String audience,
                       String category, String linkLabel, String linkUrl, int sortOrder) { }

    public static List<Seed> all() {
        return List.of(

                new Seed("How do I join HireNova?",
                        "Joining is free and takes a few minutes. Click Register, choose whether you are a Candidate "
                                + "(looking for a job) or an Employer (hiring), enter your details and confirm your email with "
                                + "the 6-digit code we send you. After that you can log in.",
                        "join, sign up, register, registration, create account, new account, get started, open account, how to start",
                        "ALL", "Getting started", "Register now", "register.html", 10),

                new Seed("What is HireNova?",
                        "HireNova is a recruitment platform that connects employers and candidates. Employers post "
                                + "recruitment requests, recruitment officers review them and recommend suitable candidates, and "
                                + "interviewers help assess them, with notifications and emails at every step.",
                        "what is hirenova, about hirenova, about us, what does hirenova do, who are you, what is this website",
                        "ALL", "Getting started", null, null, 20),

                new Seed("Do I need to pay to use HireNova?",
                        "Candidates never pay, HireNova is completely free for job seekers. Employers can register and post "
                                + "recruitment requests for free too. Paying is optional and only needed if an employer wants the "
                                + "Premium boost for a job.",
                        "pay, payment, fee, fees, cost, price, charge, free, how much, money, paid, subscription",
                        "ALL", "Payments", null, null, 30),

                new Seed("Do I need to pay as a candidate?",
                        "No. HireNova is free for candidates: registering, building your profile, uploading your CV and "
                                + "applying for jobs cost nothing. Never pay anyone who asks for money to give you a job through HireNova.",
                        "pay, payment, fee, fees, cost, price, charge, free, how much, money, paid",
                        "CANDIDATE", "Payments", null, null, 31),

                new Seed("Do I need to pay as an employer?",
                        "Not necessarily. Registering and posting recruitment requests is free. If you want a job shown at the "
                                + "top of the list with a Premium badge, you can buy a Premium plan: 1 day LKR 2,500, 3 days "
                                + "LKR 6,000 or 7 days LKR 15,000.",
                        "pay, payment, fee, fees, cost, price, charge, free, how much, money, paid, subscription",
                        "EMPLOYER", "Payments", null, null, 32),

                new Seed("What is Premium?",
                        "Premium puts an approved job at the top of the job list with a Premium badge, so more candidates see "
                                + "it first. Plans: 1 day LKR 2,500, 3 days LKR 6,000, 7 days LKR 15,000 (best value per day). "
                                + "When the time ends the job simply goes back to normal.",
                        "premium, how much is premium, premium price, premium cost, boost, top of the list, featured, priority, upgrade, premium package, premium plan, go premium",
                        "ALL", "Payments", null, null, 40),

                new Seed("How do I pay for Premium?",
                        "Open Recruitment Requests, click Go premium on an approved request, choose a plan and pay with your "
                                + "card (Visa, Mastercard or American Express). Your receipt appears straight away and is emailed "
                                + "to you. Card numbers are never stored by HireNova.",
                        "pay premium, buy premium, card, payment method, visa, mastercard, amex, checkout, how to pay",
                        "EMPLOYER", "Payments", "My recruitment requests", "recruitment-requests.html", 41),

                new Seed("Where can I see my payments and receipts?",
                        "Open Payments in your menu. You will see every payment with its status, and the Receipt button lets "
                                + "you view or print it.",
                        "receipt, receipts, invoice, payment history, my payments, transactions, payments page",
                        "EMPLOYER", "Payments", "Open Payments", "employer-payments.html", 42),

                new Seed("What happens when my Premium ends?",
                        "The job simply goes back to normal, nothing is lost. We send you an email, and you can renew any time "
                                + "from Recruitment Requests, Go premium.",
                        "premium end, premium ends, premium expire, premium expired, renew premium, extend premium, premium over",
                        "EMPLOYER", "Payments", null, null, 43),

                new Seed("How do I post a job?",
                        "Make sure your company profile is complete, then open Recruitment Requests and click New Request. "
                                + "Fill in the job title, industry, vacancies, salary and deadline and submit it. A recruitment "
                                + "officer in that industry reviews it and approves or rejects it, and you are told by "
                                + "notification and email either way.",
                        "post job, post a job, recruitment request, new request, create request, hire, hiring, vacancy, advertise job, add job",
                        "EMPLOYER", "Employers", "My recruitment requests", "recruitment-requests.html", 50),

                new Seed("What happens after I submit a recruitment request?",
                        "A recruitment officer reviews it. Once it is approved, candidates can apply, the officer recommends "
                                + "the best matches to you, and you can select and hire. You get a notification and an email at "
                                + "each step.",
                        "after submit, request status, approved, approval, rejected, pending request, review request, how long, who approves",
                        "EMPLOYER", "Employers", null, null, 51),

                new Seed("How do I see recommended candidates?",
                        "Open Recommended Candidates in your menu. The candidates the recruitment officer recommended for your "
                                + "jobs appear there, and you can review them and choose who to select.",
                        "recommended candidates, recommendation, candidate list, view candidates, see applicants, select candidate, hire candidate",
                        "EMPLOYER", "Employers", "Recommended candidates", "recommended-candidates.html", 52),

                new Seed("How do I apply for a job?",
                        "Log in as a candidate, open Find Jobs, choose a vacancy and click Apply. You can follow every "
                                + "application under My Applications.",
                        "apply, application, apply job, how to apply, submit application, find job, search job, browse job",
                        "ALL", "Candidates", "Find jobs", "candidate-jobs.html", 60),

                new Seed("Will I get a job?",
                        "HireNova cannot promise a job, it depends on your skills, your profile and the employer. What we do "
                                + "is connect you with real vacancies and recruitment officers who review your application. To "
                                + "improve your chances, complete your profile, upload an up-to-date CV and apply for roles that "
                                + "match your skills.",
                        "get a job, get hired, guarantee, guaranteed, job guarantee, chances, will i get job, sure job",
                        "ALL", "Candidates", null, null, 61),

                new Seed("How do I upload my CV?",
                        "Open My Profile, find the CV section and upload a PDF, DOC or DOCX file up to 5 MB. You can replace "
                                + "it any time.",
                        "cv, upload cv, cv upload, curriculum vitae, add cv, change cv, attach cv, document upload",
                        "CANDIDATE", "Candidates", "Go to my profile", "candidate-profile.html", 62),

                new Seed("How do I update my profile?",
                        "Open My Profile, change your details and save. A complete profile, with your CV and skills, helps "
                                + "recruitment officers shortlist you faster.",
                        "update profile, edit profile, change details, complete profile, my profile, profile strength, change name, add skills",
                        "CANDIDATE", "Candidates", "Go to my profile", "candidate-profile.html", 63),

                new Seed("What happens after I apply?",
                        "A recruitment officer reviews your application and its status changes: Pending, Shortlisted, "
                                + "Interview scheduled, Completed, Recommended to the employer, then Selected and Hired (or "
                                + "Rejected). You get a notification and an email at each step.",
                        "after apply, application status, status, what next, shortlisted, track application, track, progress",
                        "CANDIDATE", "Candidates", "My applications", "candidate-applications.html", 64),

                new Seed("Can I withdraw my application?",
                        "Yes. Open My Applications and press Withdraw. You can withdraw until the application is rejected, "
                                + "selected or hired.",
                        "withdraw, cancel application, remove application, undo application, take back application",
                        "CANDIDATE", "Candidates", "My applications", "candidate-applications.html", 65),

                new Seed("How do interviews work?",
                        "If you are shortlisted, a recruitment officer schedules your interview and assigns an interviewer. "
                                + "You receive the date, time and type (online or onsite) by notification and email. After the "
                                + "interview the interviewer submits feedback, which helps the employer decide.",
                        "interview, interviews, interview schedule, online interview, onsite interview, interviewer, interview date, attend interview",
                        "ALL", "Interviews", null, null, 70),

                new Seed("Who are recruitment officers and interviewers?",
                        "Recruitment officers review employers' requests and candidates' applications, schedule interviews "
                                + "and recommend candidates. Interviewers conduct the interviews and give feedback. Their accounts "
                                + "are created by HireNova admins, they cannot self-register.",
                        "recruitment officer, recruitment officers, who reviews, who is interviewer, staff, who are recruiters",
                        "ALL", "Interviews", null, null, 71),

                new Seed("How do notifications and emails work?",
                        "Important updates such as application changes, interviews, approvals and payments appear under the "
                                + "bell icon and are also sent to your email, so you never miss anything. If you are logged in "
                                + "you can also ask me to show your notifications.",
                        "notification, notifications, email notification, emails, alerts, bell, why email, updates, not getting emails",
                        "ALL", "Notifications", null, null, 80),

                new Seed("I did not receive my verification code",
                        "Check your spam or junk folder first, then press the send button again to get a new code. The code "
                                + "is 6 digits long, and make sure you typed your email address correctly.",
                        "otp, verification code, code not received, no code, didnt receive code, verify email, resend code, email verification, 6 digit",
                        "ALL", "Account", null, null, 90),

                new Seed("I forgot my password",
                        "A self-service password reset is not available yet. Please contact the HireNova admin team and they "
                                + "will help you get back into your account.",
                        "forgot password, forget password, reset password, password reset, change password, lost password, cant login, cannot login",
                        "ALL", "Account", null, null, 91),

                new Seed("Is my data safe?",
                        "Yes. Passwords are stored encrypted, you must verify your email, and each account can only see its "
                                + "own information. Card numbers are never stored by HireNova.",
                        "safe, secure, security, privacy, personal data, protected, data protection, trust",
                        "ALL", "Account", null, null, 92),

                new Seed("Can I use HireNova on my phone?",
                        "Yes. HireNova works in the browser on your phone, tablet or computer. There is no separate app to install.",
                        "mobile, phone, app, android, ios, tablet, responsive, smartphone",
                        "ALL", "General", null, null, 100),

                new Seed("What are your working hours?",
                        "I am here 24/7. Human staff such as recruitment officers review requests during normal working "
                                + "hours, so some steps may take a little time.",
                        "hours, working hours, open, available, 24/7, opening hours, when are you open, always online",
                        "ALL", "General", null, null, 101),

                new Seed("How do I contact support?",
                        "Ask me first, I can answer most questions. If you need a person, please contact the HireNova admin team.",
                        "contact, support, help desk, complaint, report problem, speak to someone, human, agent, admin, customer service",
                        "ALL", "General", null, null, 102)
        );
    }
}