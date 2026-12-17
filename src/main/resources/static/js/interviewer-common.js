/* =====================================================
   HIRENOVA — INTERVIEWER · SHARED SCRIPT
   Loaded by every interviewer-*.html page before the page script.

   Provides: API helper, auth guard, toasts, modals, confirm
   dialog, form validation, sidebar, status pills, the
   interviewer identity (ID + profile), the notification
   popover / "all notifications" modal, the interview
   details modal (start / complete) and the feedback form
   (create / view / edit / delete).

   Endpoints are exactly the ones the old interviewer pages used:
   GET  /api/interviewers/interviews
   GET  /api/interviewers/interviews/{id}
   PUT  /api/interviewers/interviews/{id}/start
   PUT  /api/interviewers/interviews/{id}/complete
   GET  /api/interviewers/me
   GET  /api/recruitment-officer/interviews/feedback
   GET  /api/recruitment-officer/interviews/feedback/{id}
   POST /api/recruitment-officer/interviews/feedback
   PUT  /api/recruitment-officer/interviews/feedback/{id}
   DELETE /api/recruitment-officer/interviews/feedback/{id}
   GET  /api/notifications/my?recipientType=INTERVIEWER&recipientId={id}
   PUT  /api/notifications/{id}/read
   PUT  /api/notifications/read-all?recipientType=INTERVIEWER&recipientId={id}
   ===================================================== */

