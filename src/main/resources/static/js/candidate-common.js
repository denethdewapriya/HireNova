/* =====================================================
   HIRENOVA — SHARED CANDIDATE SCRIPT
   Loaded by every candidate page before the page script.
   API helper, toasts, modals, confirm dialog, sidebar,
   notifications, profile/industry helpers, status helpers.

   Endpoints used here (unchanged from the original pages):
     GET /api/candidates/profile
     GET /api/industries/active
     GET /api/notifications/my?recipientType=CANDIDATE&recipientId={id}
     PUT /api/notifications/{id}/read
     PUT /api/notifications/read-all?recipientType=CANDIDATE&recipientId={id}
     DELETE /api/notifications/{id}
   ===================================================== */

(function () {
    "use strict";

    const API_BASE = window.location.origin + "/api";
    const FILE_BASE = window.location.origin;

    const token = localStorage.getItem("hirenova_token");
    const role = localStorage.getItem("hirenova_role");
    const loginEmail = localStorage.getItem("hirenova_email") || "";

    const $ = (id) => document.getElementById(id);

    const shared = {
        profile: undefined,        // undefined = not loaded, null = none
        profileRequest: null,
        industries: null,
        industriesRequest: null,
        notifications: [],
        notificationsError: "",
        notificationFilter: "all"
    };

    let sessionExpired = false;


    // =====================================================
    // SESSION / API
    // =====================================================

    function clearSession() {
        localStorage.removeItem("hirenova_token");
        localStorage.removeItem("hirenova_role");
        localStorage.removeItem("hirenova_email");
    }

    async function api(url, options = {}) {
        const config = {
            ...options,
            headers: { "Authorization": `Bearer ${token}`, ...(options.headers || {}) }
        };

        const body = options.body;
        if (body !== undefined && !(body instanceof FormData)) {
            config.headers["Content-Type"] = "application/json";
            config.body = typeof body === "string" ? body : JSON.stringify(body);
        }
        // FormData: let the browser set the multipart boundary

        const response = await fetch(`${API_BASE}${url}`, config);
        console.log(`${options.method || "GET"} ${url} → ${response.status}`);

        if (response.status === 401) {
            if (!sessionExpired) {
                sessionExpired = true;
                clearSession();
                toast("Your session has expired. Redirecting to login…", "error");
                setTimeout(() => { window.location.href = "login.html"; }, 1600);
            }
            throw new Error("Session expired");
        }

        const contentType = response.headers.get("content-type") || "";
        const text = await response.text();
        let data = text;
        if (text && contentType.includes("json")) {
            try { data = JSON.parse(text); } catch { data = text; }
        }

        if (!response.ok) {
            let message = typeof data === "string" ? data : (data?.message || data?.error || "");
            if (!message || message.trim().startsWith("<")) {
                message = response.status === 403
                    ? "You don't have permission to do that (403)."
                    : `Request failed (${response.status})`;
            }
            const error = new Error(message.slice(0, 260));
            error.status = response.status;
            // field errors from the server: { errors: { field: message } } (see validators.js)
            error.errors = data && typeof data === "object" ? data.errors : undefined;
            throw error;
        }

        return data;
    }

    function toList(data) {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.content)) return data.content;
        if (Array.isArray(data?.data)) return data.data;
        return [];
    }

    // Relative file URLs from the backend (e.g. "/uploads/cv.pdf") need the server host
    function fileUrl(url) {
        const raw = String(url || "").trim();
        if (!raw) return null;
        if (/^https?:\/\//i.test(raw)) return raw;
        return `${FILE_BASE}${raw.startsWith("/") ? "" : "/"}${raw}`;
    }


    // =====================================================
    // FORMAT HELPERS
    // =====================================================

    function esc(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function prettify(value) {
        const text = String(value || "").replace(/_/g, " ").trim().toLowerCase();
        return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
    }

    const plural = (n, word, many) => `${n} ${n === 1 ? word : (many || word + "s")}`;
    const toNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

    function initialsFrom(text, fallback = "C") {
        const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return fallback;
        return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
    }

    function parseDate(value) {
        if (!value) return null;
        if (Array.isArray(value)) {           // Jackson may send LocalDate as [yyyy, m, d]
            const [y, m = 1, d = 1, h = 0, min = 0] = value;
            return new Date(y, m - 1, d, h, min);
        }
        const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function formatDay(value, fallback = "—") {
        const d = parseDate(value);
        return d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : (value ? String(value) : fallback);
    }

    function formatDateTime(value) {
        const d = parseDate(value);
        return d ? d.toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" }) : "";
    }

    function timeAgo(value) {
        const d = parseDate(value);
        if (!d) return "";
        const s = Math.round((Date.now() - d.getTime()) / 1000);
        if (s < 0) return formatDateTime(value);
        if (s < 60) return "Just now";
        const m = Math.floor(s / 60);
        if (m < 60) return `${m} min ago`;
        const h = Math.floor(m / 60);
        if (h < 24) return `${h} hr${h === 1 ? "" : "s"} ago`;
        const days = Math.floor(h / 24);
        if (days === 1) return "Yesterday";
        if (days < 7) return `${days} days ago`;
        return formatDay(value);
    }

    function todayISO() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    // Returns { text, cls, closed, days }
    function deadlineInfo(value) {
        const d = parseDate(value);
        if (!d) return { text: value ? String(value) : "No deadline", cls: "", closed: false, days: null };
        const today = parseDate(todayISO());
        const days = Math.round((d - today) / 86400000);
        if (days < 0) return { text: `Closed ${formatDay(value)}`, cls: "is-past", closed: true, days };
        if (days === 0) return { text: "Closes today", cls: "is-soon", closed: false, days };
        if (days <= 7) return { text: `${days} day${days === 1 ? "" : "s"} left`, cls: "is-soon", closed: false, days };
        return { text: formatDay(value), cls: "", closed: false, days };
    }

    // Stable colour for a job/company based on its text
    const TONES = ["tone-gold", "tone-blue", "tone-violet", "tone-green", "tone-amber", "tone-teal"];
    function toneFor(text) {
        let h = 0;
        for (const ch of String(text || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        return TONES[h % TONES.length];
    }

    function formatFileSize(bytes) {
        if (!bytes) return "0 KB";
        const mb = bytes / (1024 * 1024);
        return mb >= 1 ? `${mb.toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function animateCount(el, target, pad = false) {
        if (!el) return;
        const end = toNumber(target);
        const format = (n) => (pad ? String(n).padStart(2, "0") : String(n));
        const start = toNumber(el.dataset.value);
        el.dataset.value = end;
        if (reduceMotion || start === end) { el.textContent = format(end); return; }
        const t0 = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - t0) / 600);
            el.textContent = format(Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    function skeleton(count = 3) {
        return Array.from({ length: count }, () => `
            <div class="skel">
                <div class="skel-circle"></div>
                <div class="skel-lines"><div class="skel-line w60"></div><div class="skel-line w40"></div></div>
            </div>`).join("");
    }

    function emptyState(icon, title, text, extra = "") {
        return `
            <div class="empty-state">
                <span class="empty-icon"><i class="${icon}"></i></span>
                <strong>${esc(title)}</strong>
                <span>${esc(text)}</span>
                ${extra}
            </div>`;
    }

    function setLoading(button, loading, label = "Saving…") {
        if (!button) return;
        if (loading) {
            if (!button.disabled) button.dataset.label = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> ${esc(label)}`;
        } else {
            button.disabled = false;
            if (button.dataset.label) button.innerHTML = button.dataset.label;
        }
    }


    // =====================================================
    // SKILLS / MATCHING
    // =====================================================

    function parseSkills(text) {
        return String(text || "").split(/[,;|\n]/).map(s => s.trim()).filter(Boolean);
    }

    const normSkill = (s) => s.toLowerCase().replace(/[^a-z0-9+#.]/g, "");

    // % of the job's required skills that appear in the candidate's skills
    function matchScore(jobSkillsText, profileSkillsText) {
        const job = parseSkills(jobSkillsText).map(normSkill).filter(Boolean);
        const mine = parseSkills(profileSkillsText).map(normSkill).filter(Boolean);
        if (!job.length || !mine.length) return null;
        const hits = job.filter(j => mine.some(m => m === j || (m.length > 2 && (m.includes(j) || j.includes(m)))));
        return Math.round((hits.length / job.length) * 100);
    }

    function matchPill(score) {
        if (score == null) return "";
        const cls = score >= 70 ? "is-high" : score >= 40 ? "is-mid" : "";
        return `<span class="match-pill ${cls}" title="How many of the required skills are in your profile"><i class="fa-solid fa-bullseye"></i>${score}% match</span>`;
    }


    // =====================================================
    // APPLICATION STATUS
    // =====================================================

    const STAGES = [
        { key: "PENDING",             label: "Applied",     icon: "fa-paper-plane" },
        { key: "SHORTLISTED",         label: "Shortlisted", icon: "fa-list-check" },
        { key: "INTERVIEW_SCHEDULED", label: "Interview",   icon: "fa-calendar-check" },
        { key: "RECOMMENDED",         label: "Recommended", icon: "fa-thumbs-up" },
        { key: "HIRED",               label: "Hired",       icon: "fa-trophy" }
    ];

    const STATUS_INFO = {
        PENDING:             { cls: "st-pending",     icon: "fa-hourglass-half", stage: 0, label: "Pending" },
        SHORTLISTED:         { cls: "st-shortlisted", icon: "fa-list-check",     stage: 1, label: "Shortlisted" },
        INTERVIEW_SCHEDULED: { cls: "st-interview",   icon: "fa-calendar-check", stage: 2, label: "Interview scheduled" },
        RECOMMENDED:         { cls: "st-recommended", icon: "fa-thumbs-up",      stage: 3, label: "Recommended" },
        SELECTED:            { cls: "st-selected",    icon: "fa-trophy",         stage: 4, label: "Selected" },
        HIRED:               { cls: "st-hired",       icon: "fa-trophy",         stage: 4, label: "Hired" },
        REJECTED:            { cls: "st-rejected",    icon: "fa-circle-xmark",   stage: -1, label: "Not selected" },
        WITHDRAWN:           { cls: "st-withdrawn",   icon: "fa-rotate-left",    stage: -2, label: "Withdrawn" }
    };

    const appStatus = (a) => String(a?.status || a?.applicationStatus || "PENDING").toUpperCase();
    const statusInfo = (s) => STATUS_INFO[s] || { cls: "st-other", icon: "fa-circle", stage: 0, label: prettify(s) };

    function statusPill(status) {
        const info = statusInfo(status);
        return `<span class="status-pill ${info.cls}"><i class="fa-solid ${info.icon}"></i>${esc(info.label)}</span>`;
    }

    const canWithdraw = (status) => !["WITHDRAWN", "REJECTED", "SELECTED", "HIRED"].includes(status);

    function stepper(status) {
        const info = statusInfo(status);
        if (info.stage < 0) {
            const ended = info.stage === -1;
            return `
                <div class="stepper ${ended ? "is-ended" : "is-withdrawn"}">
                    <div class="step is-done"><span class="step-dot"><i class="fa-solid fa-check"></i></span><span>Applied</span></div>
                    <div class="step is-current"><span class="step-dot"><i class="fa-solid ${ended ? "fa-xmark" : "fa-rotate-left"}"></i></span><span>${ended ? "Not selected" : "Withdrawn"}</span></div>
                </div>`;
        }
        const hired = info.stage === 4;
        return `
            <div class="stepper ${hired ? "is-hired" : ""}">
                ${STAGES.map((s, i) => {
                    const state = i < info.stage || hired ? "is-done" : i === info.stage ? "is-current" : "";
                    const icon = state === "is-done" ? "fa-check" : s.icon;
                    const label = i === 4 && status === "SELECTED" ? "Selected" : s.label;
                    return `<div class="step ${state}"><span class="step-dot"><i class="fa-solid ${icon}"></i></span><span>${label}</span></div>`;
                }).join("")}
            </div>`;
    }

    function miniSteps(status) {
        const info = statusInfo(status);
        const reached = info.stage < 0 ? 1 : info.stage + 1;
        const cls = info.stage === -1 ? "is-ended" : info.stage === -2 ? "is-withdrawn" : info.stage === 4 ? "is-hired" : "";
        return `<span class="mini-steps ${cls}" aria-hidden="true">${STAGES.map((_, i) => `<i class="${i < reached ? "on" : ""}"></i>`).join("")}</span>`;
    }


    // =====================================================
    // PROFILE (shared, cached)
    // =====================================================

    function loadProfile(force = false) {
        if (!force && shared.profile !== undefined) return Promise.resolve(shared.profile);
        if (!force && shared.profileRequest) return shared.profileRequest;

        shared.profileRequest = api("/candidates/profile")
            .then(p => {
                shared.profile = p && typeof p === "object" ? p : null;
                applyIdentity();
                return shared.profile;
            })
            .catch(error => {
                if (!sessionExpired) console.warn("Profile not available:", error.message);
                shared.profile = null;
                applyIdentity();
                return null;
            })
            .finally(() => { shared.profileRequest = null; });

        return shared.profileRequest;
    }

    function setProfile(profile) {
        shared.profile = profile && typeof profile === "object" ? profile : shared.profile;
        applyIdentity();
    }

    const getCandidateId = (p = shared.profile) => p?.candidateId ?? p?.id ?? null;

    // The profile DTO may not include a name; fall back to the login email
    function displayName(p = shared.profile) {
        const full = [p?.firstName, p?.lastName].filter(Boolean).join(" ").trim() || p?.fullName || p?.name;
        if (full) return full;
        const local = loginEmail.split("@")[0] || "";
        const cleaned = local.replace(/[._-]+/g, " ").replace(/\d+/g, " ").trim();
        if (!cleaned) return "Candidate";
        return cleaned.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }

    const firstName = (p = shared.profile) => p?.firstName || displayName(p).split(" ")[0];

    const PROFILE_CHECKS = [
        { key: "dateOfBirth",         label: "Date of birth" },
        { key: "gender",              label: "Gender" },
        { key: "city",                label: "City" },
        { key: "country",             label: "Country" },
        { key: "highestEducation",    label: "Education" },
        { key: "professionalSummary", label: "Professional summary" },
        { key: "skills",              label: "Skills" },
        { key: "workExperience",      label: "Work experience" }
    ];

    // hasCV: true/false/undefined (undefined = unknown → uses profile.cvUrl)
    function profileCompleteness(p = shared.profile, hasCV) {
        const items = PROFILE_CHECKS.map(c => ({ ...c, done: Boolean(p && String(p[c.key] ?? "").trim()) }));
        const cvDone = hasCV !== undefined ? Boolean(hasCV) : Boolean(p?.cvUrl);
        items.push({ key: "cv", label: "CV uploaded", done: cvDone });
        const done = items.filter(i => i.done).length;
        return { percent: Math.round((done / items.length) * 100), items, missing: items.filter(i => !i.done) };
    }

    function applyIdentity() {
        const name = displayName();
        const initials = initialsFrom(name);
        ["top-name", "sidebar-name"].forEach(id => { const el = $(id); if (el) el.textContent = name; });
        ["top-avatar", "sidebar-avatar"].forEach(id => { const el = $(id); if (el) el.textContent = initials; });
        const email = $("sidebar-email");
        if (email) email.textContent = loginEmail;

        // Sidebar profile strength card
        const card = $("sidebar-progress");
        if (card) {
            const { percent } = profileCompleteness();
            card.hidden = percent >= 100;
            const bar = card.querySelector(".meter > span");
            if (bar) bar.style.width = `${percent}%`;
            const label = card.querySelector("[data-percent]");
            if (label) label.textContent = `${percent}%`;
        }
    }


    // =====================================================
    // INDUSTRIES
    // =====================================================

    function loadIndustries() {
        if (shared.industries) return Promise.resolve(shared.industries);
        if (shared.industriesRequest) return shared.industriesRequest;
        shared.industriesRequest = api("/industries/active")
            .then(list => {
                shared.industries = new Map(toList(list).map(i => [String(i.industryId ?? i.id), i.industryName || i.name]));
                return shared.industries;
            })
            .catch(error => {
                console.warn("Industries not available:", error.message);
                shared.industries = new Map();
                return shared.industries;
            })
            .finally(() => { shared.industriesRequest = null; });
        return shared.industriesRequest;
    }

    function industryName(job) {
        if (job?.industryName) return job.industryName;
        if (job?.industry && typeof job.industry === "object") return job.industry.industryName || job.industry.name;
        if (typeof job?.industry === "string") return job.industry;
        const id = job?.industryId ?? job?.industry?.industryId;
        if (id == null) return "";
        return shared.industries?.get(String(id)) || `Industry #${id}`;
    }

    const industryKey = (job) => {
        const id = job?.industryId ?? job?.industry?.industryId;
        if (id != null) return `id:${id}`;
        const name = industryName(job);
        return name ? `name:${name.toLowerCase()}` : "none";
    };


    // =====================================================
    // TOASTS
    // =====================================================

    function toast(message, type = "success") {
        const container = $("toast-container");
        if (!container) return;
        const icons = { success: "fa-circle-check", error: "fa-circle-exclamation", info: "fa-circle-info" };
        const el = document.createElement("div");
        el.className = `toast toast-${type}`;
        el.setAttribute("role", type === "error" ? "alert" : "status");
        el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span></span>
            <button type="button" aria-label="Dismiss"><i class="fa-solid fa-xmark"></i></button>`;
        el.querySelector("span").textContent = message;
        let removed = false;
        const remove = () => {
            if (removed) return;
            removed = true;
            el.classList.add("is-leaving");
            setTimeout(() => el.remove(), 220);
        };
        el.querySelector("button").addEventListener("click", remove);
        container.appendChild(el);
        setTimeout(remove, type === "error" ? 6000 : 3500);
    }

    function showError(error, fallback) {
        if (sessionExpired) return;
        console.error(error);
        toast(error?.message || fallback, "error");
    }


    // =====================================================
    // LAYERS (modals) + CONFIRM
    // =====================================================

    const openLayers = [];

    function openLayer(layer) {
        if (typeof layer === "string") layer = $(layer);
        if (!layer || layer.classList.contains("is-open")) return;
        layer.classList.add("is-open");
        layer.setAttribute("aria-hidden", "false");
        openLayers.push(layer);
        document.body.classList.add("no-scroll");
        const focusTarget = layer.querySelector("[data-autofocus]") || layer.querySelector("[data-close]");
        setTimeout(() => focusTarget?.focus({ preventScroll: true }), 60);
    }

    function closeLayer(layer) {
        if (typeof layer === "string") layer = $(layer);
        if (!layer || !layer.classList.contains("is-open")) return;
        layer.classList.remove("is-open");
        layer.setAttribute("aria-hidden", "true");
        const i = openLayers.indexOf(layer);
        if (i > -1) openLayers.splice(i, 1);
        if (!openLayers.length) document.body.classList.remove("no-scroll");
        layer.dispatchEvent(new CustomEvent("layer:close"));
    }

    const isOpen = (layer) => (typeof layer === "string" ? $(layer) : layer)?.classList.contains("is-open");

    function wireLayers(root = document) {
        root.querySelectorAll(".layer").forEach(layer => {
            if (layer.dataset.wired) return;
            layer.dataset.wired = "1";
            layer.addEventListener("mousedown", e => { if (e.target === layer) closeLayer(layer); });
            layer.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => closeLayer(layer)));
        });
    }

    const CONFIRM_TONES = {
        danger:  { btn: "btn-danger",  icon: "fa-triangle-exclamation", iconCls: "tone-red" },
        success: { btn: "btn-success", icon: "fa-circle-check",         iconCls: "tone-green" },
        primary: { btn: "btn-primary", icon: "fa-paper-plane",          iconCls: "tone-gold" }
    };

    function confirmDialog({ title = "Are you sure?", message = "", confirmText = "Confirm", tone = "danger", icon } = {}) {
        return new Promise(resolve => {
            const layer = $("confirm-modal");
            const ok = $("confirm-ok");
            const t = CONFIRM_TONES[tone] || CONFIRM_TONES.danger;
            $("confirm-title").textContent = title;
            $("confirm-message").textContent = message;
            ok.textContent = confirmText;
            ok.className = `btn ${t.btn}`;
            const iconWrap = layer.querySelector(".confirm-icon");
            iconWrap.className = `confirm-icon ${t.iconCls}`;
            iconWrap.innerHTML = `<i class="fa-solid ${icon || t.icon}"></i>`;

            let settled = false;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                ok.removeEventListener("click", onOk);
                layer.removeEventListener("layer:close", onClose);
                closeLayer(layer);
                resolve(value);
            };
            const onOk = () => finish(true);
            const onClose = () => finish(false);
            ok.addEventListener("click", onOk);
            layer.addEventListener("layer:close", onClose);
            openLayer(layer);
            setTimeout(() => ok.focus(), 80);
        });
    }


    // =====================================================
    // FORM VALIDATION
    // =====================================================

    function clearFieldErrors(form) {
        form.querySelectorAll(".field.has-error").forEach(f => f.classList.remove("has-error"));
        form.querySelectorAll(".field-error").forEach(m => m.remove());
    }

    function markFieldError(input, message) {
        const field = input.closest(".field");
        if (!field) return;
        field.classList.add("has-error");
        const note = document.createElement("small");
        note.className = "field-error";
        note.textContent = message;
        field.appendChild(note);
    }

    function validateForm(form, extraCheck) {
        clearFieldErrors(form);
        let firstInvalid = null;
        form.querySelectorAll("input, select, textarea").forEach(input => {
            if (["hidden", "checkbox", "file"].includes(input.type) || input.disabled) return;
            if (input.hasAttribute("required") && !input.value.trim()) input.value = "";
            let message = "";
            if (!input.checkValidity()) {
                message = input.validity.valueMissing ? "This field is required." : input.validationMessage;
            } else if (extraCheck) {
                message = extraCheck(input) || "";
            }
            // shared rules registered with HNV.attach(form, ...) - see js/validators.js
            // (our clearer message replaces the browser's, except for "required")
            if (window.HNV && !(input.validity && input.validity.valueMissing)) {
                const shared = HNV.ruleFor(form, input);
                if (shared) message = shared;
            }
            if (message) {
                markFieldError(input, message);
                firstInvalid = firstInvalid || input;
            }
        });
        firstInvalid?.focus();
        return !firstInvalid;
    }


    // =====================================================
    // SHARED MODALS (injected once per page)
    // =====================================================

    function injectSharedMarkup() {
        if (!$("toast-container")) {
            document.body.insertAdjacentHTML("beforeend", `<div class="toast-stack" id="toast-container" aria-live="polite"></div>`);
        }

        if (!$("confirm-modal")) {
            document.body.insertAdjacentHTML("beforeend", `
                <div class="layer layer-top" id="confirm-modal" aria-hidden="true">
                    <div class="modal modal-sm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
                        <div class="confirm-body">
                            <span class="confirm-icon"><i class="fa-solid fa-triangle-exclamation"></i></span>
                            <h2 id="confirm-title">Are you sure?</h2>
                            <p id="confirm-message"></p>
                        </div>
                        <div class="modal-foot">
                            <button type="button" class="btn btn-light" data-close>Cancel</button>
                            <button type="button" class="btn btn-danger" id="confirm-ok">Confirm</button>
                        </div>
                    </div>
                </div>`);
        }

        if (!$("all-notifications-overlay")) {
            document.body.insertAdjacentHTML("beforeend", `
                <div class="layer" id="all-notifications-overlay" aria-hidden="true">
                    <div class="modal modal-lg modal-tall" role="dialog" aria-modal="true" aria-labelledby="all-notifications-title">
                        <div class="modal-head">
                            <div>
                                <span class="kicker">HireNova</span>
                                <h2 id="all-notifications-title">All notifications</h2>
                                <p id="all-notifications-summary">Loading…</p>
                            </div>
                            <div class="head-actions">
                                <button class="btn btn-soft btn-sm" id="all-mark-read-btn" type="button">
                                    <i class="fa-solid fa-check-double"></i> <span>Mark all read</span>
                                </button>
                                <button class="icon-btn" type="button" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
                            </div>
                        </div>
                        <div class="segmented" id="notification-filters">
                            <button type="button" class="is-active" data-filter="all">All</button>
                            <button type="button" data-filter="unread">Unread</button>
                        </div>
                        <div class="modal-body notif-full-list" id="all-notifications-list"></div>
                    </div>
                </div>`);
        }
    }


    // =====================================================
    // NOTIFICATIONS
    // =====================================================

    const nId = (n) => n?.notificationId ?? n?.id;
    const nUnread = (n) => !(n?.isRead === true || n?.read === true);
    const nType = (n) => String(n?.notificationType || n?.type || "INFO").toUpperCase();
    const nDate = (n) => n?.createdAt || n?.createdDate || n?.sentAt;
    const nTitle = (n) => n?.title || prettify(nType(n)) || "Notification";
    const nMessage = (n) => n?.message || n?.notificationMessage || "You have a new notification.";

    function nIcon(type) {
        if (/(REJECT|CANCEL)/.test(type)) return ["tone-red", "fa-xmark"];
        if (/(SELECTED|HIRED|APPROVED)/.test(type)) return ["tone-green", "fa-trophy"];
        if (type.includes("INTERVIEW")) return ["tone-violet", "fa-calendar-check"];
        if (/(SHORTLIST|RECOMMEND)/.test(type)) return ["tone-blue", "fa-thumbs-up"];
        if (/(APPLICATION|APPLIED)/.test(type)) return ["tone-gold", "fa-paper-plane"];
        return ["tone-gold", "fa-bell"];
    }

    const sortedNotifications = () => [...shared.notifications].sort((a, b) =>
        (parseDate(nDate(b))?.getTime() || 0) - (parseDate(nDate(a))?.getTime() || 0));

    async function loadNotifications() {
        try {
            const profile = await loadProfile();
            const candidateId = getCandidateId(profile);
            if (candidateId == null) {
                const e = new Error("Notifications need your candidate ID, which the profile API doesn't return yet.");
                e.noId = true;
                throw e;
            }
            const data = await api(`/notifications/my?recipientType=CANDIDATE&recipientId=${encodeURIComponent(candidateId)}`);
            shared.notifications = toList(data);
            shared.notificationsError = "";
        } catch (error) {
            if (sessionExpired) return;
            if (!error.noId) console.error("Notification error:", error);
            if (!shared.notifications.length) shared.notificationsError = error.message || "Couldn't load notifications.";
        }
        renderNotifications();
        document.dispatchEvent(new CustomEvent("hn:notifications", { detail: shared.notifications }));
    }

    function feedItemHTML(n, clickable) {
        const [tone, icon] = nIcon(nType(n));
        const unread = nUnread(n);
        const id = nId(n);
        return `
            <div class="feed-item ${clickable && unread ? "is-unread" : ""}"
                 ${clickable && unread ? `data-id="${esc(id ?? "")}" role="button" tabindex="0" title="Mark as read"` : ""}>
                <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                <div class="feed-text">
                    <strong>${esc(nTitle(n))}</strong>
                    <span>${esc(nMessage(n))}</span>
                    <small title="${esc(formatDateTime(nDate(n)))}">${esc(timeAgo(nDate(n)))}</small>
                </div>
                ${unread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}
            </div>`;
    }

    function renderFeed(container, list, clickable) {
        if (!container) return;
        if (shared.notificationsError && !list.length) {
            container.innerHTML = emptyState("fa-regular fa-bell-slash", "Notifications unavailable", shared.notificationsError);
            return;
        }
        if (!list.length) {
            container.innerHTML = emptyState("fa-regular fa-bell-slash", "No notifications", "You're all caught up.");
            return;
        }
        container.innerHTML = list.map(n => feedItemHTML(n, clickable)).join("");
    }

    function renderNotifications() {
        const list = sortedNotifications();
        const unread = list.filter(nUnread).length;

        const badge = $("notification-badge");
        if (badge) {
            badge.textContent = unread > 99 ? "99+" : String(unread);
            badge.hidden = unread === 0;
        }
        $("notification-btn")?.setAttribute("aria-label", unread ? `Notifications (${unread} unread)` : "Notifications");

        const summary = $("notification-summary");
        if (summary) {
            summary.textContent = shared.notificationsError && !list.length ? "Unavailable right now"
                : unread ? plural(unread, "new notification") : "You're all caught up";
        }

        renderFeed($("popup-notification-list"), list.slice(0, 8), true);
        renderFeed($("recent-notification-list"), list.slice(0, 4), false);
        if (isOpen("all-notifications-overlay")) renderAllNotifications();
    }

    function renderAllNotifications() {
        const container = $("all-notifications-list");
        if (!container) return;
        const list = sortedNotifications();
        const unreadCount = list.filter(nUnread).length;
        const visible = shared.notificationFilter === "unread" ? list.filter(nUnread) : list;

        $("all-notifications-summary").textContent = `${plural(list.length, "notification")} • ${unreadCount} unread`;

        if (shared.notificationsError && !list.length) {
            container.innerHTML = emptyState("fa-regular fa-bell-slash", "Notifications unavailable", shared.notificationsError);
            return;
        }
        if (!visible.length) {
            container.innerHTML = shared.notificationFilter === "unread"
                ? emptyState("fa-solid fa-check-double", "No unread notifications", "You're all caught up.")
                : emptyState("fa-regular fa-bell-slash", "No notifications yet", "Updates about your applications will appear here.");
            return;
        }

        container.innerHTML = visible.map(n => {
            const id = nId(n);
            const unread = nUnread(n);
            const [tone, icon] = nIcon(nType(n));
            return `
                <div class="notif-row ${unread ? "is-unread" : ""}">
                    <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="feed-text">
                        <strong>${unread ? `<span class="unread-dot"></span>` : ""}${esc(nTitle(n))}</strong>
                        <span>${esc(nMessage(n))}</span>
                        <small>${esc(formatDateTime(nDate(n)))}</small>
                    </div>
                    <div class="notif-actions">
                        ${unread
                            ? `<button type="button" class="mini-btn read" data-action="read" data-id="${esc(id ?? "")}"><i class="fa-solid fa-check"></i> Mark read</button>`
                            : `<span class="read-badge"><i class="fa-solid fa-check"></i> Read</span>`}
                        <button type="button" class="mini-btn delete" data-action="delete" data-id="${esc(id ?? "")}" aria-label="Delete notification" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>`;
        }).join("");
    }

    async function markNotificationRead(id) {
        if (!id) return;
        const target = shared.notifications.find(n => String(nId(n)) === String(id));
        if (target) { target.isRead = true; target.read = true; renderNotifications(); }
        try {
            await api(`/notifications/${encodeURIComponent(id)}/read`, { method: "PUT" });
        } catch (error) {
            showError(error, "Failed to mark notification as read.");
        }
        loadNotifications();
    }

    async function deleteNotification(id) {
        if (!id) return;
        const ok = await confirmDialog({ title: "Delete notification?", message: "This notification will be permanently removed.", confirmText: "Delete" });
        if (!ok) return;
        try {
            await api(`/notifications/${encodeURIComponent(id)}`, { method: "DELETE" });
            shared.notifications = shared.notifications.filter(n => String(nId(n)) !== String(id));
            renderNotifications();
            toast("Notification deleted.");
        } catch (error) {
            showError(error, "Failed to delete notification.");
        }
        loadNotifications();
    }

    async function markAllRead(event) {
        const button = event?.currentTarget;
        if (!shared.notifications.some(nUnread)) { toast("You're already all caught up.", "info"); return; }
        setLoading(button, true, "Marking…");
        try {
            const candidateId = getCandidateId(await loadProfile());
            if (candidateId == null) throw new Error("Candidate ID could not be determined.");
            await api(`/notifications/read-all?recipientType=CANDIDATE&recipientId=${encodeURIComponent(candidateId)}`, { method: "PUT" });
            toast("All notifications marked as read.");
        } catch (error) {
            showError(error, "Failed to mark notifications as read.");
        } finally {
            setLoading(button, false);
        }
        loadNotifications();
    }

    function openAllNotifications() {
        closePopup();
        renderAllNotifications();
        openLayer("all-notifications-overlay");
        loadNotifications();
    }

    let closePopup = () => {};

    function wireNotifications() {
        const button = $("notification-btn");
        const popup = $("notification-popup");

        if (button && popup) {
            closePopup = () => {
                if (popup.hidden) return;
                popup.hidden = true;
                button.setAttribute("aria-expanded", "false");
            };
            button.addEventListener("click", e => {
                e.stopPropagation();
                if (popup.hidden) {
                    popup.hidden = false;
                    button.setAttribute("aria-expanded", "true");
                    loadNotifications();
                } else {
                    closePopup();
                }
            });
            document.addEventListener("click", e => {
                if (popup.hidden) return;
                const path = e.composedPath();
                if (!path.includes(popup) && !path.includes(button)) closePopup();
            });
        }

        const popupList = $("popup-notification-list");
        popupList?.addEventListener("click", e => {
            const item = e.target.closest(".feed-item[data-id]");
            if (item) markNotificationRead(item.dataset.id);
        });
        popupList?.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const item = e.target.closest(".feed-item[data-id]");
            if (!item) return;
            e.preventDefault();
            markNotificationRead(item.dataset.id);
        });

        $("mark-all-notifications")?.addEventListener("click", markAllRead);
        $("all-mark-read-btn")?.addEventListener("click", markAllRead);
        document.querySelectorAll("[data-open-notifications]").forEach(b => b.addEventListener("click", e => {
            e.preventDefault();
            openAllNotifications();
        }));

        $("notification-filters")?.addEventListener("click", e => {
            const b = e.target.closest("[data-filter]");
            if (!b) return;
            shared.notificationFilter = b.dataset.filter;
            document.querySelectorAll("#notification-filters [data-filter]").forEach(x => x.classList.toggle("is-active", x === b));
            renderAllNotifications();
        });

        $("all-notifications-list")?.addEventListener("click", e => {
            const b = e.target.closest("[data-action]");
            if (!b) return;
            if (b.dataset.action === "read") markNotificationRead(b.dataset.id);
            if (b.dataset.action === "delete") deleteNotification(b.dataset.id);
        });
    }


    // =====================================================
    // START
    // =====================================================

    function start() {
        // Same rule as the original pages: candidates only
        if (!token || !String(role || "").toUpperCase().includes("CANDIDATE")) {
            clearSession();
            window.location.href = "login.html";
            return false;
        }

        injectSharedMarkup();
        wireLayers();

        $("menu-toggle")?.addEventListener("click", () => document.body.classList.add("sidebar-open"));
        $("sidebar-close")?.addEventListener("click", () => document.body.classList.remove("sidebar-open"));
        $("sidebar-backdrop")?.addEventListener("click", () => document.body.classList.remove("sidebar-open"));

        // "Change password" link in the sidebar menu (opens change-password.html)
        const menu = document.querySelector(".sidebar-nav");
        if (menu && !menu.querySelector("[data-change-password]")) {
            const link = document.createElement("a");
            link.href = "change-password.html";
            link.className = "nav-item";
            link.dataset.changePassword = "";
            link.innerHTML = '<i class="fa-solid fa-key"></i><span>Change password</span>';
            menu.appendChild(link);
        }

        $("logout-btn")?.addEventListener("click", () => {
            clearSession();
            window.location.href = "login.html";
        });

        wireNotifications();

        document.addEventListener("keydown", e => {
            if (e.key !== "Escape") return;
            const popup = $("notification-popup");
            if (popup && !popup.hidden) { closePopup(); $("notification-btn")?.focus(); return; }
            const top = openLayers[openLayers.length - 1];
            if (top) closeLayer(top);
            else document.body.classList.remove("sidebar-open");
        });

        applyIdentity();
        loadProfile().then(() => loadNotifications());
        setInterval(() => { if (!document.hidden && !sessionExpired) loadNotifications(); }, 60000);

        if (window.location.hash === "#notifications") {
            history.replaceState(null, "", window.location.pathname + window.location.search);
            openAllNotifications();
        }
        return true;
    }

    window.HireNova = {
        start, api, toList, fileUrl,
        esc, prettify, plural, toNumber, initialsFrom, parseDate, formatDay, formatDateTime, timeAgo, todayISO,
        deadlineInfo, formatFileSize, toneFor, animateCount, skeleton, emptyState, setLoading,
        parseSkills, matchScore, matchPill,
        STAGES, appStatus, statusInfo, statusPill, canWithdraw, stepper, miniSteps,
        loadProfile, setProfile, getCandidateId, displayName, firstName, profileCompleteness,
        loadIndustries, industryName, industryKey,
        toast, showError, openLayer, closeLayer, isOpen, wireLayers, confirmDialog,
        validateForm, clearFieldErrors, openAllNotifications,
        get profile() { return shared.profile; },
        get loginEmail() { return loginEmail; },
        get sessionExpired() { return sessionExpired; }
    };
})();