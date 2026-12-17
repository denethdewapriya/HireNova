/* =====================================================
   HIRENOVA — ADMIN · SHARED SCRIPT (Main Admin + Sub Admin)
   Loaded by every admin-*.html page before the page script.

   Roles
   ─────
   MAIN_ADMIN  whole system: industries, sub admins, all candidates /
               employers (view + activate / deactivate), all recruitment
               officers & interviewers (view only), requests, interviews,
               feedback.
   SUB_ADMIN   one industry: creates / edits / deactivates recruitment
               officers & interviewers of that industry, views that
               industry's candidates, employers, requests, interviews,
               feedback.

   The backend decides what each admin may see (it filters by industry);
   this file only hides what the logged-in role can't use.
   ===================================================== */

(function () {
    "use strict";

    const API_BASE = window.location.origin + "/api";
    const LOGIN_PAGE = "staff-login.html";
    const HOME = { MAIN_ADMIN: "admin-dashboard.html", SUB_ADMIN: "admin-sub-admins.html" };

    const token = localStorage.getItem("hirenova_token");
    const role = String(localStorage.getItem("hirenova_role") || "").toUpperCase();
    const loginEmail = localStorage.getItem("hirenova_email") || "";
    const isMain = role === "MAIN_ADMIN";
    const isSub = role === "SUB_ADMIN";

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
            if (response.status === 403 && !message) message = "You don't have permission to do this.";
            if ((response.status === 404 || response.status === 405) && !message) {
                message = "This action isn't available on the server yet (backend update needed).";
            }
            if (!message || String(message).trim().startsWith("<")) message = `Request failed (${response.status})`;
            const error = new Error(String(message).slice(0, 240));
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


    // =====================================================
    // SHARED DATA (cached per page load)
    // =====================================================

    const cache = {};
    function cached(key, loader, force = false) {
        if (force || !cache[key]) {
            cache[key] = loader().catch(error => { delete cache[key]; throw error; });
        }
        return cache[key];
    }

    const data = {
        profile:     (f) => cached("profile", () => api("/admin/profile"), f),
        candidates:  (f) => cached("candidates", async () => toList(await api("/admin/candidates")), f),
        employers:   (f) => cached("employers", async () => toList(await api("/admin/employers")), f),
        officers:    (f) => cached("officers", async () => toList(await api("/admin/recruitment-officers")), f),
        interviewers:(f) => cached("interviewers", async () => toList(await api("/admin/interviewers")), f),
        requests:    (f) => cached("requests", async () => toList(await api("/admin/recruitment-requests")), f),
        interviews:  (f) => cached("interviews", async () => toList(await api("/admin/interviews")), f),
        feedback:    (f) => cached("feedback", async () => toList(await api("/admin/feedback")), f),
        industries:  (f) => cached("industries", async () => toList(await api("/industries")), f),
        subAdmins:   (f) => cached("subAdmins", async () => toList(await api("/admin/sub-admins")), f)
    };


    // =====================================================
    // FIELD NORMALISERS (entity vs DTO field names)
    // =====================================================

    const staffId = (x) => x?.id ?? x?.officerId ?? x?.recruitmentOfficerId ?? x?.interviewerId ?? x?.adminId;
    const industryIdOf = (x) => x?.industryId ?? x?.industry?.industryId ?? null;
    const industryNameOf = (x) => x?.industryName ?? x?.industry?.industryName ?? "";
    const fullName = (x, fallback = "—") => {
        if (!x) return fallback;
        if (x.name) return x.name;
        return `${x.firstName || ""} ${x.lastName || ""}`.trim() || fallback;
    };
    const isActive = (x) => x?.active !== false;
    const hasActiveFlag = (x) => typeof x?.active === "boolean";

    const req = {
        id: (r) => r?.requestId ?? r?.id,
        title: (r) => r?.jobTitle || r?.position || "Untitled role",
        company: (r) => r?.companyName || r?.employer?.companyName || r?.employerName || r?.employer?.email || "",
        status: (r) => upper(r?.status || r?.requestStatus || ""),
        industry: (r) => industryNameOf(r),
        industryId: (r) => industryIdOf(r)
    };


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

    const plural = (n, word) => `${n} ${n === 1 ? word : (/[^aeiou]y$/.test(word) ? word.slice(0, -1) + "ie" : word) + "s"}`;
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
        PENDING:             ["st-pending",   "fa-hourglass-half",  "Pending"],
        APPROVED:            ["st-approved",  "fa-circle-check",    "Approved"],
        REJECTED:            ["st-rejected",  "fa-circle-xmark",    "Rejected"],
        CANCELLED:           ["st-cancelled", "fa-ban",             "Cancelled"],
        COMPLETED:           ["st-done",      "fa-flag-checkered",  "Completed"],
        SCHEDULED:           ["st-active",    "fa-calendar-check",  "Scheduled"],
        IN_PROGRESS:         ["st-pending",   "fa-circle-play",     "In progress"],
        RECOMMEND:           ["st-approved",  "fa-thumbs-up",       "Recommend"],
        NOT_RECOMMEND:       ["st-rejected",  "fa-thumbs-down",     "Not recommend"],
        ACTIVE:              ["st-approved",  "fa-circle-check",    "Active"],
        INACTIVE:            ["st-cancelled", "fa-circle-pause",    "Inactive"]
    };

    function statusPill(status, labelOverride) {
        const key = upper(status);
        const [cls, icon, label] = STATUS[key] || ["st-other", "fa-circle", prettify(key) || "Unknown"];
        return `<span class="status-pill ${cls}"><i class="fa-solid ${icon}"></i>${esc(labelOverride || label)}</span>`;
    }

    function activePill(x) {
        if (!hasActiveFlag(x)) return `<span class="status-pill st-other"><i class="fa-solid fa-circle-question"></i>Unknown</span>`;
        return statusPill(x.active ? "ACTIVE" : "INACTIVE");
    }

    function stars(rating, max = 5) {
        const v = Math.round(toNumber(rating));
        return `<span class="stars" aria-label="${v} out of ${max}">${Array.from({ length: max }, (_, i) =>
            `<i class="fa-${i < v ? "solid" : "regular"} fa-star"></i>`).join("")}</span>`;
    }

    function industryChip(name) {
        return name ? `<span class="chip-industry"><i class="fa-solid fa-layer-group"></i>${esc(name)}</span>` : `<span class="cell-sub">No industry</span>`;
    }

    function safeUrl(url) {
        const u = String(url || "").trim();
        if (!u) return "";
        return /^https?:\/\//i.test(u) ? u : `https://${u}`;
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
    // SIDEBAR / HEADER / ROLE
    // =====================================================

    function openSidebar() { document.body.classList.add("sidebar-open"); }
    function closeSidebar() { document.body.classList.remove("sidebar-open"); }

    function displayName(profile) {
        const full = profile ? `${profile.firstName || ""} ${profile.lastName || ""}`.trim() : "";
        if (full) return full;
        const local = loginEmail.split("@")[0] || "";
        if (!local) return isMain ? "Main Admin" : "Sub Admin";
        return local.split(/[._-]+/).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
    }

    function applyRole() {
        document.body.classList.add(isMain ? "role-main" : "role-sub");
        // Hide menu items / buttons that belong to the other admin type
        document.querySelectorAll("[data-roles]").forEach(el => {
            const roles = el.dataset.roles.split(",").map(s => s.trim());
            if (!roles.includes(role)) el.remove();
        });
        document.querySelectorAll("[data-home-link]").forEach(a => { a.href = HOME[role]; });
        const roleLabel = isMain ? "Main Admin" : "Sub Admin";
        document.querySelectorAll("[data-role-label]").forEach(el => { el.textContent = roleLabel; });
    }

    function fillIdentity(profile) {
        const name = displayName(profile);
        ["top-user-name", "sidebar-user-name"].forEach(id => { const el = $(id); if (el) el.textContent = name; });
        ["top-avatar", "sidebar-avatar"].forEach(id => { const el = $(id); if (el) el.textContent = initialsFrom(name, "AD"); });
        const email = $("sidebar-email");
        if (email) email.textContent = profile?.email || loginEmail;

        const scope = $("sidebar-scope");
        if (scope) {
            if (isSub) {
                const ind = profile?.industry;
                scope.hidden = false;
                scope.innerHTML = `<small>Your industry</small>
                    <strong>${esc(ind?.industryName || "Not assigned")}</strong>
                    <span>${ind ? (ind.active === false ? "Industry is inactive" : "You manage this industry") : "Ask the Main Admin to assign one"}</span>`;
            } else {
                scope.hidden = false;
                scope.innerHTML = `<small>Access</small><strong>Whole system</strong><span>All industries</span>`;
            }
        }
        document.querySelectorAll("[data-industry-name]").forEach(el => {
            el.textContent = profile?.industry?.industryName || (isMain ? "All industries" : "your industry");
        });
        document.dispatchEvent(new CustomEvent("hirenova:profile", { detail: profile }));
    }

    async function loadIdentity() {
        try {
            const profile = await data.profile();
            fillIdentity(profile);
            return profile;
        } catch (error) {
            if (!sessionExpired) console.warn("Admin profile unavailable", error);
            fillIdentity(null);
            return null;
        }
    }


    // =====================================================
    // NOTIFICATIONS
    // GET /api/admin/notifications
    // PUT /api/notifications/{id}/read
    // PUT /api/notifications/read-all?recipientType=ADMIN&recipientId={adminId}
    // =====================================================

    const notif = { list: [], error: "", loaded: false, filter: "all" };

    const nId = (n) => n?.notificationId ?? n?.id;
    const nUnread = (n) => (n?.isRead ?? n?.read) === false;
    const nType = (n) => upper(n?.notificationType || n?.type || "INFO");
    const nDate = (n) => n?.createdAt || n?.createdDate || n?.sentAt;
    const nTitle = (n) => n?.title || n?.subject || prettify(nType(n)) || "Notification";
    const nMessage = (n) => n?.message || n?.messageText || n?.notificationMessage || "HireNova notification";

    function nIcon(type) {
        if (/(REJECT|CANCEL|DEACTIVAT)/.test(type)) return ["tone-red", "fa-xmark"];
        if (/(APPROVED|ACTIVAT|CREATED)/.test(type)) return ["tone-green", "fa-check"];
        if (type.includes("INTERVIEW")) return ["tone-blue", "fa-calendar-check"];
        if (/(REQUEST|RECRUITMENT)/.test(type)) return ["tone-accent", "fa-briefcase"];
        if (/(CANDIDATE|EMPLOYER|APPLICATION)/.test(type)) return ["tone-violet", "fa-user"];
        return ["tone-accent", "fa-bell"];
    }

    const sortedNotifications = () => [...notif.list].sort((a, b) =>
        (parseDate(nDate(b))?.getTime() || 0) - (parseDate(nDate(a))?.getTime() || 0));

    async function loadNotifications() {
        try {
            notif.list = toList(await api("/admin/notifications"));
            notif.error = "";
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
        const unread = nUnread(n);
        return `
            <div class="feed-item ${unread ? "is-unread" : ""}"
                 ${unread ? `data-id="${esc(nId(n) ?? "")}" role="button" tabindex="0" title="Mark as read"` : ""}>
                <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                <div class="feed-text">
                    <strong>${esc(nTitle(n))}</strong>
                    <span>${esc(nMessage(n))}</span>
                    <small title="${esc(formatDateTime(nDate(n)))}">${esc(timeAgo(nDate(n)))}</small>
                </div>
                ${unread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}
            </div>`;
    }

    function renderNotifications() {
        const list = sortedNotifications();
        const unread = list.filter(nUnread).length;
        const badge = $("notification-badge");
        if (badge) { badge.textContent = unread > 99 ? "99+" : String(unread); badge.hidden = unread === 0; }
        const summary = $("notification-summary");
        if (summary) summary.textContent = notif.error ? "Couldn't load notifications" : unread ? plural(unread, "new notification") : "You're all caught up";

        const box = $("popup-notification-list");
        if (box) {
            if (notif.error && !list.length) box.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", notif.error);
            else if (!list.length) box.innerHTML = emptyState("fa-regular fa-bell-slash", "No notifications", "You're all caught up.");
            else box.innerHTML = list.slice(0, 8).map(feedRow).join("");
        }
        renderAllNotifications();
    }

    function renderAllNotifications() {
        const box = $("all-notifications-list");
        if (!box) return;
        const list = sortedNotifications();
        const unread = list.filter(nUnread).length;
        document.querySelectorAll("#notif-segmented [data-filter]").forEach(b => {
            const k = b.dataset.filter;
            b.classList.toggle("is-active", k === notif.filter);
            b.querySelector(".seg-count").textContent = k === "unread" ? unread : k === "read" ? list.length - unread : list.length;
        });
        let shown = list;
        if (notif.filter === "unread") shown = list.filter(nUnread);
        if (notif.filter === "read") shown = list.filter(n => !nUnread(n));
        if (!notif.loaded) { box.innerHTML = skeleton(4); return; }
        if (notif.error && !list.length) { box.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", notif.error); return; }
        if (!shown.length) { box.innerHTML = emptyState("fa-regular fa-bell-slash", "Nothing here", "No notifications in this view."); return; }
        box.innerHTML = shown.map(n => {
            const [tone, icon] = nIcon(nType(n));
            const u = nUnread(n);
            return `
                <div class="notif-row ${u ? "is-unread" : ""}">
                    <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="feed-text">
                        <strong>${esc(nTitle(n))} ${u ? `<span class="unread-dot"></span>` : ""}</strong>
                        <span>${esc(nMessage(n))}</span>
                        <small>${esc(timeAgo(nDate(n)))}</small>
                    </div>
                    <div class="notif-actions">
                        ${u ? `<button class="mini-btn read" type="button" data-read="${esc(nId(n) ?? "")}"><i class="fa-solid fa-check"></i> Mark read</button>`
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
        if (!notif.list.some(nUnread)) { toast("You're already all caught up.", "info"); return; }
        setLoading(button, true, "Marking…");
        try {
            const profile = await data.profile();
            if (profile?.adminId == null) throw new Error("Admin ID could not be determined.");
            await api(`/notifications/read-all?recipientType=ADMIN&recipientId=${encodeURIComponent(profile.adminId)}`, { method: "PUT" });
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
        const close = () => { if (!popup.hidden) { popup.hidden = true; button.setAttribute("aria-expanded", "false"); } };

        button.addEventListener("click", e => {
            e.stopPropagation();
            if (popup.hidden) { popup.hidden = false; button.setAttribute("aria-expanded", "true"); loadNotifications(); }
            else close();
        });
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
            if (item) { e.preventDefault(); markNotificationRead(item.dataset.id); }
        });
        $("mark-all-notifications")?.addEventListener("click", markAllRead);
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
    // SMALL SHARED UI HELPERS
    // =====================================================

    // Status filter tabs: [{key,label,count}] → buttons
    function renderTabs(container, tabs, active) {
        container.innerHTML = tabs.map(t => {
            const on = t.key === active;
            return `<button type="button" role="tab" aria-selected="${on}" class="${on ? "is-active" : ""}" data-tab="${esc(t.key)}">
                ${esc(t.label)} <span class="count">${t.count}</span></button>`;
        }).join("");
    }

    function wirePasswordToggles(root = document) {
        root.querySelectorAll(".pw-toggle").forEach(btn => {
            if (btn.dataset.wired) return;
            btn.dataset.wired = "1";
            btn.addEventListener("click", () => {
                const input = btn.parentElement.querySelector("input");
                const show = input.type === "password";
                input.type = show ? "text" : "password";
                btn.innerHTML = `<i class="fa-regular ${show ? "fa-eye-slash" : "fa-eye"}"></i>`;
                btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            });
        });
    }

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const PHONE_RE = /^\+?[0-9 ()-]{9,15}$/;


    // =====================================================
    // START
    // =====================================================

    /**
     * start({ allow: ["MAIN_ADMIN", "SUB_ADMIN"] })
     * Redirects to the right home page if this page isn't for the role.
     */
    function start({ allow = ["MAIN_ADMIN", "SUB_ADMIN"] } = {}) {
        if (!token || (!isMain && !isSub)) {
            window.location.href = LOGIN_PAGE;
            return false;
        }
        if (!allow.includes(role)) {
            window.location.href = HOME[role];
            return false;
        }

        applyRole();
        fillIdentity(null);

        $("menu-toggle")?.addEventListener("click", openSidebar);
        $("sidebar-close")?.addEventListener("click", closeSidebar);
        $("sidebar-backdrop")?.addEventListener("click", closeSidebar);
        $("logout-btn")?.addEventListener("click", () => { clearSession(); window.location.href = LOGIN_PAGE; });

        wireLayers();
        wirePasswordToggles();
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

        loadIdentity();
        loadNotifications();
        setInterval(() => { if (!document.hidden && !sessionExpired) loadNotifications(); }, 60000);
        return true;
    }

    window.HireNova = {
        start, api, toList, data,
        role, isMain, isSub, home: HOME,
        staffId, industryIdOf, industryNameOf, fullName, isActive, hasActiveFlag, req,
        esc, prettify, plural, toNumber, upper, initialsFrom, avatarVariant,
        parseDate, formatDay, formatDateTime, formatTime, timeAgo, daysUntil, todayISO,
        skillsList, chips, animateCount, skeleton, emptyState, setLoading, param, setParam,
        statusPill, activePill, stars, industryChip, safeUrl,
        toast, showError, openLayer, closeLayer, confirmDialog,
        validateForm, clearFieldErrors, renderTabs, wirePasswordToggles, EMAIL_RE, PHONE_RE,
        displayName, loadIdentity,
        get loginEmail() { return loginEmail; },
        get sessionExpired() { return sessionExpired; }
    };
})();