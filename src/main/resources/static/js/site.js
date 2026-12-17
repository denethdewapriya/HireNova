/* =====================================================
   HIRENOVA — PUBLIC PAGE ENHANCEMENTS
   Used by index.html, login.html, register.html, staff-login.html.

   This file only adds UI polish. It does NOT change any API logic:
   login.js, register.js and staff-login.js still do all the work
   and still read the same element IDs (#role, #email, #password …).
   ===================================================== */

(function () {
    "use strict";

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];


    // =====================================================
    // HOME: navbar, mobile menu, reveal, year
    // =====================================================

    const navbar = $("#navbar");
    if (navbar) {
        const onScroll = () => navbar.classList.toggle("is-scrolled", window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
    }

    const menuToggle = $("#menu-toggle");
    const mobileMenu = $("#mobile-menu");
    if (menuToggle && mobileMenu) {
        const setOpen = (open) => {
            mobileMenu.hidden = !open;
            menuToggle.setAttribute("aria-expanded", String(open));
            menuToggle.innerHTML = open ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
        };
        menuToggle.addEventListener("click", () => setOpen(mobileMenu.hidden));
        $$("a", mobileMenu).forEach(a => a.addEventListener("click", () => setOpen(false)));
        document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    }

    const reveals = $$(".reveal");
    if (reveals.length) {
        if ("IntersectionObserver" in window) {
            const io = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        io.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
            reveals.forEach(el => io.observe(el));
        } else {
            reveals.forEach(el => el.classList.add("is-visible"));
        }
    }

    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();


    // =====================================================
    // AUTH: role picker buttons → hidden <select>
    // The existing JS keeps reading the <select> value.
    // =====================================================

    $$("[data-role-picker]").forEach(picker => {
        const select = document.getElementById(picker.dataset.rolePicker);
        if (!select) return;
        const buttons = $$("[data-value]", picker);

        const sync = () => buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.value === select.value)));

        buttons.forEach(b => b.addEventListener("click", () => {
            if (select.value === b.dataset.value) return;
            select.value = b.dataset.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            sync();
        }));
        select.addEventListener("change", sync);
        sync();
    });


    // =====================================================
    // AUTH: show / hide password
    // =====================================================

    $$("[data-toggle-password]").forEach(btn => {
        const input = document.getElementById(btn.dataset.togglePassword);
        if (!input) return;
        btn.addEventListener("click", () => {
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            btn.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
        });
    });


    // =====================================================
    // AUTH: loading spinner on submit (login + staff login)
    // Removed as soon as the page's own JS writes a message.
    // =====================================================

    $$("form[data-loading-message]").forEach(form => {
        const message = document.getElementById(form.dataset.loadingMessage);
        const button = $('button[type="submit"]', form);
        if (!message || !button) return;

        let timer;
        const stop = () => { button.classList.remove("is-loading"); button.disabled = false; clearTimeout(timer); };

        form.addEventListener("submit", () => {
            button.classList.add("is-loading");
            button.disabled = true;
            timer = setTimeout(stop, 15000);   // safety net
        });
        new MutationObserver(stop).observe(message, { childList: true, characterData: true, subtree: true });
    });


    // =====================================================
    // REGISTER: steps, OTP input, password strength
    // =====================================================

    const registerForm = $("#registerForm");
    const steps = $$(".steps-bar .sb");

    if (registerForm && steps.length) {
        const role = $("#role");

        const updateSteps = () => {
            const hasRole = Boolean(role?.value);
            const verified = registerForm.style.display === "block";
            const current = !hasRole ? 0 : !verified ? 1 : 2;
            steps.forEach((s, i) => {
                s.classList.toggle("is-done", i < current);
                s.classList.toggle("is-active", i === current);
            });
            const verifiedChip = $("#verified-chip");
            if (verifiedChip) verifiedChip.hidden = !verified;
            if (verified && !registerForm.dataset.scrolled) {
                registerForm.dataset.scrolled = "1";
                setTimeout(() => registerForm.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
            }
            if (!verified) delete registerForm.dataset.scrolled;
        };

        role?.addEventListener("change", () => setTimeout(updateSteps, 0));
        new MutationObserver(updateSteps).observe(registerForm, { attributes: true, attributeFilter: ["style"] });
        updateSteps();
    }

    const otp = $("#otp");
    if (otp) {
        otp.setAttribute("inputmode", "numeric");
        otp.setAttribute("autocomplete", "one-time-code");
        otp.addEventListener("input", () => { otp.value = otp.value.replace(/\D/g, "").slice(0, 6); });
        otp.addEventListener("keydown", e => {
            if (e.key === "Enter") { e.preventDefault(); $("#verifyOtpBtn")?.click(); }
        });
    }

    const email = $("#verificationSection #email");
    if (email) {
        email.addEventListener("keydown", e => {
            if (e.key === "Enter") { e.preventDefault(); $("#sendOtpBtn")?.click(); }
        });
    }

    const pw = $("#password");
    const meter = $("#pw-meter");
    const confirm = $("#confirmPassword");
    const pwLabel = $("#pw-strength");
    const matchLabel = $("#pw-match");

    function strength(v) {
        let score = 0;
        if (v.length >= 8) score++;
        if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
        if (/\d/.test(v)) score++;
        if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) score++;
        return v ? Math.max(1, score) : 0;
    }

    if (pw && meter) {
        const labels = ["", "Weak", "Fair", "Good", "Strong"];
        const update = () => {
            const s = strength(pw.value);
            meter.dataset.level = String(s);
            if (pwLabel) pwLabel.textContent = s ? `${labels[s]} password` : "Use 8+ characters with a mix of letters and numbers";
            if (matchLabel && confirm) {
                if (!confirm.value) { matchLabel.textContent = ""; matchLabel.className = ""; }
                else if (confirm.value === pw.value) { matchLabel.textContent = "✓ Passwords match"; matchLabel.className = "ok"; }
                else { matchLabel.textContent = "Passwords don't match"; matchLabel.className = "bad"; }
            }
        };
        pw.addEventListener("input", update);
        confirm?.addEventListener("input", update);
        update();
    }
})();