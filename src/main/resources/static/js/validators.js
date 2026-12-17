/* =====================================================
   HIRENOVA — SHARED FORM VALIDATION  (js/validators.js)

   The SAME rules as the backend (Validation/ValidationRules.java),
   so the user sees the same message in the browser and from the server.

   Use on a page:
     // 1) check the form before sending
     const ok = H.validateForm(form, HNV.checker({
         "f-first":    "name",
         "f-email":    "email",
         "f-contact":  "phoneOptional",
         "f-password": "password",
         "f-password2": HNV.sameAs("f-password", "Passwords don't match.")
     }));

     // 2) show the server's field errors under the right inputs
     catch (error) {
         HNV.showServerErrors(form, error, { firstName: "f-first", email: "f-email" });
         H.showError(error, "Unable to save.");
     }
   ===================================================== */

(function () {
    "use strict";

    // ---------- the rules (same patterns as the backend) ----------
    const RE = {
        name: /^[A-Za-z][A-Za-z .'-]{1,49}$/,
        phone: /^(\+94|0)?\s?7\d([\s-]?\d){7}$/,
        nic: /^(\d{9}[VvXx]|\d{12})$/,
        password: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/,
        otp: /^\d{6}$/,
        url: /^https?:\/\/\S{3,}$/,
        email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
    };

    const MSG = {
        required: "This field is required.",
        name: "Use 2–50 letters (spaces, . ' - allowed).",
        phone: "Enter a valid Sri Lankan mobile number (e.g. 0771234567 or +94771234567).",
        nic: "Enter a valid NIC (e.g. 200012345678 or 991234567V).",
        password: "Use 8–64 characters with at least one letter and one number.",
        otp: "The verification code must be 6 digits.",
        url: "Enter a full link starting with http:// or https://",
        email: "Enter a valid email address."
    };

    const val = (input) => (input && input.value != null ? String(input.value).trim() : "");
    const byId = (id) => document.getElementById(id);

    // Each rule: (value, input) => "" if OK, otherwise the error message
    const rules = {
        required: (v) => (v ? "" : MSG.required),
        name: (v) => (!v || RE.name.test(v) ? "" : MSG.name),
        email: (v) => (!v || RE.email.test(v) ? "" : MSG.email),
        phone: (v) => (v ? (RE.phone.test(v) ? "" : MSG.phone) : "Contact number is required."),
        phoneOptional: (v) => (!v || RE.phone.test(v) ? "" : MSG.phone),
        nic: (v) => (!v || RE.nic.test(v) ? "" : MSG.nic),
        password: (v, input) => (!input.value || RE.password.test(input.value) ? "" : MSG.password),
        otp: (v) => (!v || RE.otp.test(v) ? "" : MSG.otp),
        url: (v) => (!v || RE.url.test(v) ? "" : MSG.url),
        urlOptional: (v) => (!v || RE.url.test(v) ? "" : MSG.url)
    };

    // ---------- rule builders ----------

    /** Text length between min and max characters (empty is allowed unless also "required"). */
    function length(min, max, label) {
        return (v) => {
            if (!v) return "";
            if (min && v.length < min) return `${label || "This field"} must be at least ${min} characters.`;
            if (max && v.length > max) return `${label || "This field"} can be at most ${max} characters.`;
            return "";
        };
    }

    /** Whole number between min and max. */
    function integer(min, max, label) {
        return (v) => {
            if (!v) return "";
            const n = Number(v);
            if (!Number.isInteger(n)) return `${label || "This"} must be a whole number.`;
            if (n < min) return `${label || "This"} must be at least ${min}.`;
            if (n > max) return `${label || "This"} can be at most ${max}.`;
            return "";
        };
    }

    function parseDay(v) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    }

    function today() {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    /** yyyy-mm-dd after today, and at most maxMonths ahead. */
    function futureDate(maxMonths) {
        return (v) => {
            if (!v) return "";
            const d = parseDay(v);
            if (!d) return "Enter a valid date.";
            if (d <= today()) return "The date must be in the future.";
            if (maxMonths) {
                const limit = today();
                limit.setMonth(limit.getMonth() + maxMonths);
                if (d > limit) return `The date can't be more than ${maxMonths} months from today.`;
            }
            return "";
        };
    }

    /** Date of birth: age between minAge and maxAge. */
    function birthDate(minAge, maxAge) {
        return (v) => {
            if (!v) return "";
            const d = parseDay(v);
            if (!d) return "Enter a valid date.";
            const youngest = today(); youngest.setFullYear(youngest.getFullYear() - minAge);
            const oldest = today(); oldest.setFullYear(oldest.getFullYear() - maxAge);
            if (d > youngest) return `You must be at least ${minAge} years old.`;
            if (d < oldest) return "Please check the date of birth.";
            return "";
        };
    }

    /** "LKR 150,000 - 220,000": the first amount can't be bigger than the second. */
    function salaryRange() {
        return (v) => {
            if (!v) return "";
            if (v.length > 60) return "Salary range can be at most 60 characters.";
            const nums = (v.match(/\d[\d,]*(\.\d+)?/g) || []).map(n => Number(n.replace(/,/g, "")));
            return nums.length >= 2 && nums[0] > nums[1] ? "The minimum salary can't be higher than the maximum." : "";
        };
    }

    // ---------- payment cards (same rules as CardNumber / CardExpiry on the backend) ----------

    const digitsOnly = (v) => String(v || "").replace(/[\s-]/g, "");

    /** Luhn check: catches typing mistakes in card numbers. */
    function luhn(digits) {
        let sum = 0, dbl = false;
        for (let i = digits.length - 1; i >= 0; i--) {
            let d = Number(digits[i]);
            if (dbl) { d *= 2; if (d > 9) d -= 9; }
            sum += d; dbl = !dbl;
        }
        return digits.length > 0 && sum % 10 === 0;
    }

    function cardBrand(number) {
        const n = digitsOnly(number);
        if (/^4/.test(n)) return "VISA";
        if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)) return "MASTERCARD";
        if (/^3[47]/.test(n)) return "AMEX";
        return "";
    }

    function cardNumber() {
        return (v) => {
            if (!v) return "Card number is required.";
            const d = digitsOnly(v);
            if (!/^[\d\s-]+$/.test(v) || d.length < 13 || d.length > 19 || !luhn(d)) return "Enter a valid card number.";
            return "";
        };
    }

    function cardExpiry() {
        return (v) => {
            if (!v) return "Expiry date is required.";
            const m = /^(0[1-9]|1[0-2])\s?\/\s?(\d{2})$/.exec(v);
            if (!m) return "Enter the expiry date as MM/YY.";
            const now = new Date();
            const expiry = new Date(2000 + Number(m[2]), Number(m[1]) - 1, 1);
            const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            if (expiry < thisMonth) return "This card has expired.";
            const max = new Date(now.getFullYear() + 15, now.getMonth(), 1);
            if (expiry > max) return "Please check the expiry date.";
            return "";
        };
    }

    /** CVV: 3 digits, or 4 for American Express (numberInputId = the card number input). */
    function cvv(numberInputId) {
        return (v) => {
            if (!v) return "CVV is required.";
            const amex = cardBrand(byId(numberInputId)?.value) === "AMEX";
            if (!(amex ? /^\d{4}$/ : /^\d{3}$/).test(v)) return amex ? "Amex cards have a 4-digit CVV." : "The CVV is the 3-digit code on the back of the card.";
            return "";
        };
    }

    function cardHolder() {
        return (v) => (!v ? "Name on card is required." : /^[A-Za-z][A-Za-z .'-]{1,59}$/.test(v) ? "" : "Enter the name as it appears on the card.");
    }

    /** Must equal another input (confirm password). */
    function sameAs(otherId, message) {
        return (v, input) => (input.value === (byId(otherId)?.value || "") ? "" : (message || "The values don't match."));
    }

    // ---------- run rules ----------

    function runRules(list, input) {
        const v = val(input);
        for (const rule of [].concat(list)) {
            const fn = typeof rule === "string" ? rules[rule] : rule;
            if (!fn) continue;
            const msg = fn(v, input);
            if (msg) return msg;
        }
        return "";
    }

    /**
     * Returns an "extraCheck" function for H.validateForm(form, extraCheck).
     * spec: { inputId: rule | [rules] }    extra: an older page check to keep
     */
    function checker(spec, extra) {
        return (input) => {
            if (spec && Object.prototype.hasOwnProperty.call(spec, input.id)) {
                const msg = runRules(spec[input.id], input);
                if (msg) return msg;
            }
            return extra ? (extra(input) || "") : "";
        };
    }

    /** Validate a form with only HNV rules (for pages without H.validateForm). */
    function validate(form, spec) {
        clearErrors(form);
        let first = null;
        Object.keys(spec).forEach(id => {
            const input = byId(id);
            if (!input || input.disabled || (input.offsetParent === null && input.type !== "hidden")) return;
            const msg = runRules(spec[id], input);
            if (msg) {
                markError(input, msg);
                first = first || input;
            }
        });
        first?.focus();
        return !first;
    }

    // ---------- showing errors ----------

    function wrapperOf(input) {
        return input.closest(".field") || input.closest(".form-field") || input.closest(".input-icon") || input;
    }

    function markError(input, message) {
        if (!input) return;
        const wrap = wrapperOf(input);
        const holder = wrap === input ? input.parentElement : wrap.classList.contains("input-icon") ? wrap.parentElement : wrap;
        (wrap.classList || {}).add?.("has-error");
        input.setAttribute("aria-invalid", "true");
        // don't add the same message twice
        const existing = holder.querySelector(`.field-error[data-for="${input.id}"]`);
        if (existing) { existing.textContent = message; return; }
        const note = document.createElement("small");
        note.className = "field-error";
        note.dataset.for = input.id;
        note.textContent = message;
        if (wrap.classList?.contains("input-icon") || wrap === input) {
            wrap.insertAdjacentElement("afterend", note);
        } else {
            holder.appendChild(note);
        }
    }

    function clearError(input) {
        if (!input) return;
        const wrap = wrapperOf(input);
        wrap.classList?.remove("has-error");
        input.removeAttribute("aria-invalid");
        document.querySelectorAll(`.field-error[data-for="${input.id}"]`).forEach(n => n.remove());
    }

    function clearErrors(form) {
        form.querySelectorAll(".has-error").forEach(el => el.classList.remove("has-error"));
        form.querySelectorAll(".field-error").forEach(el => el.remove());
        form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
    }

    /**
     * Shows the server's { errors: { field: message } } under the matching inputs.
     * map: { serverFieldName: "inputId" }  (fields with the same id as the name need no entry)
     * Returns true if at least one field error was shown.
     */
    function showServerErrors(form, error, map) {
        map = map || (form && form.__hnv && form.__hnv.fieldMap) || {};
        const errors = error && (error.errors || error.data?.errors);
        if (!errors || typeof errors !== "object") return false;
        let shown = 0, first = null;
        Object.entries(errors).forEach(([field, message]) => {
            const id = (map && map[field]) || field;
            const input = (form && form.querySelector(`#${CSS.escape(id)}`)) || byId(id);
            if (input) {
                markError(input, message);
                first = first || input;
                shown++;
            }
        });
        first?.focus();
        return shown > 0;
    }

    /**
     * Register rules for a form ONCE (when the page loads).
     * The role's H.validateForm(form) then also checks these rules automatically,
     * and HNV.showServerErrors(form, error) knows which input belongs to which server field.
     *   spec:     { inputId: rule | [rules] }
     *   fieldMap: { serverFieldName: "inputId" }
     */
    function attach(form, spec, fieldMap) {
        if (!form) return;
        form.__hnv = { spec: spec || {}, fieldMap: fieldMap || {} };
        liveClear(form);
    }

    /** The HNV rule message for one input of an attached form ("" = OK). */
    function ruleFor(form, input) {
        const cfg = form && form.__hnv;
        if (!cfg || !input || !Object.prototype.hasOwnProperty.call(cfg.spec, input.id)) return "";
        return runRules(cfg.spec[input.id], input);
    }

    /** Remove a field's error as soon as the user edits it. */
    function liveClear(form) {
        if (!form || form.dataset.hnvLive) return;
        form.dataset.hnvLive = "1";
        form.addEventListener("input", e => clearError(e.target), true);
        form.addEventListener("change", e => clearError(e.target), true);
    }

    // ---------- password strength (0-4) ----------
    function passwordStrength(pw) {
        let s = 0;
        if (!pw) return 0;
        if (pw.length >= 8) s++;
        if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
        if (/\d/.test(pw)) s++;
        if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
        return s;
    }

    // ---------- minimal styles for error messages (pages that don't have them) ----------
    (function addStyles() {
        if (document.getElementById("hnv-styles")) return;
        const css = `
            .field-error{display:block;margin-top:6px;color:#dc2626;font-size:12.5px;font-weight:500;line-height:1.4}
            .has-error input,.has-error select,.has-error textarea,
            input.has-error,select.has-error,textarea.has-error,[aria-invalid="true"]{border-color:#dc2626!important}
            .has-error input:focus,.has-error select:focus,.has-error textarea:focus,[aria-invalid="true"]:focus{box-shadow:0 0 0 3px rgba(220,38,38,.15)!important}`;
        const style = document.createElement("style");
        style.id = "hnv-styles";
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
    })();

    window.HNV = {
        RE, MSG, rules,
        length, integer, futureDate, birthDate, salaryRange, sameAs,
        cardNumber, cardExpiry, cvv, cardHolder, cardBrand, luhn, digitsOnly,
        checker, validate, runRules, attach, ruleFor,
        markError, clearError, clearErrors, showServerErrors, liveClear,
        passwordStrength
    };
})();