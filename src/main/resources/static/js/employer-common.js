/* =====================================================
   HIRENOVA — SHARED EMPLOYER SCRIPT
   Used by recruitment-requests.html and recommended-candidates.html
   (API helper, toasts, modals, confirm dialog, sidebar,
    header company name and the notification popover).
   ===================================================== */

(function () {
    "use strict";

    const API_BASE = window.location.origin + "/api";

    const token = localStorage.getItem("hirenova_token");
    const role = localStorage.getItem("hirenova_role");
    const loginEmail = localStorage.getItem("hirenova_email") || "";

    const $ = (id) => document.getElementById(id);

    const shared = {
        employerId: null,
        dashboard: null,
        notifications: [],
        notificationsError: ""
    };

    let sessionExpired = false;


    // =====================================================
    // SESSION / API
    // =====================================================

    function clearSession(includeSelection = false) {
        localStorage.removeItem("hirenova_token");
        localStorage.removeItem("hirenova_role");
        localStorage.removeItem("hirenova_email");
        if (includeSelection) localStorage.removeItem("selectedApplicationId");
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
                toast("Your login session has expired. Redirecting to login…", "error");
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
            if (!message || message.trim().startsWith("<")) message = `Request failed (${response.status})`;
            const error = new Error(message.slice(0, 240));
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

    function initialsFrom(text, fallback = "C") {
        const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return fallback;
        return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
    }

    function parseDate(value) {
        if (!value) return null;
        // "2026-10-01" is treated as a local date (not UTC midnight)
        const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function formatDay(value) {
        const d = parseDate(value);
        return d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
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
        return formatDateTime(value);
    }

    function todayISO() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
            button.dataset.label = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> ${esc(label)}`;
        } else {
            button.disabled = false;
            if (button.dataset.label) button.innerHTML = button.dataset.label;
        }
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
        success: { btn: "btn-success", icon: "fa-user-check",           iconCls: "tone-green" },
        primary: { btn: "btn-primary", icon: "fa-crown",                iconCls: "tone-gold" }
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
            if (input.type === "hidden" || input.type === "checkbox") return;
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
    // SIDEBAR / HEADER
    // =====================================================

    function openSidebar() { document.body.classList.add("sidebar-open"); }
    function closeSidebar() { document.body.classList.remove("sidebar-open"); }

    function setCompanyName(name) {
        const company = name || "Your company";
        ["top-company-name", "sidebar-company-name"].forEach(id => { const el = $(id); if (el) el.textContent = company; });
        const initials = initialsFrom(company);
        ["top-avatar", "sidebar-avatar"].forEach(id => { const el = $(id); if (el) el.textContent = initials; });
    }

    function setNavCandidateBadge(count) {
        const badge = $("nav-candidate-badge");
        if (!badge) return;
        badge.textContent = count > 99 ? "99+" : String(count);
        badge.hidden = !(count > 0);
    }

    // GET /api/employers/dashboard — company name + summary numbers
    async function loadDashboard() {
        try {
            const data = (await api("/employers/dashboard")) || {};
            shared.dashboard = data;
            if (data.employerId != null) shared.employerId = data.employerId;
            setCompanyName(data.companyName);
            if (data.recommendedCandidates != null) setNavCandidateBadge(toNumber(data.recommendedCandidates));
            return data;
        } catch (error) {
            if (!sessionExpired) console.error("Dashboard info error:", error);
            setCompanyName("");
            return null;
        }
    }


    // =====================================================
    // NOTIFICATIONS (same endpoints as the dashboard)
    // GET /api/notifications/my?recipientType=EMPLOYER&recipientId={id}
    // PUT /api/notifications/{id}/read
    // PUT /api/notifications/read-all?recipientType=EMPLOYER&recipientId={id}
    // =====================================================

    async function getEmployerId() {
        if (shared.employerId != null) return shared.employerId;
        const profile = await api("/employers/profile");
        if (profile?.employerId != null) shared.employerId = profile.employerId;
        return shared.employerId;
    }

    const nId = (n) => n?.notificationId ?? n?.id;
    const nUnread = (n) => n?.isRead === false || n?.read === false;
    const nType = (n) => String(n?.notificationType || n?.type || "INFO").toUpperCase();
    const nDate = (n) => n?.createdAt || n?.createdDate || n?.sentAt;
    const nTitle = (n) => n?.title || prettify(nType(n)) || "Notification";
    const nMessage = (n) => n?.message || n?.notificationMessage || "HireNova notification";

    function nIcon(type) {
        if (/(REJECT|CANCEL)/.test(type)) return ["tone-red", "fa-xmark"];
        if (/(APPROVED|SELECTED|HIRED)/.test(type)) return ["tone-green", "fa-check"];
        if (type.includes("INTERVIEW")) return ["tone-blue", "fa-calendar-check"];
        if (/(CANDIDATE|APPLICATION)/.test(type)) return ["tone-violet", "fa-user"];
        if (/(PAYMENT|PREMIUM)/.test(type)) return ["tone-amber", "fa-credit-card"];
        return ["tone-gold", "fa-bell"];
    }

    async function loadNotifications() {
        try {
            const employerId = await getEmployerId();
            if (employerId == null) throw new Error("Employer ID could not be determined.");
            const data = await api(`/notifications/my?recipientType=EMPLOYER&recipientId=${encodeURIComponent(employerId)}`);
            shared.notifications = toList(data);
            shared.notificationsError = "";
        } catch (error) {
            if (sessionExpired) return;
            console.error("Notification error:", error);
            if (!shared.notifications.length) shared.notificationsError = error.message || "Couldn't load notifications.";
        }
        renderNotifications();
    }

    function renderNotifications() {
        const list = [...shared.notifications].sort((a, b) =>
            (parseDate(nDate(b))?.getTime() || 0) - (parseDate(nDate(a))?.getTime() || 0));
        const unread = list.filter(nUnread).length;

        const badge = $("notification-badge");
        if (badge) {
            badge.textContent = unread > 99 ? "99+" : String(unread);
            badge.hidden = unread === 0;
        }
        $("notification-btn")?.setAttribute("aria-label", unread ? `Notifications (${unread} unread)` : "Notifications");

        const summary = $("notification-summary");
        if (summary) {
            summary.textContent = shared.notificationsError ? "Couldn't load notifications"
                : unread ? plural(unread, "new notification") : "You're all caught up";
        }

        const container = $("popup-notification-list");
        if (!container) return;

        if (shared.notificationsError && !list.length) {
            container.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", shared.notificationsError);
            return;
        }
        if (!list.length) {
            container.innerHTML = emptyState("fa-regular fa-bell-slash", "No notifications", "You're all caught up.");
            return;
        }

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

    async function markAllRead(event) {
        const button = event?.currentTarget;
        if (!shared.notifications.some(nUnread)) {
            toast("You're already all caught up.", "info");
            return;
        }
        setLoading(button, true, "Marking…");
        try {
            const employerId = await getEmployerId();
            if (employerId == null) throw new Error("Employer ID could not be determined.");
            await api(`/notifications/read-all?recipientType=EMPLOYER&recipientId=${encodeURIComponent(employerId)}`, { method: "PUT" });
            toast("All notifications marked as read.");
        } catch (error) {
            showError(error, "Failed to mark notifications as read.");
        } finally {
            setLoading(button, false);
        }
        loadNotifications();
    }

    function wireNotifications() {
        const button = $("notification-btn");
        const popup = $("notification-popup");
        if (!button || !popup) return;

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
    // START
    // =====================================================

    function start() {
        if (!token) {
            window.location.href = "login.html";
            return false;
        }
        // Only employers belong here (role is set by login.js)
        if (role && !String(role).toUpperCase().includes("EMPLOYER")) {
            window.location.href = "login.html";
            return false;
        }

        $("sidebar-email") && ($("sidebar-email").textContent = loginEmail);

        $("menu-toggle")?.addEventListener("click", openSidebar);
        $("sidebar-close")?.addEventListener("click", closeSidebar);
        $("sidebar-backdrop")?.addEventListener("click", closeSidebar);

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
            clearSession(true);
            window.location.href = "login.html";
        });

        wireLayers();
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
        start, api, toList, loadDashboard, setNavCandidateBadge,
        esc, prettify, plural, toNumber, initialsFrom, parseDate, formatDay, formatDateTime, timeAgo, todayISO,
        animateCount, skeleton, emptyState, setLoading,
        toast, showError, openLayer, closeLayer, confirmDialog,
        validateForm, clearFieldErrors,
        get loginEmail() { return loginEmail; },
        get sessionExpired() { return sessionExpired; }
    };
})();