(function () {
    "use strict";

    const API_BASE = window.location.origin + "/api";
    const LOGIN_PAGE = "staff-login.html";

    const token = localStorage.getItem("hirenova_token");
    const role = localStorage.getItem("hirenova_role");
    const loginEmail = localStorage.getItem("hirenova_email") || "";

    const $ = (id) => document.getElementById(id);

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
            headers: {
                "Authorization": `Bearer ${token}`,
                ...(options.headers || {})
            }
        };

        if (options.body !== undefined) {
            config.headers["Content-Type"] = "application/json";
            config.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }

        const response = await fetch(`${API_BASE}${url}`, config);
        console.log(`${options.method || "GET"} ${url} → ${response.status}`);

        if (response.status === 401) {
            if (!sessionExpired) {
                sessionExpired = true;
                clearSession();
                toast("Your login session has expired. Redirecting to staff login…", "error");
                setTimeout(() => { window.location.href = LOGIN_PAGE; }, 1600);
            }
            throw new Error("Session expired");
        }

        const text = await response.text();
        let data = null;
        if (text && text.trim()) {
            try { data = JSON.parse(text); } catch { data = text; }
        }

        if (!response.ok) {
            let message = typeof data === "string" ? data : (data?.message || data?.error || "");
            if (response.status === 403 && !message) message = "You are not allowed to do this. Please check your interviewer account.";
            if (!message || String(message).trim().startsWith("<")) message = `Request failed (${response.status})`;
            const error = new Error(String(message).slice(0, 240));
            error.status = response.status;
            // field errors from the server: { errors: { field: message } } (see validators.js)
            error.errors = data && typeof data === "object" ? data.errors : undefined;
            throw error;
        }

        return data;
    }

    // Accepts plain arrays and Spring Page / wrapper objects
    function toList(data) {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.content)) return data.content;
        if (Array.isArray(data?.data)) return data.data;
        return [];
    }


    // =====================================================
    // SHARED DATA (cached per page load)
    // =====================================================

    const cache = {
        interviews: null,     // Promise<array>
        feedback: null,       // Promise<array>
        interviewerId: null,
        profile: null
    };

    // GET /api/interviewers/interviews — the logged-in interviewer's interviews
    function loadInterviews(force = false) {
        if (force || !cache.interviews) {
            cache.interviews = api("/interviewers/interviews").then(toList).catch(error => {
                cache.interviews = null;
                throw error;
            });
        }
        return cache.interviews;
    }

    // GET /api/recruitment-officer/interviews/feedback — the interviewer's own feedback
    function loadFeedback(force = false) {
        if (force || !cache.feedback) {
            cache.feedback = api("/recruitment-officer/interviews/feedback").then(toList).catch(error => {
                cache.feedback = null;
                throw error;
            });
        }
        return cache.feedback;
    }

    // GET /api/interviewers/me — the logged-in interviewer's own profile.
    // (The email comes from the JWT, so nobody can load someone else's profile.)
    async function loadProfile(force = false) {
        if (cache.profile && !force) return cache.profile;
        if (!cache.profileRequest || force) {
            cache.profileRequest = api("/interviewers/me").then(profile => {
                cache.profile = profile;
                if (profile?.interviewerId != null) cache.interviewerId = profile.interviewerId;
                fillIdentity();
                return profile;
            }).finally(() => { cache.profileRequest = null; });
        }
        return cache.profileRequest;
    }

    // The interviewer ID (used for notifications) comes from /me
    async function getInterviewerId() {
        if (cache.interviewerId != null) return cache.interviewerId;
        try {
            await loadProfile();
        } catch (error) {
            if (sessionExpired) throw error;
            console.warn("Interviewer profile could not be loaded", error);
        }
        return cache.interviewerId;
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

    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    const toNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const upper = (v) => String(v || "").trim().toUpperCase();

    function initialsFrom(text, fallback = "?") {
        const parts = String(text || "").trim().split(/[\s._-]+/).filter(Boolean);
        if (!parts.length) return fallback;
        return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
    }

    // Stable colour variant for an avatar (v1…v4)
    function avatarVariant(seed) {
        let h = 0;
        for (const ch of String(seed || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        return `v${(h % 4) + 1}`;
    }

    function parseDate(value) {
        if (!value) return null;
        if (Array.isArray(value)) {           // Jackson array form [y, m, d, h, min]
            const [y, m = 1, d = 1, hh = 0, mm = 0] = value;
            return new Date(y, m - 1, d, hh, mm);
        }
        const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function formatDay(value) {
        const d = parseDate(value);
        return d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
    }

    function formatDateTime(value) {
        const d = parseDate(value);
        return d ? d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
    }

    function formatTime(value) {
        const d = parseDate(value);
        return d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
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
        return formatDateTime(value);
    }

    function daysUntil(value) {
        const d = parseDate(value);
        if (!d) return null;
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const day = new Date(d); day.setHours(0, 0, 0, 0);
        return Math.round((day - today) / 86400000);
    }

    function todayISO() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    function skillsList(value) {
        if (Array.isArray(value)) return value.map(String).map(s => s.trim()).filter(Boolean);
        return String(value || "").split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
    }

    function chips(value, max = 4) {
        const list = skillsList(value);
        if (!list.length) return "";
        const shown = list.slice(0, max).map(s => `<span class="chip" title="${esc(s)}">${esc(s)}</span>`).join("");
        const more = list.length > max ? `<span class="chip chip-more">+${list.length - max}</span>` : "";
        return `<div class="chips">${shown}${more}</div>`;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function animateCount(el, target, suffix = "") {
        if (!el) return;
        const end = toNumber(target);
        const decimals = String(target).includes(".") ? 1 : 0;
        const start = toNumber(el.dataset.value);
        el.dataset.value = end;
        const fmt = (n) => `${n.toFixed(decimals)}${suffix}`;
        if (reduceMotion || start === end) { el.textContent = fmt(end); return; }
        const t0 = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - t0) / 600);
            el.textContent = fmt(start + (end - start) * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    function skeleton(count = 3, cls = "skel") {
        return Array.from({ length: count }, () => `
            <div class="${cls}">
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
            if (button.dataset.busy === "1") return;
            button.dataset.busy = "1";
            button.dataset.label = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> ${esc(label)}`;
        } else {
            button.dataset.busy = "";
            button.disabled = false;
            if (button.dataset.label) button.innerHTML = button.dataset.label;
        }
    }

    // Query string helpers for deep links (?view=12&status=PENDING)
    function param(name) {
        return new URLSearchParams(window.location.search).get(name);
    }

    function setParam(name, value) {
        const url = new URL(window.location.href);
        if (value == null || value === "") url.searchParams.delete(name);
        else url.searchParams.set(name, value);
        history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    // =====================================================
    // STATUS PILLS
    // =====================================================

    const STATUS = {
        SCHEDULED:     ["st-active",    "fa-calendar-check",   "Scheduled"],
        IN_PROGRESS:   ["st-pending",   "fa-circle-play",      "In progress"],
        COMPLETED:     ["st-approved",  "fa-circle-check",     "Completed"],
        CANCELLED:     ["st-cancelled", "fa-ban",              "Cancelled"],
        RECOMMEND:     ["st-approved",  "fa-thumbs-up",        "Recommend"],
        NOT_RECOMMEND: ["st-rejected",  "fa-thumbs-down",      "Not recommend"],
        // application statuses that appear on feedback
        PENDING:             ["st-pending",   "fa-hourglass-half", "Pending"],
        SHORTLISTED:         ["st-active",    "fa-list-check",     "Shortlisted"],
        INTERVIEW_SCHEDULED: ["st-accent",    "fa-calendar-check", "Interview scheduled"],
        RECOMMENDED:         ["st-done",      "fa-star",           "Recommended"],
        SELECTED:            ["st-approved",  "fa-user-check",     "Selected"],
        HIRED:               ["st-approved",  "fa-handshake",      "Hired"],
        REJECTED:            ["st-rejected",  "fa-circle-xmark",   "Rejected"],
        WITHDRAWN:           ["st-cancelled", "fa-arrow-rotate-left", "Withdrawn"]
    };

    function statusPill(status, labelOverride) {
        const key = upper(status);
        const [cls, icon, label] = STATUS[key] || ["st-other", "fa-circle", prettify(key) || "Unknown"];
        return `<span class="status-pill ${cls}"><i class="fa-solid ${icon}"></i>${esc(labelOverride || label)}</span>`;
    }

    function statusLabel(status) {
        const key = upper(status);
        return STATUS[key]?.[2] || prettify(key) || "Unknown";
    }

    function normalizeRecommendation(value) {
        if (!value) return "";
        const n = String(value).trim().toUpperCase().replace(/[-\s]/g, "_");
        if (n === "NOTRECOMMEND") return "NOT_RECOMMEND";
        return n;
    }

    function typeInfo(type) {
        const v = upper(type);
        if (/(ONLINE|VIDEO|ZOOM|MEET)/.test(v)) return ["fa-video", "Online"];
        if (v.includes("PHONE")) return ["fa-phone", "Phone"];
        if (/(ONSITE|IN_PERSON|OFFLINE)/.test(v)) return ["fa-building", "Onsite"];
        return ["fa-calendar", prettify(v) || "Not specified"];
    }

    function safeUrl(url) {
        const u = String(url || "").trim();
        if (!u) return "";
        return /^https?:\/\//i.test(u) ? u : `https://${u}`;
    }

    function stars(rating, max = 5) {
        const v = Math.round(toNumber(rating));
        return `<span class="stars" aria-label="${v} out of ${max}">${Array.from({ length: max }, (_, i) =>
            `<i class="fa-${i < v ? "solid" : "regular"} fa-star"></i>`).join("")}</span>`;
    }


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

    function wireLayers() {
        document.querySelectorAll(".layer").forEach(layer => {
            layer.addEventListener("mousedown", e => { if (e.target === layer) closeLayer(layer); });
            layer.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => closeLayer(layer)));
        });
    }

    const CONFIRM_TONES = {
        danger:  { btn: "btn-danger",  icon: "fa-triangle-exclamation", iconCls: "tone-red" },
        success: { btn: "btn-success", icon: "fa-circle-check",         iconCls: "tone-green" },
        primary: { btn: "btn-primary", icon: "fa-star",                 iconCls: "tone-accent" }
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

    // extraCheck(input) may return an error message string
    function validateForm(form, extraCheck) {
        clearFieldErrors(form);
        let firstInvalid = null;
        form.querySelectorAll("input, select, textarea").forEach(input => {
            if (input.type === "hidden" || input.type === "checkbox" || input.type === "radio" || input.disabled) return;
            if (input.hasAttribute("required") && !input.value.trim()) input.value = "";
            let message = "";
            if (!input.checkValidity()) {
                message = input.validity.valueMissing
                    ? ((extraCheck && extraCheck(input)) || "This field is required.")
                    : input.validationMessage;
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
    // SIDEBAR / HEADER
    // =====================================================

    function openSidebar() { document.body.classList.add("sidebar-open"); }
    function closeSidebar() { document.body.classList.remove("sidebar-open"); }

    function displayName() {
        const p = cache.profile;
        const full = p ? `${p.firstName || ""} ${p.lastName || ""}`.trim() : "";
        if (full) return full;
        const local = loginEmail.split("@")[0] || "";
        if (!local) return "Interviewer";
        return local.split(/[._-]+/).filter(Boolean)
            .map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
    }

    function fillIdentity() {
        const name = displayName();
        ["top-user-name", "sidebar-user-name"].forEach(id => { const el = $(id); if (el) el.textContent = name; });
        ["top-avatar", "sidebar-avatar"].forEach(id => { const el = $(id); if (el) el.textContent = initialsFrom(name, "IV"); });
        const email = $("sidebar-email");
        if (email) email.textContent = cache.profile?.email || loginEmail;
        document.dispatchEvent(new CustomEvent("hirenova:identity", { detail: { name, profile: cache.profile } }));
    }

    function setNavBadge(id, count) {
        const badge = $(id);
        if (!badge) return;
        badge.textContent = count > 99 ? "99+" : String(count);
        badge.hidden = !(count > 0);
    }

    // Sidebar badge: completed interviews still waiting for feedback
    async function refreshPendingBadge() {
        try {
            const [interviews, feedback] = await Promise.all([loadInterviews(), loadFeedback()]);
            const done = new Set(feedback.map(f => String(f.interviewId)));
            setNavBadge("nav-feedback-badge", interviews.filter(i => upper(i.status) === "COMPLETED" && !done.has(String(i.interviewId))).length);
        } catch { /* badge is optional */ }
    }


    // =====================================================
    // NOTIFICATIONS
    // =====================================================

    const notif = { list: [], error: "", loaded: false, filter: "all" };

    const nId = (n) => n?.notificationId ?? n?.id;
    const nUnread = (n) => (n?.isRead ?? n?.read) === false;
    const nType = (n) => upper(n?.notificationType || n?.type || "INFO");
    const nDate = (n) => n?.createdAt || n?.createdDate || n?.sentAt;
    const nTitle = (n) => n?.subject || n?.title || prettify(nType(n)) || "Notification";
    const nMessage = (n) => n?.message || n?.messageText || n?.notificationMessage || "You have a new notification.";

    function nIcon(type) {
        if (/(CANCEL|REJECT)/.test(type)) return ["tone-red", "fa-calendar-xmark"];
        if (type.includes("FEEDBACK")) return ["tone-amber", "fa-comment-dots"];
        if (type.includes("COMPLETE")) return ["tone-green", "fa-circle-check"];
        if (type.includes("INTERVIEW")) return ["tone-accent", "fa-calendar-check"];
        return ["tone-blue", "fa-bell"];
    }

    function sortedNotifications() {
        return [...notif.list].sort((a, b) =>
            (parseDate(nDate(b))?.getTime() || 0) - (parseDate(nDate(a))?.getTime() || 0));
    }

    async function loadNotifications() {
        try {
            const id = await getInterviewerId();
            if (id == null) {
                notif.list = [];
                notif.error = "";
            } else {
                notif.list = toList(await api(`/notifications/my?recipientType=INTERVIEWER&recipientId=${encodeURIComponent(id)}`));
                notif.error = "";
            }
        } catch (error) {
            if (sessionExpired) return;
            console.error("Notification error:", error);
            if (!notif.list.length) notif.error = error.message || "Couldn't load notifications.";
        }
        notif.loaded = true;
        renderNotifications();
    }

    function feedRow(n) {
        const [tone, icon] = nIcon(nType(n));
        const isUnread = nUnread(n);
        return `
            <div class="feed-item ${isUnread ? "is-unread" : ""}"
                 ${isUnread ? `data-id="${esc(nId(n) ?? "")}" role="button" tabindex="0" title="Mark as read"` : ""}>
                <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                <div class="feed-text">
                    <strong>${esc(nTitle(n))}</strong>
                    <span>${esc(nMessage(n))}</span>
                    <small title="${esc(formatDateTime(nDate(n)))}">${esc(timeAgo(nDate(n)))}</small>
                </div>
                ${isUnread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}
            </div>`;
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
            summary.textContent = notif.error ? "Couldn't load notifications"
                : unread ? plural(unread, "new notification") : "You're all caught up";
        }

        const container = $("popup-notification-list");
        if (container) {
            if (notif.error && !list.length) {
                container.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", notif.error);
            } else if (!list.length) {
                container.innerHTML = emptyState("fa-regular fa-bell-slash", "No notifications", "You're all caught up.");
            } else {
                container.innerHTML = list.slice(0, 8).map(feedRow).join("");
            }
        }
        renderAllNotifications();
    }

    // "All notifications" modal
    function renderAllNotifications() {
        const box = $("all-notifications-list");
        if (!box) return;
        const list = sortedNotifications();
        const unread = list.filter(nUnread).length;
        document.querySelectorAll("#notif-segmented [data-filter]").forEach(b => {
            const k = b.dataset.filter;
            b.classList.toggle("is-active", k === notif.filter);
            const c = k === "unread" ? unread : k === "read" ? list.length - unread : list.length;
            b.querySelector(".seg-count").textContent = c;
        });
        let shown = list;
        if (notif.filter === "unread") shown = list.filter(nUnread);
        if (notif.filter === "read") shown = list.filter(n => !nUnread(n));

        if (!notif.loaded) { box.innerHTML = skeleton(4); return; }
        if (notif.error && !list.length) {
            box.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", notif.error);
            return;
        }
        if (!shown.length) {
            box.innerHTML = emptyState("fa-regular fa-bell-slash",
                notif.filter === "unread" ? "You're all caught up" : "No notifications",
                notif.filter === "unread" ? "There are no unread notifications." : "Interview updates will show up here.");
            return;
        }
        box.innerHTML = shown.map(n => {
            const [tone, icon] = nIcon(nType(n));
            const isUnread = nUnread(n);
            return `
                <div class="notif-row ${isUnread ? "is-unread" : ""}">
                    <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="feed-text">
                        <strong>${esc(nTitle(n))} ${isUnread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}</strong>
                        <span>${esc(nMessage(n))}</span>
                        <small title="${esc(formatDateTime(nDate(n)))}">${esc(timeAgo(nDate(n)))}</small>
                    </div>
                    <div class="notif-actions">
                        ${isUnread
                            ? `<button class="mini-btn read" type="button" data-read="${esc(nId(n) ?? "")}"><i class="fa-solid fa-check"></i> Mark read</button>`
                            : `<span class="read-badge"><i class="fa-solid fa-check-double"></i> Read</span>`}
                    </div>
                </div>`;
        }).join("");
    }

    async function markNotificationRead(id) {
        if (!id) return;
        const target = notif.list.find(n => String(nId(n)) === String(id));
        if (target) { target.isRead = true; target.read = true; renderNotifications(); }
        try {
            await api(`/notifications/${encodeURIComponent(id)}/read`, { method: "PUT" });
        } catch (error) {
            showError(error, "Failed to mark notification as read.");
        }
        await loadNotifications();
    }

    async function markAllRead(event) {
        const button = event?.currentTarget;
        if (!notif.list.some(nUnread)) {
            toast("You're already all caught up.", "info");
            return;
        }
        setLoading(button, true, "Marking…");
        try {
            const id = await getInterviewerId();
            if (id == null) throw new Error("Interviewer ID could not be determined.");
            await api(`/notifications/read-all?recipientType=INTERVIEWER&recipientId=${encodeURIComponent(id)}`, { method: "PUT" });
            notif.list.forEach(n => { n.isRead = true; n.read = true; });
            toast("All notifications marked as read.");
        } catch (error) {
            showError(error, "Failed to mark notifications as read.");
        } finally {
            setLoading(button, false);
        }
        await loadNotifications();
    }

    function wireNotifications() {
        const button = $("notification-btn");
        const popup = $("notification-popup");
        if (!button || !popup) return null;

        const close = () => {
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
                close();
            }
        });

        // composedPath() survives re-rendering of the clicked item
        document.addEventListener("click", e => {
            if (popup.hidden) return;
            const path = e.composedPath();
            if (!path.includes(popup) && !path.includes(button)) close();
        });

        const list = $("popup-notification-list");
        list?.addEventListener("click", e => {
            const item = e.target.closest(".feed-item[data-id]");
            if (item) markNotificationRead(item.dataset.id);
        });
        list?.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const item = e.target.closest(".feed-item[data-id]");
            if (!item) return;
            e.preventDefault();
            markNotificationRead(item.dataset.id);
        });

        $("mark-all-notifications")?.addEventListener("click", markAllRead);

        // All notifications modal
        document.querySelectorAll("[data-open-notifications]").forEach(b => b.addEventListener("click", () => {
            close();
            renderAllNotifications();
            openLayer("all-notifications-modal");
            loadNotifications();
        }));
        $("notif-segmented")?.addEventListener("click", e => {
            const b = e.target.closest("[data-filter]");
            if (!b) return;
            notif.filter = b.dataset.filter;
            renderAllNotifications();
        });
        $("all-notifications-list")?.addEventListener("click", e => {
            const b = e.target.closest("[data-read]");
            if (!b) return;
            setLoading(b, true, "…");
            markNotificationRead(b.dataset.read);
        });
        $("modal-mark-all")?.addEventListener("click", markAllRead);

        return close;
    }


    // =====================================================
    // INTERVIEW DETAILS MODAL (dashboard + interviews page)
    // GET /api/interviewers/interviews/{id}
    // PUT /api/interviewers/interviews/{id}/start
    // PUT /api/interviewers/interviews/{id}/complete
    // =====================================================

    const ivModal = { current: null, onChange: null };

    function ivFeedbackFor(interviewId, feedbackList) {
        return (feedbackList || []).find(f => String(f.interviewId) === String(interviewId));
    }

    function renderInterviewDetails(i, feedback) {
        const status = upper(i.status);
        const [typeIcon, typeText] = typeInfo(i.interviewType);
        const d = parseDate(i.interviewDateTime);
        const online = typeText === "Online";

        $("iv-identity").innerHTML = `
            <span class="avatar avatar-lg ${avatarVariant(i.candidateEmail || i.candidateName)}">${esc(initialsFrom(i.candidateName, "C"))}</span>
            <div>
                <span class="kicker">Interview #${esc(i.interviewId ?? "—")}</span>
                <h2 id="iv-title">${esc(i.candidateName || "Candidate")}</h2>
                <div class="badge-row">${statusPill(status)}<span class="status-pill st-other"><i class="fa-solid ${typeIcon}"></i>${esc(typeText)}</span></div>
            </div>`;

        $("iv-body").innerHTML = `
            <div class="when-card">
                <span class="when-icon"><i class="fa-regular fa-calendar-check"></i></span>
                <div>
                    <strong>${esc(d ? d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Date not set")}</strong>
                    <span>${esc(formatTime(i.interviewDateTime))}${d ? ` · ${esc(relativeDay(i.interviewDateTime))}` : ""}</span>
                </div>
                ${online && i.meetingLink && status !== "COMPLETED" && status !== "CANCELLED"
                    ? `<a class="btn btn-primary btn-sm" href="${esc(safeUrl(i.meetingLink))}" target="_blank" rel="noopener"><i class="fa-solid fa-video"></i> Join</a>` : ""}
            </div>

            <div class="section-label mt">Candidate</div>
            <div class="info-grid">
                <div class="info"><span>Name</span><strong>${esc(i.candidateName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${i.candidateEmail ? `<a href="mailto:${esc(i.candidateEmail)}">${esc(i.candidateEmail)}</a>` : "—"}</strong></div>
                <div class="info"><span>Position</span><strong>${esc(i.jobTitle || "—")}</strong></div>
                <div class="info"><span>Application</span><strong>#${esc(i.applicationId ?? "—")}${i.candidateId != null ? ` · Candidate #${esc(i.candidateId)}` : ""}</strong></div>
            </div>

            <div class="section-label mt">Meeting</div>
            <div class="info-grid">
                <div class="info"><span>Type</span><strong>${esc(typeText)}</strong></div>
                <div class="info"><span>Interviewer</span><strong>${esc(i.interviewerName || displayName())}</strong></div>
                ${i.meetingLink ? `<div class="info info-full"><span>Meeting link</span><strong><a href="${esc(safeUrl(i.meetingLink))}" target="_blank" rel="noopener">${esc(i.meetingLink)}</a></strong></div>` : ""}
                ${i.location ? `<div class="info info-full"><span>Location</span><strong>${esc(i.location)}</strong></div>` : ""}
            </div>

            ${status === "SCHEDULED" ? `<div class="details-note"><i class="fa-solid fa-circle-info"></i>
                <span>When the candidate joins, press <strong>Start interview</strong>. Mark it complete when you finish.</span></div>` : ""}
            ${status === "IN_PROGRESS" ? `<div class="details-note is-warn"><i class="fa-solid fa-circle-play"></i>
                <span>This interview is in progress. Mark it complete when you're done to give feedback.</span></div>` : ""}
            ${status === "COMPLETED" ? (feedback
                ? `<div class="details-note is-ok"><i class="fa-solid fa-circle-check"></i>
                    <span>Feedback submitted — rated <strong>${esc(feedback.rating ?? "—")}/5</strong>.</span></div>`
                : `<div class="details-note is-warn"><i class="fa-solid fa-pen-to-square"></i>
                    <span>This interview is complete. Please give your feedback.</span></div>`) : ""}
            ${status === "CANCELLED" ? `<div class="details-note is-bad"><i class="fa-solid fa-ban"></i>
                <span>This interview was cancelled by the recruitment officer.</span></div>` : ""}`;

        let actions = `<button class="btn btn-light" type="button" data-iv-close>Close</button><span class="foot-spacer"></span>`;
        if (status === "SCHEDULED") {
            actions += `<button class="btn btn-primary" type="button" data-iv-act="start"><i class="fa-solid fa-play"></i> Start interview</button>`;
        } else if (status === "IN_PROGRESS") {
            actions += `<button class="btn btn-success" type="button" data-iv-act="complete"><i class="fa-solid fa-check"></i> Complete interview</button>`;
        } else if (status === "COMPLETED") {
            actions += feedback
                ? `<button class="btn btn-light" type="button" data-iv-feedback="view"><i class="fa-regular fa-eye"></i> View feedback</button>
                   <button class="btn btn-primary" type="button" data-iv-feedback="edit"><i class="fa-solid fa-pen"></i> Edit feedback</button>`
                : `<button class="btn btn-primary" type="button" data-iv-feedback="create"><i class="fa-solid fa-pen-to-square"></i> Give feedback</button>`;
        }
        $("iv-actions").innerHTML = actions;
    }

    function relativeDay(value) {
        const days = daysUntil(value);
        if (days == null) return "";
        if (days === 0) return "Today";
        if (days === 1) return "Tomorrow";
        if (days === -1) return "Yesterday";
        if (days > 1) return `In ${days} days`;
        return `${-days} days ago`;
    }

    async function openInterview(id) {
        const layer = $("iv-modal");
        if (!layer) return;
        const [list, feedback] = await Promise.all([
            loadInterviews().catch(() => []),
            loadFeedback().catch(() => [])
        ]);
        const local = list.find(i => String(i.interviewId) === String(id));
        ivModal.current = local || { interviewId: id };
        if (local) renderInterviewDetails(local, ivFeedbackFor(id, feedback));
        else {
            $("iv-identity").innerHTML = `<div><span class="kicker">Interview</span><h2 id="iv-title">Loading…</h2></div>`;
            $("iv-body").innerHTML = skeleton(3);
            $("iv-actions").innerHTML = "";
        }
        openLayer(layer);
        setParam("view", id);

        try {
            const data = await api(`/interviewers/interviews/${encodeURIComponent(id)}`);
            if (data && typeof data === "object") {
                ivModal.current = { ...(local || {}), ...data };
                if (layer.classList.contains("is-open")) renderInterviewDetails(ivModal.current, ivFeedbackFor(id, feedback));
            }
        } catch (error) {
            if (!local) {
                showError(error, "Interview could not be found.");
                closeLayer(layer);
            } else {
                console.warn("Interview details endpoint failed, showing list data", error);
            }
        }
    }

    async function changeInterviewStatus(interview, action, button) {
        const start = action === "start";
        const ok = await confirmDialog({
            title: start ? "Start this interview?" : "Mark interview as completed?",
            message: `${interview.candidateName || "Candidate"} · ${interview.jobTitle || "Interview"}. `
                + (start ? "The status will change to In progress." : "After this you can give your feedback."),
            confirmText: start ? "Start interview" : "Complete interview",
            tone: start ? "primary" : "success",
            icon: start ? "fa-play" : "fa-circle-check"
        });
        if (!ok) return null;

        setLoading(button, true, start ? "Starting…" : "Completing…");
        try {
            const res = await api(`/interviewers/interviews/${encodeURIComponent(interview.interviewId)}/${action}`, { method: "PUT" });
            const updated = { ...interview, ...(res && typeof res === "object" ? res : {}), status: start ? "IN_PROGRESS" : "COMPLETED" };
            // keep the cached list in sync
            const list = await loadInterviews().catch(() => null);
            if (list) {
                const idx = list.findIndex(x => String(x.interviewId) === String(interview.interviewId));
                if (idx > -1) list[idx] = updated;
            }
            toast(start ? "Interview started." : "Interview completed. You can now give feedback.");
            refreshPendingBadge();
            return updated;
        } catch (error) {
            showError(error, start ? "Unable to start interview." : "Unable to complete interview.");
            return null;
        } finally {
            if (document.body.contains(button)) setLoading(button, false);
        }
    }

    function wireInterviewModal(onChange) {
        ivModal.onChange = onChange;
        const layer = $("iv-modal");
        if (!layer) return;
        layer.addEventListener("layer:close", () => { setParam("view", null); ivModal.current = null; });
        $("iv-actions").addEventListener("click", async e => {
            if (e.target.closest("[data-iv-close]")) { closeLayer(layer); return; }
            const act = e.target.closest("[data-iv-act]");
            if (act && ivModal.current) {
                const updated = await changeInterviewStatus(ivModal.current, act.dataset.ivAct, act);
                if (updated) {
                    ivModal.current = updated;
                    const feedback = await loadFeedback().catch(() => []);
                    renderInterviewDetails(updated, ivFeedbackFor(updated.interviewId, feedback));
                    ivModal.onChange?.(updated);
                }
                return;
            }
            const fb = e.target.closest("[data-iv-feedback]");
            if (fb && ivModal.current) {
                const interview = ivModal.current;
                const feedback = ivFeedbackFor(interview.interviewId, await loadFeedback().catch(() => []));
                closeLayer(layer);
                if (fb.dataset.ivFeedback === "create") openFeedbackForm({ interview });
                else openFeedbackForm({ interview, feedbackId: feedback?.feedbackId, mode: fb.dataset.ivFeedback });
            }
        });
    }


    // =====================================================
    // FEEDBACK FORM (create / view / edit) + DELETE
    // POST   /api/recruitment-officer/interviews/feedback
    // GET    /api/recruitment-officer/interviews/feedback/{id}
    // PUT    /api/recruitment-officer/interviews/feedback/{id}
    // DELETE /api/recruitment-officer/interviews/feedback/{id}
    // Body: { interviewId, rating (1–5), technicalSkills, communicationSkills, comments, recommendation }
    // =====================================================

    const fb = { mode: "create", interview: null, feedback: null, onSaved: null };
    const RATING_TEXT = ["", "Poor", "Below average", "Average", "Good", "Excellent"];

    function setRatingUI(value) {
        const v = toNumber(value);
        document.querySelectorAll("#fb-stars input").forEach(r => { r.checked = Number(r.value) === v; });
        document.querySelectorAll("#fb-stars label").forEach(l => l.classList.toggle("is-on", Number(l.dataset.value) <= v));
        const t = $("fb-rating-text");
        if (t) t.textContent = v ? `${v}/5 · ${RATING_TEXT[v]}` : "Tap a star to rate";
    }

    function currentRating() {
        return toNumber(document.querySelector("#fb-stars input:checked")?.value);
    }

    function setRecommendationUI(value) {
        const v = normalizeRecommendation(value);
        document.querySelectorAll('#fb-form input[name="fb-recommendation"]').forEach(r => { r.checked = r.value === v; });
    }

    async function openFeedbackForm({ interview, feedbackId, mode = "create" } = {}) {
        const layer = $("feedback-modal");
        if (!layer) return;
        const form = $("fb-form");

        let feedback = null;
        if (feedbackId != null) {
            try {
                feedback = await api(`/recruitment-officer/interviews/feedback/${encodeURIComponent(feedbackId)}`);
            } catch (error) {
                showError(error, "Unable to load feedback.");
                return;
            }
        }
        if (!interview && feedback) {
            const list = await loadInterviews().catch(() => []);
            interview = list.find(i => String(i.interviewId) === String(feedback.interviewId))
                || { interviewId: feedback.interviewId, candidateName: feedback.candidateName, jobTitle: feedback.jobTitle, candidateEmail: feedback.candidateEmail };
        }
        if (!interview) { toast("Related interview could not be found.", "error"); return; }
        if (mode === "create" && upper(interview.status) && upper(interview.status) !== "COMPLETED") {
            toast("Feedback can only be given after the interview is completed.", "error");
            return;
        }

        fb.mode = mode; fb.interview = interview; fb.feedback = feedback;
        form.reset();
        clearFieldErrors(form);
        $("fb-error").hidden = true;

        $("fb-kicker").textContent = mode === "view" ? "Your feedback" : mode === "edit" ? "Edit feedback" : "New feedback";
        $("fb-title").textContent = interview.candidateName || feedback?.candidateName || "Candidate";
        $("fb-subtitle").textContent = `${interview.jobTitle || feedback?.jobTitle || "Interview"} · Interview #${interview.interviewId}`
            + (feedback?.recruitmentRequestId != null ? ` · Request #${feedback.recruitmentRequestId}` : "");
        $("fb-avatar").textContent = initialsFrom(interview.candidateName || feedback?.candidateName, "C");
        $("fb-avatar").className = `avatar avatar-lg ${avatarVariant(interview.candidateEmail || interview.candidateName)}`;

        $("fb-technical").value = feedback?.technicalSkills || "";
        $("fb-communication").value = feedback?.communicationSkills || "";
        $("fb-comments").value = feedback?.comments || "";
        setRatingUI(feedback?.rating);
        setRecommendationUI(feedback?.recommendation);

        const dates = $("fb-dates");
        if (feedback) {
            dates.hidden = false;
            dates.innerHTML = `<span><i class="fa-regular fa-clock"></i> Created ${esc(formatDateTime(feedback.createdDate))}</span>`
                + (feedback.updatedDate ? `<span><i class="fa-solid fa-pen"></i> Updated ${esc(formatDateTime(feedback.updatedDate))}</span>` : "")
                + (feedback.applicationStatus ? `<span>Application: ${esc(statusLabel(feedback.applicationStatus))}</span>` : "");
        } else {
            dates.hidden = true;
        }

        const readOnly = mode === "view";
        form.classList.toggle("is-readonly", readOnly);
        form.querySelectorAll("input, textarea").forEach(el => { el.disabled = readOnly; });
        const submit = $("fb-submit");
        submit.hidden = readOnly;
        submit.innerHTML = mode === "edit"
            ? `<i class="fa-solid fa-floppy-disk"></i> Update feedback`
            : `<i class="fa-solid fa-paper-plane"></i> Submit feedback`;
        $("fb-edit").hidden = !readOnly;
        $("fb-delete").hidden = !feedback;

        openLayer(layer);
    }

    async function submitFeedback(e) {
        e.preventDefault();
        const form = $("fb-form");
        const errorBox = $("fb-error");
        errorBox.hidden = true;
        clearFieldErrors(form);

        const rating = currentRating();
        if (!rating) {
            errorBox.textContent = "Please select a rating between 1 and 5.";
            errorBox.hidden = false;
            $("fb-stars").querySelector("input")?.focus();
            return;
        }
        if (rating < 1 || rating > 5) {
            errorBox.textContent = "Rating must be between 1 and 5.";
            errorBox.hidden = false;
            return;
        }

        // ---- Same rules as the backend (InterviewFeedbackDTO) ----
        if (window.HNV && !HNV.validate(form, {
            "fb-comments": [(v) => (v ? "" : "Please add your overall comments."), HNV.length(10, 4000, "Comments")],
            "fb-technical": HNV.length(0, 2000, "Technical skills"),
            "fb-communication": HNV.length(0, 2000, "Communication skills")
        })) return;

        const payload = {
            interviewId: Number(fb.interview.interviewId),
            rating,
            technicalSkills: $("fb-technical").value.trim() || "",
            communicationSkills: $("fb-communication").value.trim() || "",
            comments: $("fb-comments").value.trim() || "",
            recommendation: form.querySelector('input[name="fb-recommendation"]:checked')?.value || ""
        };

        const editing = fb.feedback?.feedbackId != null;
        const button = $("fb-submit");
        setLoading(button, true, "Saving…");
        try {
            await api(editing
                ? `/recruitment-officer/interviews/feedback/${encodeURIComponent(fb.feedback.feedbackId)}`
                : "/recruitment-officer/interviews/feedback",
                { method: editing ? "PUT" : "POST", body: payload });
            await loadFeedback(true);
            closeLayer("feedback-modal");
            toast(editing ? "Feedback updated successfully." : "Feedback submitted successfully.");
            refreshPendingBadge();
            fb.onSaved?.();
        } catch (error) {
            if (sessionExpired) return;
            window.HNV?.showServerErrors(form, error, {
                comments: "fb-comments", technicalSkills: "fb-technical", communicationSkills: "fb-communication"
            });
            errorBox.textContent = error.message || "Unable to save feedback.";
            errorBox.hidden = false;
        } finally {
            setLoading(button, false);
        }
    }

    async function deleteFeedback(feedback, button) {
        if (!feedback) return false;
        const ok = await confirmDialog({
            title: "Delete this feedback?",
            message: `Your feedback for ${feedback.candidateName || "this candidate"} will be removed permanently.`,
            confirmText: "Delete feedback",
            tone: "danger",
            icon: "fa-trash"
        });
        if (!ok) return false;
        setLoading(button, true, "Deleting…");
        try {
            await api(`/recruitment-officer/interviews/feedback/${encodeURIComponent(feedback.feedbackId)}`, { method: "DELETE" });
            await loadFeedback(true);
            toast("Feedback deleted successfully.");
            refreshPendingBadge();
            fb.onSaved?.();
            return true;
        } catch (error) {
            showError(error, "Unable to delete feedback.");
            return false;
        } finally {
            if (button && document.body.contains(button)) setLoading(button, false);
        }
    }

    function wireFeedbackForm() {
        const form = $("fb-form");
        if (!form) return;
        form.addEventListener("submit", submitFeedback);
        $("fb-stars").addEventListener("change", () => { setRatingUI(currentRating()); $("fb-error").hidden = true; });
        $("fb-stars").addEventListener("mouseover", e => {
            const l = e.target.closest("label[data-value]");
            if (!l || form.classList.contains("is-readonly")) return;
            document.querySelectorAll("#fb-stars label").forEach(x => x.classList.toggle("is-hover", Number(x.dataset.value) <= Number(l.dataset.value)));
        });
        $("fb-stars").addEventListener("mouseleave", () => document.querySelectorAll("#fb-stars label").forEach(x => x.classList.remove("is-hover")));
        $("fb-edit").addEventListener("click", () => {
            if (!fb.feedback) return;
            openFeedbackForm({ interview: fb.interview, feedbackId: fb.feedback.feedbackId, mode: "edit" });
        });
        $("fb-delete").addEventListener("click", async e => {
            const done = await deleteFeedback(fb.feedback, e.currentTarget);
            if (done) closeLayer("feedback-modal");
        });
    }


    // =====================================================
    // START
    // =====================================================

    function start() {
        if (!token || upper(role) !== "INTERVIEWER") {
            window.location.href = LOGIN_PAGE;
            return false;
        }

        fillIdentity();

        $("menu-toggle")?.addEventListener("click", openSidebar);
        $("sidebar-close")?.addEventListener("click", closeSidebar);
        $("sidebar-backdrop")?.addEventListener("click", closeSidebar);

        $("logout-btn")?.addEventListener("click", () => {
            clearSession();
            window.location.href = LOGIN_PAGE;
        });

        wireLayers();
        wireFeedbackForm();

        // Clear a field's error as soon as the user fixes it
        document.addEventListener("input", e => {
            const field = e.target.closest?.(".field.has-error");
            if (!field) return;
            field.classList.remove("has-error");
            field.querySelectorAll(".field-error").forEach(m => m.remove());
        });

        const closePopup = wireNotifications();

        document.addEventListener("keydown", e => {
            if (e.key !== "Escape") return;
            const popup = $("notification-popup");
            if (popup && !popup.hidden) { closePopup?.(); $("notification-btn")?.focus(); return; }
            const top = openLayers[openLayers.length - 1];
            if (top) closeLayer(top);
            else closeSidebar();
        });

        // Identity (name in header) + notifications + sidebar badge
        loadProfile().catch(error => { if (!sessionExpired) console.warn(error.message); });
        loadNotifications();
        refreshPendingBadge();
        setInterval(() => { if (!document.hidden && !sessionExpired) loadNotifications(); }, 60000);
        return true;
    }

    window.HireNova = {
        start, api, toList,
        loadInterviews, loadFeedback, loadProfile, getInterviewerId, refreshPendingBadge,
        esc, prettify, plural, toNumber, upper, initialsFrom, avatarVariant,
        parseDate, formatDay, formatDateTime, formatTime, timeAgo, daysUntil, todayISO, relativeDay,
        skillsList, chips, animateCount, skeleton, emptyState, setLoading, param, setParam,
        statusPill, statusLabel, normalizeRecommendation, typeInfo, safeUrl, stars,
        toast, showError, openLayer, closeLayer, confirmDialog,
        validateForm, clearFieldErrors, setNavBadge, displayName,
        interviews: { open: openInterview, wire: wireInterviewModal, changeStatus: changeInterviewStatus },
        feedback: {
            open: openFeedbackForm,
            remove: deleteFeedback,
            onSaved(fn) { fb.onSaved = fn; },
            findFor: ivFeedbackFor
        },
        get profile() { return cache.profile; },
        get loginEmail() { return loginEmail; },
        get sessionExpired() { return sessionExpired; }
    };
})();