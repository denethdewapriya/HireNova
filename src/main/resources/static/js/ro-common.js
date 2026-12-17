/* =====================================================
   HIRENOVA — RECRUITMENT OFFICER · SHARED SCRIPT
   Loaded by every ro-*.html page before the page script.

   Provides: API helper, auth guard, toasts, modals,
   confirm dialog, form validation, sidebar, status pills,
   shared data loaders and the notification popover.

   Endpoints are exactly the ones the old RO pages used.
   ===================================================== */

(function () {
    "use strict";

    const API_BASE = window.location.origin + "/api";
    const LOGIN_PAGE = "staff-login.html";

    const token = localStorage.getItem("hirenova_token");
    const role = localStorage.getItem("hirenova_role");
    const loginEmail = localStorage.getItem("hirenova_email") || "";

    /*
     * The officer's own id comes from the server: GET /api/recruitment-officers/me
     * (the server knows who is logged in from the token). It is asked once and kept.
     */
    const RECIPIENT_TYPE = "RECRUITMENT_OFFICER";
    let officerIdRequest = null;

    function officerId() {
        if (!officerIdRequest) {
            officerIdRequest = api("/recruitment-officers/me")
                .then(me => {
                    if (me?.officerId == null) throw new Error("Could not find your officer account.");
                    return me.officerId;
                })
                .catch(error => { officerIdRequest = null; throw error; });   // try again next time
        }
        return officerIdRequest;
    }

    const recipientQuery = async () =>
        `?recipientType=${RECIPIENT_TYPE}&recipientId=${encodeURIComponent(await officerId())}`;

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
        let data = text;
        if (text && text.trim()) {
            try { data = JSON.parse(text); } catch { data = text; }
        } else {
            data = null;
        }

        if (!response.ok) {
            let message = typeof data === "string" ? data : (data?.message || data?.error || "");
            if (response.status === 403 && !message) message = "Access denied. Check Recruitment Officer authorization.";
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
    // SHARED DATA LOADERS
    // =====================================================

    // GET /api/recruitment-officers/recruitment-requests
    async function loadRequests() {
        return toList(await api("/recruitment-officers/recruitment-requests"));
    }

    // GET /api/recruitment-officers/recruitment-requests/{id}/applications (one call per request)
    // Each application gets companyName + requestStatus from its request.
    async function loadApplicationsFor(requests) {
        const lists = await Promise.all(requests.map(async request => {
            try {
                const data = await api(`/recruitment-officers/recruitment-requests/${encodeURIComponent(request.requestId)}/applications`);
                return toList(data).map(app => ({
                    ...app,
                    requestId: app.requestId ?? request.requestId,
                    companyName: app.companyName || request.companyName || "",
                    requestStatus: request.status || ""
                }));
            } catch (error) {
                if (error.message === "Session expired") throw error;
                console.warn("Could not load applications for request", request.requestId, error);
                return [];
            }
        }));
        const unique = new Map();
        lists.flat().forEach(app => unique.set(String(app.applicationId), app));
        return [...unique.values()];
    }

    // GET /api/recruitment-officer/interviews
    async function loadInterviews() {
        return toList(await api("/recruitment-officer/interviews"));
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
        // recruitment requests
        PENDING:             ["st-pending",   "fa-hourglass-half",     "Pending"],
        APPROVED:            ["st-approved",  "fa-circle-check",       "Approved"],
        REJECTED:            ["st-rejected",  "fa-circle-xmark",       "Rejected"],
        CANCELLED:           ["st-cancelled", "fa-ban",                "Cancelled"],
        COMPLETED:           ["st-done",      "fa-flag-checkered",     "Completed"],
        // applications
        SHORTLISTED:         ["st-active",    "fa-list-check",         "Shortlisted"],
        INTERVIEW_SCHEDULED: ["st-teal",      "fa-calendar-check",     "Interview scheduled"],
        RECOMMENDED:         ["st-done",      "fa-star",               "Recommended"],
        SELECTED:            ["st-approved",  "fa-user-check",         "Selected"],
        HIRED:               ["st-approved",  "fa-handshake",          "Hired"],
        WITHDRAWN:           ["st-cancelled", "fa-arrow-rotate-left",  "Withdrawn"],
        // interviews
        SCHEDULED:           ["st-teal",      "fa-calendar-check",     "Scheduled"],
        IN_PROGRESS:         ["st-active",    "fa-circle-play",        "In progress"]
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
        primary: { btn: "btn-primary", icon: "fa-star",                 iconCls: "tone-teal" }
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

    function officerName() {
        const local = loginEmail.split("@")[0] || "";
        if (!local) return "Recruitment Officer";
        return local.split(/[._-]+/).filter(Boolean)
            .map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
    }

    function fillOfficer() {
        const name = officerName();
        ["top-officer-name", "sidebar-officer-name"].forEach(id => { const el = $(id); if (el) el.textContent = name; });
        ["top-avatar", "sidebar-avatar"].forEach(id => { const el = $(id); if (el) el.textContent = initialsFrom(name, "RO"); });
        const email = $("sidebar-email");
        if (email) email.textContent = loginEmail;
    }

    function setNavBadge(id, count) {
        const badge = $(id);
        if (!badge) return;
        badge.textContent = count > 99 ? "99+" : String(count);
        badge.hidden = !(count > 0);
    }


    // =====================================================
    // NOTIFICATIONS
    // GET /api/notifications/my?recipientType=RECRUITMENT_OFFICER&recipientId={id}
    // PUT /api/notifications/{id}/read
    // PUT /api/notifications/read-all?recipientType=RECRUITMENT_OFFICER&recipientId={id}
    // =====================================================

    const notif = {
        list: [],
        error: "",
        loaded: false,
        listeners: []
    };

    const nId = (n) => n?.notificationId ?? n?.id;
    const nUnread = (n) => n?.isRead === false || n?.read === false;
    const nType = (n) => upper(n?.notificationType || n?.type || "INFO");
    const nDate = (n) => n?.createdAt || n?.createdDate || n?.sentAt;
    const nTitle = (n) => n?.title || prettify(nType(n)) || "Notification";
    const nMessage = (n) => n?.message || n?.notificationMessage || "HireNova notification";

    function nIcon(type) {
        if (/(REJECT|CANCEL)/.test(type)) return ["tone-red", "fa-xmark"];
        if (/(APPROVED|SELECTED|HIRED|RECOMMEND)/.test(type)) return ["tone-green", "fa-check"];
        if (type.includes("FEEDBACK")) return ["tone-amber", "fa-star"];
        if (type.includes("INTERVIEW")) return ["tone-blue", "fa-calendar-check"];
        if (/(CANDIDATE|APPLICATION)/.test(type)) return ["tone-violet", "fa-user"];
        if (/(REQUEST|RECRUITMENT)/.test(type)) return ["tone-teal", "fa-briefcase"];
        return ["tone-teal", "fa-bell"];
    }

    function sortedNotifications() {
        return [...notif.list].sort((a, b) =>
            (parseDate(nDate(b))?.getTime() || 0) - (parseDate(nDate(a))?.getTime() || 0));
    }

    async function loadNotifications() {
        try {
            notif.list = toList(await api(`/notifications/my${await recipientQuery()}`));
            notif.error = "";
        } catch (error) {
            if (sessionExpired) return;
            console.error("Notification error:", error);
            if (!notif.list.length) notif.error = error.message || "Couldn't load notifications.";
        }
        notif.loaded = true;
        renderNotifications();
    }

    function renderNotifications() {
        const list = sortedNotifications();
        const unread = list.filter(nUnread).length;

        const badge = $("notification-badge");
        if (badge) {
            badge.textContent = unread > 99 ? "99+" : String(unread);
            badge.hidden = unread === 0;
        }
        setNavBadge("nav-notification-badge", unread);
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
                container.innerHTML = list.slice(0, 8).map(n => {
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
                }).join("");
            }
        }

        notif.listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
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
            await api(`/notifications/read-all${await recipientQuery()}`, { method: "PUT" });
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
        return close;
    }


    // =====================================================
    // RECRUITMENT REQUEST DETAILS (dashboard + requests page)
    // GET /api/recruitment-officers/recruitment-requests/{id}
    // PUT /api/recruitment-officers/recruitment-requests/{id}/status?status=APPROVED|REJECTED
    // =====================================================

    const requestDetails = {
        current: null,
        onChange: null
    };

    function deadlineText(value) {
        const days = daysUntil(value);
        if (days == null) return "—";
        const base = formatDay(value);
        if (days < 0) return `${base} · closed`;
        if (days === 0) return `${base} · today`;
        return `${base} · ${plural(days, "day")} left`;
    }

    function deadlineClass(value) {
        const days = daysUntil(value);
        if (days == null) return "";
        if (days < 0) return "is-past";
        if (days <= 7) return "is-soon";
        return "";
    }

    function renderRequestDetails(r) {
        const status = upper(r.status);
        const pending = status === "PENDING";

        $("details-kicker").textContent = `Request #${r.requestId ?? "—"}${r.companyName ? ` · ${r.companyName}` : ""}`;
        $("details-title").textContent = r.jobTitle || "Recruitment request";
        $("details-badges").innerHTML = statusPill(status)
            + (r.employmentType ? `<span class="status-pill st-other"><i class="fa-solid fa-clock"></i>${esc(prettify(r.employmentType))}</span>` : "");

        const skills = skillsList(r.requiredSkills);
        $("details-body").innerHTML = `
            <div class="section-label">Overview</div>
            <div class="info-grid">
                <div class="info"><span>Company</span><strong>${esc(r.companyName || "—")}</strong></div>
                <div class="info"><span>Vacancies</span><strong>${esc(r.numberOfVacancies ?? "—")}</strong></div>
                <div class="info"><span>Employment type</span><strong>${esc(prettify(r.employmentType) || "—")}</strong></div>
                <div class="info"><span>Location</span><strong>${esc(r.location || "—")}</strong></div>
                <div class="info"><span>Experience required</span><strong>${esc(r.experienceRequired || "—")}</strong></div>
                <div class="info"><span>Salary range</span><strong>${esc(r.salaryRange || "—")}</strong></div>
                <div class="info info-full"><span>Application deadline</span>
                    <strong class="${deadlineClass(r.applicationDeadline)}">${esc(deadlineText(r.applicationDeadline))}</strong></div>
            </div>

            <div class="section-label mt">Required skills</div>
            ${skills.length ? `<div class="chips chips-lg">${skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div>`
                            : `<div class="text-block is-empty">No skills listed.</div>`}

            <div class="section-label mt">Job description</div>
            <div class="text-block ${r.jobDescription ? "" : "is-empty"}">${esc(r.jobDescription || "No description provided.")}</div>

            ${pending ? `<div class="details-note is-warn"><i class="fa-solid fa-hourglass-half"></i>
                <span>This request is waiting for your review. Approving it opens the role to candidates.</span></div>` : ""}`;

        const applicationsLink = status === "PENDING" ? "" :
            `<a class="btn btn-light" href="ro-applications.html?request=${encodeURIComponent(r.requestId)}">
                <i class="fa-solid fa-file-lines"></i> View applications</a>`;

        $("details-actions").innerHTML = `
            ${applicationsLink}
            <span class="foot-spacer"></span>
            ${pending ? `
                <button class="btn btn-danger-soft" type="button" data-status="REJECTED"><i class="fa-solid fa-xmark"></i> Reject</button>
                <button class="btn btn-success" type="button" data-status="APPROVED"><i class="fa-solid fa-check"></i> Approve</button>`
              : `<button class="btn btn-light" type="button" data-close-details>Close</button>`}`;
    }

    async function openRequestDetails(id, fallback) {
        const layer = $("details-modal");
        if (!layer) return;
        if (fallback) renderRequestDetails(fallback);
        else {
            $("details-title").textContent = "Loading…";
            $("details-badges").innerHTML = "";
            $("details-body").innerHTML = skeleton(3);
            $("details-actions").innerHTML = "";
        }
        openLayer(layer);
        setParam("view", id);

        try {
            const data = await api(`/recruitment-officers/recruitment-requests/${encodeURIComponent(id)}`);
            if (data && typeof data === "object") {
                requestDetails.current = { ...(fallback || {}), ...data };
                if (layer.classList.contains("is-open")) renderRequestDetails(requestDetails.current);
            }
        } catch (error) {
            if (fallback) {
                requestDetails.current = fallback;
                console.warn("Details endpoint failed, showing list data", error);
            } else {
                showError(error, "Failed to load request details.");
                closeLayer(layer);
            }
        }
    }

    async function updateRequestStatus(request, status, button) {
        const approve = status === "APPROVED";
        const ok = await confirmDialog({
            title: approve ? "Approve this request?" : "Reject this request?",
            message: `${request.jobTitle || "This request"}${request.companyName ? ` · ${request.companyName}` : ""}. `
                + (approve ? "The role will open for candidate applications." : "The employer will be notified that it was rejected."),
            confirmText: approve ? "Approve request" : "Reject request",
            tone: approve ? "success" : "danger",
            icon: approve ? "fa-circle-check" : "fa-circle-xmark"
        });
        if (!ok) return null;

        setLoading(button, true, approve ? "Approving…" : "Rejecting…");
        try {
            const updated = await api(
                `/recruitment-officers/recruitment-requests/${encodeURIComponent(request.requestId)}/status?status=${status}`,
                { method: "PUT" });
            const merged = { ...request, ...(updated && typeof updated === "object" ? updated : {}), status };
            toast(approve ? "Recruitment request approved." : "Recruitment request rejected.");
            return merged;
        } catch (error) {
            showError(error, "Failed to update request status.");
            return null;
        } finally {
            setLoading(button, false);
        }
    }

    function wireRequestDetails(onChange) {
        requestDetails.onChange = onChange;
        const layer = $("details-modal");
        if (!layer) return;
        layer.addEventListener("layer:close", () => { setParam("view", null); requestDetails.current = null; });
        $("details-actions").addEventListener("click", async e => {
            if (e.target.closest("[data-close-details]")) { closeLayer(layer); return; }
            const btn = e.target.closest("[data-status]");
            if (!btn || !requestDetails.current) return;
            const updated = await updateRequestStatus(requestDetails.current, btn.dataset.status, btn);
            if (updated) {
                requestDetails.current = updated;
                renderRequestDetails(updated);
                requestDetails.onChange?.(updated);
            }
        });
    }


    // =====================================================
    // START
    // =====================================================

    function start() {
        if (!token) {
            window.location.href = LOGIN_PAGE;
            return false;
        }
        // Only Recruitment Officers belong here (role is set by staff-login.js)
        if (upper(role) !== "RECRUITMENT_OFFICER") {
            window.location.href = LOGIN_PAGE;
            return false;
        }

        fillOfficer();

        $("menu-toggle")?.addEventListener("click", openSidebar);
        $("sidebar-close")?.addEventListener("click", closeSidebar);
        $("sidebar-backdrop")?.addEventListener("click", closeSidebar);

        $("logout-btn")?.addEventListener("click", () => {
            clearSession();
            window.location.href = LOGIN_PAGE;
        });

        wireLayers();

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

        loadNotifications();
        setInterval(() => { if (!document.hidden && !sessionExpired) loadNotifications(); }, 60000);
        return true;
    }

    window.HireNova = {
        start, api, toList,
        loadRequests, loadApplicationsFor, loadInterviews,
        esc, prettify, plural, toNumber, upper, initialsFrom, avatarVariant,
        parseDate, formatDay, formatDateTime, formatTime, timeAgo, daysUntil, todayISO,
        skillsList, chips, animateCount, skeleton, emptyState, setLoading, param, setParam,
        statusPill, statusLabel, deadlineText, deadlineClass,
        requests: { open: openRequestDetails, wire: wireRequestDetails, updateStatus: updateRequestStatus },
        toast, showError, openLayer, closeLayer, confirmDialog,
        validateForm, clearFieldErrors, setNavBadge, officerName,
        notifications: {
            get list() { return sortedNotifications(); },
            get error() { return notif.error; },
            get loaded() { return notif.loaded; },
            onChange(fn) { notif.listeners.push(fn); },
            reload: loadNotifications,
            markRead: markNotificationRead,
            markAllRead,
            id: nId, isUnread: nUnread, type: nType, date: nDate, title: nTitle, message: nMessage, icon: nIcon
        },
        get loginEmail() { return loginEmail; },
        get sessionExpired() { return sessionExpired; }
    };
})();