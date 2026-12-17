/* =====================================================
   HIRENOVA — EMPLOYER DASHBOARD
   Endpoints, localStorage keys and request payloads are
   unchanged from the original version.
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    // =====================================================
    // CONFIG
    // =====================================================

    const API_BASE = window.location.origin + "/api";

    // These keys must match login.js
    const token = localStorage.getItem("hirenova_token");
    const loginEmail = localStorage.getItem("hirenova_email") || "";

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const $ = (id) => document.getElementById(id);

    const state = {
        profile: null,
        employerId: null,
        documents: [],
        notifications: [],
        notificationsError: "",
        notificationFilter: "all",
        recommendedFromDashboard: false
    };

    let sessionExpired = false;


    // =====================================================
    // API
    // =====================================================

    function clearSession(includeSelection = false) {
        localStorage.removeItem("hirenova_token");
        localStorage.removeItem("hirenova_role");
        localStorage.removeItem("hirenova_email");
        if (includeSelection) localStorage.removeItem("selectedApplicationId");
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(`${API_BASE}${url}`, {
            ...options,
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        console.log(`${options.method || "GET"} ${url} → ${response.status}`);

        // Only 401 means an authentication/token problem
        if (response.status === 401) {
            if (!sessionExpired) {
                sessionExpired = true;
                clearSession();
                showToast("Your login session has expired. Redirecting to login…", "error");
                setTimeout(() => { window.location.href = "login.html"; }, 1600);
            }
            throw new Error("Session expired");
        }

        const contentType = response.headers.get("content-type") || "";
        const text = await response.text();
        let data = text;

        if (text && contentType.includes("application/json")) {
            try { data = JSON.parse(text); } catch { data = text; }
        }

        if (!response.ok) {
            let message = typeof data === "string"
                ? data
                : data?.message || data?.error || "";

            if (!message || message.trim().startsWith("<")) {
                message = `Request failed (${response.status})`;
            }

            const error = new Error(message.slice(0, 240));
            error.status = response.status;
            // field errors from the server: { errors: { field: message } } (see validators.js)
            error.errors = data && typeof data === "object" ? data.errors : undefined;
            console.error(`API Error ${response.status}:`, message);
            throw error;
        }

        return data;
    }


    // =====================================================
    // HELPERS
    // =====================================================

    function escapeHtml(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    // Only allow http/https links (blocks javascript: URLs)
    function safeUrl(value, addProtocol = false) {
        let raw = String(value || "").trim();
        if (!raw) return null;
        if (addProtocol && !/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
        try {
            const url = new URL(raw);
            return ["http:", "https:"].includes(url.protocol) ? url.href : null;
        } catch {
            return null;
        }
    }

    const toNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const pad2 = (n) => String(n ?? 0).padStart(2, "0");
    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

    function setText(id, value) {
        const el = $(id);
        if (el) el.textContent = value;
    }

    function initialsFrom(text, fallback = "C") {
        const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return fallback;
        return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
    }

    function getInitials(firstName, lastName) {
        const first = String(firstName || "").trim();
        const last = String(lastName || "").trim();
        if (!first && !last) return "C";
        return (first.charAt(0) + last.charAt(0)).toUpperCase();
    }

    function prettify(value) {
        const text = String(value || "").replace(/_/g, " ").trim().toLowerCase();
        return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
    }

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" });
    }

    function timeAgo(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        const seconds = Math.round((Date.now() - date.getTime()) / 1000);
        if (seconds < 0) return formatDate(value);
        if (seconds < 60) return "Just now";
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes} min ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
        const days = Math.floor(hours / 24);
        if (days === 1) return "Yesterday";
        if (days < 7) return `${days} days ago`;
        return formatDate(value);
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function animateCount(el, target, pad = true) {
        if (!el) return;
        const end = toNumber(target);
        const format = (n) => (pad ? pad2(n) : String(n));
        const start = toNumber(el.dataset.value);
        el.dataset.value = end;

        if (reduceMotion || start === end) {
            el.textContent = format(end);
            return;
        }

        const duration = 700;
        const t0 = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = format(Math.round(start + (end - start) * eased));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    function skeletonRows(count = 3) {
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
                <strong>${escapeHtml(title)}</strong>
                <span>${escapeHtml(text)}</span>
                ${extra}
            </div>`;
    }

    function setLoading(button, loading, label = "Saving…") {
        if (!button) return;
        if (loading) {
            button.dataset.label = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> ${escapeHtml(label)}`;
        } else {
            button.disabled = false;
            if (button.dataset.label) button.innerHTML = button.dataset.label;
        }
    }


    // =====================================================
    // TOASTS
    // =====================================================

    const toastContainer = $("toast-container");

    function showToast(message, type = "success") {
        if (!toastContainer) return;
        const icons = {
            success: "fa-circle-check",
            error: "fa-circle-exclamation",
            info: "fa-circle-info"
        };

        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;
        toast.setAttribute("role", type === "error" ? "alert" : "status");
        toast.innerHTML = `
            <i class="fa-solid ${icons[type] || icons.info}"></i>
            <span></span>
            <button type="button" aria-label="Dismiss"><i class="fa-solid fa-xmark"></i></button>`;
        toast.querySelector("span").textContent = message;

        let removed = false;
        const remove = () => {
            if (removed) return;
            removed = true;
            toast.classList.add("is-leaving");
            setTimeout(() => toast.remove(), 220);
        };

        toast.querySelector("button").addEventListener("click", remove);
        toastContainer.appendChild(toast);
        setTimeout(remove, type === "error" ? 6000 : 3500);
    }

    function showError(error, fallback) {
        if (sessionExpired) return;
        console.error(error);
        showToast(error?.message || fallback, "error");
    }


    // =====================================================
    // MODALS / DRAWER (layers)
    // =====================================================

    const openLayers = [];

    function openLayer(layer) {
        if (!layer || layer.classList.contains("is-open")) return;
        layer.classList.add("is-open");
        layer.setAttribute("aria-hidden", "false");
        openLayers.push(layer);
        document.body.classList.add("no-scroll");

        const focusTarget = layer.querySelector("[data-autofocus]") || layer.querySelector("[data-close]");
        setTimeout(() => focusTarget?.focus({ preventScroll: true }), 60);
    }

    function closeLayer(layer) {
        if (!layer || !layer.classList.contains("is-open")) return;
        layer.classList.remove("is-open");
        layer.setAttribute("aria-hidden", "true");
        const index = openLayers.indexOf(layer);
        if (index > -1) openLayers.splice(index, 1);
        if (!openLayers.length) document.body.classList.remove("no-scroll");
        layer.dispatchEvent(new CustomEvent("layer:close"));
    }

    document.querySelectorAll(".layer").forEach(layer => {
        layer.addEventListener("mousedown", event => {
            if (event.target === layer) closeLayer(layer);
        });
        layer.querySelectorAll("[data-close]").forEach(button =>
            button.addEventListener("click", () => closeLayer(layer))
        );
    });

    function confirmDialog({ title = "Are you sure?", message = "", confirmText = "Confirm", danger = true } = {}) {
        return new Promise(resolve => {
            const layer = $("confirm-modal");
            const ok = $("confirm-ok");
            setText("confirm-title", title);
            setText("confirm-message", message);
            ok.textContent = confirmText;
            ok.className = `btn ${danger ? "btn-danger" : "btn-primary"}`;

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
    // HEADER / SIDEBAR
    // =====================================================

    function setGreeting() {
        const hour = new Date().getHours();
        const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
        setText("greeting", greeting);
        setText("today-date", new Date().toLocaleDateString("en-LK", {
            weekday: "long", day: "numeric", month: "long", year: "numeric"
        }));
        setText("sidebar-email", loginEmail);
    }

    function setCompanyName(name) {
        const companyName = name || "Your company";
        ["top-company-name", "welcome-company-name", "sidebar-company-name"].forEach(id => setText(id, companyName));
        $("welcome-company-name")?.classList.remove("is-loading");
        const initials = initialsFrom(companyName);
        setText("top-avatar", initials);
        setText("sidebar-avatar", initials);
    }

    function openSidebar() { document.body.classList.add("sidebar-open"); }
    function closeSidebar() { document.body.classList.remove("sidebar-open"); }

    $("menu-toggle")?.addEventListener("click", openSidebar);
    $("sidebar-close")?.addEventListener("click", closeSidebar);
    $("sidebar-backdrop")?.addEventListener("click", closeSidebar);

    // Dashboard link is the current page
    document.querySelector(".nav-item.active")?.addEventListener("click", event => {
        event.preventDefault();
        closeSidebar();
        window.scrollTo({ top: 0, behavior: "smooth" });
    });


    // =====================================================
    // EMPLOYER DASHBOARD SUMMARY
    // GET /api/employers/dashboard
    // (falls back to GET /api/employers/recruitment-requests)
    // =====================================================

    async function loadEmployerDashboard() {
        try {
            const dashboard = (await apiRequest("/employers/dashboard")) || {};

            if (dashboard.companyName) setCompanyName(dashboard.companyName);

            renderRequestStats({
                total: toNumber(dashboard.totalRequests),
                active: toNumber(dashboard.activeRequests),
                approved: toNumber(dashboard.approvedRequests),
                pending: toNumber(dashboard.pendingRequests),
                rejected: toNumber(dashboard.rejectedRequests)
            });

            if (dashboard.recommendedCandidates != null) {
                state.recommendedFromDashboard = true;
                renderRecommendedCount(toNumber(dashboard.recommendedCandidates));
            }

            renderPremium(toNumber(dashboard.premiumRequests), toNumber(dashboard.activePremiumRequests));

        } catch (error) {
            if (sessionExpired) return;
            console.error("Dashboard loading error:", error);
            await loadRecruitmentRequests();
        }
    }

    async function loadRecruitmentRequests() {
        try {
            const requests = await apiRequest("/employers/recruitment-requests");
            const list = Array.isArray(requests) ? requests : [];
            const status = (r) => String(r?.status ?? r?.requestStatus ?? r?.recruitmentStatus ?? r?.approvalStatus ?? "").toUpperCase();

            const approved = list.filter(r => status(r) === "APPROVED").length;
            const pending = list.filter(r => status(r) === "PENDING").length;
            const rejected = list.filter(r => ["REJECTED", "CANCELLED"].includes(status(r))).length;

            renderRequestStats({
                total: list.length,
                active: list.length - rejected,
                approved, pending, rejected
            });
            renderPremium(0, 0);

        } catch (error) {
            if (sessionExpired) return;
            console.error("Recruitment request error:", error);
            renderRequestStats({ total: 0, active: 0, approved: 0, pending: 0, rejected: 0 });
            showToast("Couldn't load your recruitment summary.", "error");
        }
    }

    function renderRequestStats({ total, active, approved, pending, rejected }) {
        animateCount($("total-requests"), total);
        animateCount($("active-requests"), active);
        animateCount($("chart-total"), total);

        setText("approved-count", plural(approved, "Request"));
        setText("pending-count", plural(pending, "Request"));
        setText("rejected-count", plural(rejected, "Request"));

        const pct = (v) => (total > 0 ? (v / total) * 100 : 0);
        [["approved-bar", approved], ["pending-bar", pending], ["rejected-bar", rejected]].forEach(([id, v]) => {
            const el = $(id);
            if (el) el.style.width = `${pct(v)}%`;
        });

        updateDonutChart(total, approved, pending, rejected);
    }

    function updateDonutChart(total, approved, pending, rejected) {
        let cumulative = 0;
        [["donut-approved", approved], ["donut-pending", pending], ["donut-rejected", rejected]].forEach(([id, value]) => {
            const segment = $(id);
            if (!segment) return;
            const percent = total > 0 ? Math.min(100, (value / total) * 100) : 0;
            segment.style.strokeDasharray = `${percent} ${100 - percent}`;
            segment.style.strokeDashoffset = `${-cumulative}`;
            cumulative += percent;
        });
    }

    function renderPremium(count, active) {
        animateCount($("premium-request-count"), count, false);
        setText("active-premium-count", `${active} active`);
    }

    function renderRecommendedCount(count) {
        animateCount($("recommended-count"), count);
        const badge = $("nav-candidate-badge");
        if (badge) {
            badge.textContent = count > 99 ? "99+" : String(count);
            badge.hidden = count <= 0;
        }
    }


    // =====================================================
    // EMPLOYER PROFILE
    // GET /api/employers/profile
    // =====================================================

    let profileRequest = null;

    // Shares one in-flight request between profile + notifications
    function fetchProfile() {
        if (!profileRequest) {
            profileRequest = apiRequest("/employers/profile");
            const clear = () => { profileRequest = null; };
            profileRequest.then(clear, clear);
        }
        return profileRequest;
    }

    async function loadEmployerProfile() {
        try {
            const profile = await fetchProfile();
            state.profile = profile && typeof profile === "object" ? profile : null;
            if (state.profile?.employerId != null) state.employerId = state.profile.employerId;
            renderProfile(state.profile);
        } catch (error) {
            if (sessionExpired) return;
            console.error("Profile loading error:", error);
            state.profile = null;
            renderProfile(null, error.status === 404 ? "" : error.message);
        }
    }

    function getIndustryName(profile) {
        const industry = profile?.industry;
        if (industry && typeof industry === "object") return industry.industryName || "";
        return industry || profile?.industryName || "";
    }

    function getIndustryId(profile) {
        return profile?.industryId ?? profile?.industry?.industryId ?? null;
    }

    const PROFILE_FIELDS = {
        "company-profile-name": "companyName",
        "company-profile-brn": "brn",
        "company-profile-organization": "organizationType",
        "company-profile-description": "description",
        "company-profile-country": "country",
        "company-profile-province": "province",
        "company-profile-district": "district",
        "company-profile-city": "city",
        "company-profile-address": "address",
        "company-profile-contact-person": "contactPerson",
        "company-profile-designation": "designation",
        "company-profile-contact-email": "contactEmail",
        "company-profile-contact-phone": "contactPhone"
    };

    function hasCompanyProfile(profile) {
        return Boolean(profile && profile.companyName);
    }

    function renderProfile(profile, errorMessage = "") {
        const hasProfile = hasCompanyProfile(profile);

        // Header
        const companyName = profile?.companyName || "Your company";
        setText("profile-header-company", companyName);
        setText("profile-header-email", profile?.contactEmail || loginEmail || "—");
        setText("profile-avatar", initialsFrom(companyName));
        if (profile?.companyName) setCompanyName(profile.companyName);

        // Employer account
        const id = profile?.employerId ?? state.employerId;
        setText("profile-employer-id", id != null ? `EMP${String(id).padStart(3, "0")}` : "—");
        setText("profile-employer-contact", profile?.contactPhone || profile?.contactNumber || "—");
        setText("profile-employer-email", loginEmail || "—");

        // Company profile
        $("company-empty").hidden = hasProfile;
        $("company-details").hidden = !hasProfile;
        setText("company-empty-text", errorMessage
            ? `Couldn't load your company profile: ${errorMessage}`
            : "Add your company details so candidates know who you are.");

        const editButtonLabel = $("edit-company-profile-btn")?.querySelector("span");
        if (editButtonLabel) editButtonLabel.textContent = hasProfile ? "Edit" : "Create";

        Object.entries(PROFILE_FIELDS).forEach(([elementId, key]) => {
            setText(elementId, (hasProfile && profile[key]) || "—");
        });
        setText("company-profile-industry", (hasProfile && getIndustryName(profile)) || "—");

        const website = $("company-profile-website");
        if (website) {
            const url = hasProfile ? safeUrl(profile.website, true) : null;
            if (url) {
                website.innerHTML = `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(profile.website)} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i></a>`;
            } else {
                website.textContent = (hasProfile && profile.website) || "—";
            }
        }
    }


    // =====================================================
    // INDUSTRIES
    // GET /api/industries/active
    // =====================================================

    async function loadIndustries(selectedIndustryId = null, selectedIndustryName = "") {
        const select = $("edit-company-industry");
        if (!select) return;

        select.disabled = true;
        select.innerHTML = `<option value="">Loading industries…</option>`;

        try {
            const industries = await apiRequest("/industries/active");
            const list = Array.isArray(industries) ? industries : [];

            select.innerHTML = `<option value="">Select industry</option>` + list.map(industry => {
                const byId = selectedIndustryId != null && Number(industry.industryId) === Number(selectedIndustryId);
                const byName = selectedIndustryId == null && selectedIndustryName &&
                    String(industry.industryName).toLowerCase() === String(selectedIndustryName).toLowerCase();
                return `<option value="${escapeHtml(industry.industryId)}"${byId || byName ? " selected" : ""}>${escapeHtml(industry.industryName)}</option>`;
            }).join("");

        } catch (error) {
            console.error("Failed to load industries:", error);
            select.innerHTML = `<option value="">Couldn't load industries</option>`;
            showError(error, "Couldn't load the industry list.");
        } finally {
            select.disabled = false;
        }
    }


    // =====================================================
    // COMPANY PROFILE — EDIT / CREATE
    // PUT /api/employers/profile
    // =====================================================

    const companyModal = $("company-profile-modal");
    const companyForm = $("company-profile-form");

    const FORM_FIELDS = {
        "edit-company-name": "companyName",
        "edit-company-brn": "brn",
        "edit-company-organization": "organizationType",
        "edit-company-description": "description",
        "edit-company-website": "website",
        "edit-company-country": "country",
        "edit-company-province": "province",
        "edit-company-district": "district",
        "edit-company-city": "city",
        "edit-company-address": "address",
        "edit-company-contact-person": "contactPerson",
        "edit-company-designation": "designation",
        "edit-company-contact-email": "contactEmail",
        "edit-company-contact-phone": "contactPhone"
    };

    function clearFieldErrors(form) {
        form.querySelectorAll(".field.has-error").forEach(field => field.classList.remove("has-error"));
        form.querySelectorAll(".field-error").forEach(msg => msg.remove());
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

    function validateForm(form) {
        clearFieldErrors(form);
        let firstInvalid = null;
        form.querySelectorAll("input, select, textarea").forEach(input => {
            if (input.type === "hidden") return;
            if (input.hasAttribute("required")) input.value = input.value.trim() ? input.value : input.value.trim();
            let message = "";
            if (!input.checkValidity()) {
                message = input.validity.valueMissing ? "This field is required." : input.validationMessage;
            }
            // shared rules registered with HNV.attach(form, ...) - see js/validators.js
            // (our clearer message replaces the browser's, except for "required")
            if (window.HNV && !input.validity.valueMissing) {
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

    // ---- Validation rules (same as the backend: CompanyProfileDTO / CompanyDocumentDTO) ----
    if (window.HNV && companyForm) {
        HNV.attach(companyForm, {
            "edit-company-name": HNV.length(2, 100, "Company name"),
            "edit-company-brn": HNV.length(0, 50, "Business registration number"),
            "edit-company-organization": HNV.length(0, 100, "Organization type"),
            "edit-company-description": HNV.length(0, 2000, "Description"),
            "edit-company-website": ["urlOptional", HNV.length(0, 255, "Website")],
            "edit-company-country": HNV.length(0, 60, "Country"),
            "edit-company-province": HNV.length(0, 60, "Province"),
            "edit-company-district": HNV.length(0, 60, "District"),
            "edit-company-city": HNV.length(0, 60, "City"),
            "edit-company-address": HNV.length(0, 200, "Address"),
            "edit-company-contact-person": HNV.length(0, 100, "Contact person"),
            "edit-company-designation": HNV.length(0, 100, "Designation"),
            "edit-company-contact-email": "email",
            "edit-company-contact-phone": "phoneOptional"
        }, Object.fromEntries(Object.entries(FORM_FIELDS).map(([id, key]) => [key, id])));
    }

    async function openCompanyProfileModal() {
        const profile = hasCompanyProfile(state.profile) ? state.profile : (state.profile || {});
        const creating = !hasCompanyProfile(state.profile);

        setText("company-modal-title", creating ? "Create company profile" : "Edit company profile");
        clearFieldErrors(companyForm);

        Object.entries(FORM_FIELDS).forEach(([id, key]) => {
            const input = $(id);
            if (input) input.value = profile[key] || "";
        });

        openLayer(companyModal);
        await loadIndustries(getIndustryId(profile), getIndustryName(profile));
    }

    $("edit-company-profile-btn")?.addEventListener("click", openCompanyProfileModal);

    companyForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (!validateForm(companyForm)) return;

        const updatedProfile = {};
        Object.entries(FORM_FIELDS).forEach(([id, key]) => {
            updatedProfile[key] = $(id).value.trim();
        });

        const industryValue = $("edit-company-industry").value;
        updatedProfile.industryId = industryValue ? Number(industryValue) : null;

        const submit = $("company-profile-submit");
        setLoading(submit, true);

        try {
            const result = await apiRequest("/employers/profile", {
                method: "PUT",
                body: JSON.stringify(updatedProfile)
            });

            if (result && typeof result === "object") {
                state.profile = result;
                if (result.employerId != null) state.employerId = result.employerId;
                renderProfile(result);
            } else {
                await loadEmployerProfile();
            }

            closeLayer(companyModal);
            showToast("Company profile saved.");

        } catch (error) {
            window.HNV?.showServerErrors(companyForm, error);
            showError(error, "Failed to update company profile.");
        } finally {
            setLoading(submit, false);
        }
    });


    // =====================================================
    // DELETE COMPANY PROFILE
    // DELETE /api/employers/profile
    // =====================================================

    $("delete-company-profile-btn")?.addEventListener("click", async () => {
        const confirmed = await confirmDialog({
            title: "Delete company profile?",
            message: "Your company details will be removed. Your employer account will remain active.",
            confirmText: "Delete profile"
        });
        if (!confirmed) return;

        const button = $("delete-company-profile-btn");
        setLoading(button, true, "Deleting…");

        try {
            await apiRequest("/employers/profile", { method: "DELETE" });
            state.profile = null;
            renderProfile(null);
            showToast("Company profile deleted.");
        } catch (error) {
            showError(error, "Failed to delete company profile.");
        } finally {
            setLoading(button, false);
        }
    });


    // =====================================================
    // COMPANY DOCUMENTS
    // GET    /api/employers/documents
    // POST   /api/employers/documents
    // PUT    /api/employers/documents/{id}
    // DELETE /api/employers/documents/{id}
    // =====================================================

    const documentList = $("document-list");
    const documentModal = $("document-modal");
    const documentForm = $("document-form");

    // ---- Validation rules (same as the backend: CompanyDocumentDTO) ----
    if (window.HNV && documentForm) {
        HNV.attach(documentForm, {
            "document-name-input": HNV.length(0, 100, "Document name"),
            "document-type-input": HNV.length(0, 50, "Document type"),
            "document-url-input": ["url", HNV.length(0, 500, "Document link")]
        }, { documentName: "document-name-input", documentType: "document-type-input", documentUrl: "document-url-input" });
    }

    async function loadDocuments() {
        if (!documentList) return;
        if (!state.documents.length) documentList.innerHTML = skeletonRows(2);

        try {
            const documents = await apiRequest("/employers/documents");
               state.documents = (Array.isArray(documents) ? documents : [])
       .map(d => ({ ...d, documentId: d.documentId ?? d.DocumentId ?? d.id }));
            renderDocuments();
        } catch (error) {
            if (sessionExpired) return;
            console.error("Documents loading error:", error);
            documentList.innerHTML = emptyState(
                "fa-solid fa-triangle-exclamation",
                "Unable to load documents",
                error.message,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry-docs"><i class="fa-solid fa-rotate-right"></i> Try again</button>`
            );
        }
    }

    function getDocumentIcon(documentType, url) {
        const value = `${documentType || ""} ${url || ""}`.toLowerCase();
        if (value.includes("pdf")) return ["fa-file-pdf", "tone-red"];
        if (value.includes("doc") || value.includes("word")) return ["fa-file-word", "tone-blue"];
        if (value.includes("xls") || value.includes("excel") || value.includes("sheet")) return ["fa-file-excel", "tone-green"];
        if (/(png|jpe?g|image|photo)/.test(value)) return ["fa-file-image", "tone-violet"];
        return ["fa-file-lines", "tone-gold"];
    }

    function renderDocuments() {
        setText("document-count", String(state.documents.length));

        if (!state.documents.length) {
            documentList.innerHTML = emptyState(
                "fa-regular fa-folder-open",
                "No company documents",
                "Add links to your registration and other company documents.",
                `<button class="btn btn-soft btn-sm" type="button" data-action="add-doc"><i class="fa-solid fa-plus"></i> Add your first document</button>`
            );
            return;
        }

        documentList.innerHTML = state.documents.map(doc => {
            const id = doc.documentId;
            const name = doc.documentName || "Company document";
            const type = doc.documentType || "Document";
            const url = safeUrl(doc.documentUrl);
            const [icon, tone] = getDocumentIcon(doc.documentType, doc.documentUrl);

            return `
                <div class="doc-item">
                    <span class="doc-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="doc-info">
                        <strong title="${escapeHtml(name)}">${escapeHtml(name)}</strong>
                        <span>${escapeHtml(type)}</span>
                        ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">View document <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i></a>` : ""}
                    </div>
                    <div class="doc-actions">
                        <button class="act-edit" type="button" data-action="edit-doc" data-id="${escapeHtml(id)}" aria-label="Edit ${escapeHtml(name)}" title="Edit">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button class="act-delete" type="button" data-action="delete-doc" data-id="${escapeHtml(id)}" aria-label="Delete ${escapeHtml(name)}" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>`;
        }).join("");
    }

    function findDocument(documentId) {
        return state.documents.find(item => String(item.documentId) === String(documentId));
    }

    function openDocumentModal(documentId = null) {
        documentForm.reset();
        clearFieldErrors(documentForm);

        const existing = documentId != null ? findDocument(documentId) : null;
        if (documentId != null && !existing) {
            showToast("Document not found.", "error");
            return;
        }

        $("edit-document-id").value = existing ? existing.documentId : "";
        $("document-name-input").value = existing?.documentName || "";
        $("document-type-input").value = existing?.documentType || "";
        $("document-url-input").value = existing?.documentUrl || "";
        setText("document-modal-title", existing ? "Edit company document" : "Add company document");

        openLayer(documentModal);
    }

    async function deleteDocument(documentId) {
        const doc = findDocument(documentId);
        const documentName = doc?.documentName || "this document";

        const confirmed = await confirmDialog({
            title: "Delete document?",
            message: `"${documentName}" will be permanently removed.`,
            confirmText: "Delete"
        });
        if (!confirmed) return;

        try {
            await apiRequest(`/employers/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
            showToast("Document deleted.");
            await loadDocuments();
        } catch (error) {
            showError(error, "Failed to delete document.");
        }
    }

    $("add-document-btn")?.addEventListener("click", () => openDocumentModal());

    documentList?.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const { action, id } = button.dataset;
        if (action === "edit-doc") openDocumentModal(id);
        if (action === "delete-doc") deleteDocument(id);
        if (action === "add-doc") openDocumentModal();
        if (action === "retry-docs") loadDocuments();
    });

    documentForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (!validateForm(documentForm)) return;

        const documentId = $("edit-document-id").value;
        const documentData = {
            documentName: $("document-name-input").value.trim(),
            documentType: $("document-type-input").value.trim(),
            documentUrl: $("document-url-input").value.trim()
        };

        const submit = $("document-submit");
        setLoading(submit, true);

        try {
            if (documentId) {
                await apiRequest(`/employers/documents/${encodeURIComponent(documentId)}`, {
                    method: "PUT",
                    body: JSON.stringify(documentData)
                });
                showToast("Document updated.");
            } else {
                await apiRequest("/employers/documents", {
                    method: "POST",
                    body: JSON.stringify(documentData)
                });
                showToast("Document added.");
            }

            closeLayer(documentModal);
            await loadDocuments();

        } catch (error) {
            window.HNV?.showServerErrors(documentForm, error);
            showError(error, "Failed to save document.");
        } finally {
            setLoading(submit, false);
        }
    });


    // =====================================================
    // PROFILE DRAWER
    // =====================================================

    const profileDrawer = $("profile-drawer");

    function switchTab(name) {
        document.querySelectorAll(".tab").forEach(tab => {
            const active = tab.dataset.tab === name;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
        });
        $("tab-company").hidden = name !== "company";
        $("tab-documents").hidden = name !== "documents";
    }

    function openProfileDrawer(tab = "company") {
        closeNotificationPopup();
        closeSidebar();
        switchTab(tab);
        openLayer(profileDrawer);
        loadEmployerProfile();
        loadDocuments();
    }

    document.querySelectorAll(".tab").forEach(tab =>
        tab.addEventListener("click", () => switchTab(tab.dataset.tab))
    );

    $("profile-btn")?.addEventListener("click", () => openProfileDrawer());
    $("sidebar-account")?.addEventListener("click", () => openProfileDrawer());
    $("quick-profile")?.addEventListener("click", () => openProfileDrawer());


    // =====================================================
    // RECOMMENDED CANDIDATES
    // GET /api/employers/recommended-candidates
    // =====================================================

    const candidateList = $("candidate-list");

    function candidateStatusTone(status) {
        const s = String(status || "").toUpperCase();
        if (/(HIRED|SELECTED|ACCEPT|APPROVED)/.test(s)) return "tone-green";
        if (/(REJECT|CANCEL|DECLIN)/.test(s)) return "tone-red";
        if (s.includes("INTERVIEW")) return "tone-blue";
        if (s.includes("PENDING")) return "tone-amber";
        return "tone-violet";
    }

    async function loadRecommendedCandidates() {
        if (!candidateList) return;
        candidateList.innerHTML = skeletonRows(3);

        try {
            const candidates = await apiRequest("/employers/recommended-candidates");
            const list = Array.isArray(candidates) ? candidates : [];
            if (!state.recommendedFromDashboard) renderRecommendedCount(list.length);
            renderRecommendedCandidates(list);
        } catch (error) {
            if (sessionExpired) return;
            console.error("Recommended candidates error:", error);
            if (!state.recommendedFromDashboard) renderRecommendedCount(0);
            candidateList.innerHTML = emptyState(
                "fa-solid fa-triangle-exclamation",
                "Couldn't load candidates",
                error.message,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry-candidates"><i class="fa-solid fa-rotate-right"></i> Try again</button>`
            );
        }
    }

    function renderRecommendedCandidates(candidates) {
        const visible = candidates.slice(0, 5);

        if (!visible.length) {
            candidateList.innerHTML = emptyState(
                "fa-regular fa-user",
                "No recommended candidates yet",
                "New recommendations for your requests will appear here."
            );
            return;
        }

        candidateList.innerHTML = visible.map((candidate, index) => {
            const name = `${candidate.firstName || ""} ${candidate.lastName || ""}`.trim() || "Candidate";
            const initials = getInitials(candidate.firstName, candidate.lastName);
            const rating = candidate.interviewRating;
            const jobTitle = candidate.jobTitle || "Recommended candidate";
            const status = candidate.applicationStatus || "Recommended";
            const applicationId = candidate.applicationId;

            const skills = String(candidate.technicalSkills || "")
                .split(/[,;|]/).map(s => s.trim()).filter(Boolean);
            const shownSkills = skills.slice(0, 3);
            const extraSkills = skills.length - shownSkills.length;

            return `
                <div class="candidate-row">
                    <div class="person">
                        <span class="avatar v${(index % 4) + 1}">${escapeHtml(initials)}</span>
                        <div class="person-text">
                            <strong title="${escapeHtml(name)}">${escapeHtml(name)}</strong>
                            <span title="${escapeHtml(jobTitle)}">${escapeHtml(jobTitle)}</span>
                        </div>
                    </div>

                    <div class="chips">
                        ${shownSkills.length
                            ? shownSkills.map(s => `<span class="chip" title="${escapeHtml(s)}">${escapeHtml(s)}</span>`).join("")
                            : `<span class="chip chip-more">Skills not provided</span>`}
                        ${extraSkills > 0 ? `<span class="chip chip-more">+${extraSkills}</span>` : ""}
                    </div>

                    <div class="cand-meta">
                        ${rating != null && rating !== "" ? `<span class="rating"><i class="fa-solid fa-star"></i>${escapeHtml(rating)}</span>` : ""}
                        <span class="pill ${candidateStatusTone(status)}">${escapeHtml(prettify(status))}</span>
                    </div>

                    <button class="btn btn-light btn-sm candidate-view-btn" type="button"
                            data-application-id="${escapeHtml(applicationId ?? "")}"
                            ${applicationId == null ? "disabled" : ""}>
                        View
                    </button>
                </div>`;
        }).join("");
    }

    candidateList?.addEventListener("click", event => {
        if (event.target.closest("[data-action='retry-candidates']")) {
            loadRecommendedCandidates();
            return;
        }

        const button = event.target.closest(".candidate-view-btn");
        const id = button?.dataset.applicationId;
        if (!id) return;

        localStorage.setItem("selectedApplicationId", id);
        window.location.href = `recommended-candidates.html?view=${encodeURIComponent(id)}`;
    });


    // =====================================================
    // NOTIFICATIONS
    // GET    /api/notifications/my?recipientType=EMPLOYER&recipientId={id}
    // PUT    /api/notifications/{id}/read
    // PUT    /api/notifications/read-all?recipientType=EMPLOYER&recipientId={id}
    // DELETE /api/notifications/{id}
    // =====================================================

    const notificationButton = $("notification-btn");
    const notificationPopup = $("notification-popup");
    const popupNotificationList = $("popup-notification-list");
    const recentNotificationList = $("recent-notification-list");
    const allNotificationsOverlay = $("all-notifications-overlay");
    const allNotificationsList = $("all-notifications-list");

    async function getEmployerId() {
        if (state.employerId != null) return state.employerId;

        const profile = await fetchProfile();
        if (profile && typeof profile === "object") {
            if (!state.profile) state.profile = profile;
            if (profile.employerId != null) state.employerId = profile.employerId;
        }
        return state.employerId;
    }

    const getNotificationId = (n) => n?.notificationId ?? n?.id;
    const isNotificationUnread = (n) => n?.isRead === false || n?.read === false;
    const getNotificationType = (n) => String(n?.notificationType || n?.type || "INFO").toUpperCase();
    const getNotificationDate = (n) => n?.createdAt || n?.createdDate;
    const getNotificationTitle = (n) => n?.title || prettify(getNotificationType(n)) || "Notification";
    const getNotificationMessage = (n) => n?.message || n?.notificationMessage || "HireNova notification";

    function getNotificationIcon(type) {
        if (/(REJECT|CANCEL)/.test(type)) return ["tone-red", "fa-xmark"];
        if (/(APPROVED|SELECTED|HIRED)/.test(type)) return ["tone-green", "fa-check"];
        if (type.includes("INTERVIEW")) return ["tone-blue", "fa-calendar-check"];
        if (/(CANDIDATE|APPLICATION)/.test(type)) return ["tone-violet", "fa-user"];
        if (/(PAYMENT|PREMIUM)/.test(type)) return ["tone-amber", "fa-credit-card"];
        return ["tone-gold", "fa-bell"];
    }

    function sortedNotifications() {
        return [...state.notifications].sort((a, b) =>
            new Date(getNotificationDate(b) || 0).getTime() - new Date(getNotificationDate(a) || 0).getTime()
        );
    }

    async function loadNotifications({ silent = false } = {}) {
        if (!silent && !state.notifications.length) {
            if (recentNotificationList) recentNotificationList.innerHTML = skeletonRows(3);
            if (popupNotificationList) popupNotificationList.innerHTML = skeletonRows(3);
        }

        try {
            const employerId = await getEmployerId();
            if (employerId == null) throw new Error("Employer ID could not be determined.");

            const notifications = await apiRequest(
                `/notifications/my?recipientType=EMPLOYER&recipientId=${encodeURIComponent(employerId)}`
            );

            state.notifications = Array.isArray(notifications) ? notifications : [];
            state.notificationsError = "";

        } catch (error) {
            if (sessionExpired) return;
            console.error("Notification error:", error);
            if (!silent || !state.notifications.length) {
                state.notifications = [];
                state.notificationsError = error.message || "Couldn't load notifications.";
            }
        }

        renderNotifications();
    }

    function renderNotifications() {
        const sorted = sortedNotifications();
        const unread = sorted.filter(isNotificationUnread).length;

        // Badge
        const badge = $("notification-badge");
        if (badge) {
            badge.textContent = unread > 99 ? "99+" : String(unread);
            badge.hidden = unread === 0;
        }
        notificationButton?.setAttribute("aria-label", unread ? `Notifications (${unread} unread)` : "Notifications");

        setText("notification-summary", state.notificationsError
            ? "Couldn't load notifications"
            : unread > 0 ? `${plural(unread, "new notification")}` : "You're all caught up");

        renderFeed(recentNotificationList, sorted.slice(0, 4), false);
        renderFeed(popupNotificationList, sorted.slice(0, 6), true);

        if (allNotificationsOverlay?.classList.contains("is-open")) renderAllNotifications();
    }

    function renderFeed(container, notifications, inPopup) {
        if (!container) return;

        if (state.notificationsError && !notifications.length) {
            container.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", state.notificationsError);
            return;
        }

        if (!notifications.length) {
            container.innerHTML = emptyState("fa-regular fa-bell-slash", "No notifications", "You're all caught up.");
            return;
        }

        container.innerHTML = notifications.map(notification => {
            const [tone, icon] = getNotificationIcon(getNotificationType(notification));
            const unread = isNotificationUnread(notification);
            const id = getNotificationId(notification);
            const date = getNotificationDate(notification);

            return `
                <div class="feed-item ${inPopup && unread ? "is-unread" : ""}"
                     ${inPopup && unread ? `data-id="${escapeHtml(id ?? "")}" role="button" tabindex="0" title="Mark as read"` : ""}>
                    <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="feed-text">
                        <strong>${escapeHtml(getNotificationTitle(notification))}</strong>
                        <span>${escapeHtml(getNotificationMessage(notification))}</span>
                        <small title="${escapeHtml(formatDate(date))}">${escapeHtml(timeAgo(date))}</small>
                    </div>
                    ${unread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}
                </div>`;
        }).join("");
    }

    function renderAllNotifications() {
        if (!allNotificationsList) return;

        const sorted = sortedNotifications();
        const unreadCount = sorted.filter(isNotificationUnread).length;
        const visible = state.notificationFilter === "unread" ? sorted.filter(isNotificationUnread) : sorted;

        setText("all-notifications-summary",
            `${plural(sorted.length, "notification")} • ${unreadCount} unread`);

        if (state.notificationsError && !sorted.length) {
            allNotificationsList.innerHTML = emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", state.notificationsError);
            return;
        }

        if (!visible.length) {
            allNotificationsList.innerHTML = state.notificationFilter === "unread"
                ? emptyState("fa-solid fa-check-double", "No unread notifications", "You're all caught up.")
                : emptyState("fa-regular fa-bell-slash", "No notifications found", "Updates about your requests will show up here.");
            return;
        }

        allNotificationsList.innerHTML = visible.map(notification => {
            const id = getNotificationId(notification);
            const unread = isNotificationUnread(notification);
            const type = getNotificationType(notification);
            const [tone, icon] = getNotificationIcon(type);
            const date = getNotificationDate(notification);

            return `
                <div class="notif-row ${unread ? "is-unread" : ""}">
                    <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="feed-text">
                        <strong>${unread ? `<span class="unread-dot"></span>` : ""}${escapeHtml(getNotificationTitle(notification))}</strong>
                        <span>${escapeHtml(getNotificationMessage(notification))}</span>
                        <small>${escapeHtml(prettify(type))} • ${escapeHtml(formatDate(date))}</small>
                    </div>
                    <div class="notif-actions">
                        ${unread
                            ? `<button type="button" class="mini-btn read" data-action="read" data-id="${escapeHtml(id ?? "")}"><i class="fa-solid fa-check"></i> Mark read</button>`
                            : `<span class="read-badge"><i class="fa-solid fa-check"></i> Read</span>`}
                        <button type="button" class="mini-btn delete" data-action="delete" data-id="${escapeHtml(id ?? "")}" aria-label="Delete notification" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>`;
        }).join("");
    }

    async function markNotificationAsRead(notificationId) {
        if (!notificationId) return;

        // Optimistic update
        const target = state.notifications.find(n => String(getNotificationId(n)) === String(notificationId));
        if (target) { target.isRead = true; target.read = true; renderNotifications(); }

        try {
            await apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PUT" });
        } catch (error) {
            showError(error, "Failed to mark notification as read.");
        }
        await loadNotifications({ silent: true });
    }

    async function deleteNotification(notificationId) {
        if (!notificationId) return;

        const confirmed = await confirmDialog({
            title: "Delete notification?",
            message: "This notification will be permanently removed.",
            confirmText: "Delete"
        });
        if (!confirmed) return;

        try {
            await apiRequest(`/notifications/${encodeURIComponent(notificationId)}`, { method: "DELETE" });
            state.notifications = state.notifications.filter(n => String(getNotificationId(n)) !== String(notificationId));
            renderNotifications();
            showToast("Notification deleted.");
        } catch (error) {
            showError(error, "Failed to delete notification.");
        }
        await loadNotifications({ silent: true });
    }

    async function markAllNotificationsRead(event) {
        const button = event?.currentTarget;
        if (!state.notifications.some(isNotificationUnread)) {
            showToast("You're already all caught up.", "info");
            return;
        }

        setLoading(button, true, "Marking…");
        try {
            const employerId = await getEmployerId();
            if (employerId == null) throw new Error("Employer ID could not be determined.");

            await apiRequest(
                `/notifications/read-all?recipientType=EMPLOYER&recipientId=${encodeURIComponent(employerId)}`,
                { method: "PUT" }
            );
            showToast("All notifications marked as read.");
        } catch (error) {
            showError(error, "Failed to mark notifications as read.");
        } finally {
            setLoading(button, false);
        }
        await loadNotifications({ silent: true });
    }

    // ---------- Popup ----------

    function openNotificationPopup() {
        notificationPopup.hidden = false;
        notificationButton.setAttribute("aria-expanded", "true");
        loadNotifications({ silent: true });
    }

    function closeNotificationPopup() {
        if (!notificationPopup || notificationPopup.hidden) return;
        notificationPopup.hidden = true;
        notificationButton?.setAttribute("aria-expanded", "false");
    }

    notificationButton?.addEventListener("click", event => {
        event.stopPropagation();
        notificationPopup.hidden ? openNotificationPopup() : closeNotificationPopup();
    });

    // composedPath() is captured at dispatch time, so clicks on items that
    // get re-rendered (e.g. "mark as read") still count as inside the popup.
    document.addEventListener("click", event => {
        if (!notificationPopup || notificationPopup.hidden) return;
        const path = event.composedPath();
        if (!path.includes(notificationPopup) && !path.includes(notificationButton)) {
            closeNotificationPopup();
        }
    });

    popupNotificationList?.addEventListener("click", event => {
        const item = event.target.closest(".feed-item[data-id]");
        if (item) markNotificationAsRead(item.dataset.id);
    });

    popupNotificationList?.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const item = event.target.closest(".feed-item[data-id]");
        if (!item) return;
        event.preventDefault();
        markNotificationAsRead(item.dataset.id);
    });

    $("mark-all-notifications")?.addEventListener("click", markAllNotificationsRead);

    // ---------- All notifications modal ----------

    async function openAllNotifications() {
        closeNotificationPopup();
        renderAllNotifications();
        openLayer(allNotificationsOverlay);
        await loadNotifications({ silent: true });
    }

    $("view-all-notifications")?.addEventListener("click", openAllNotifications);
    $("recent-view-all")?.addEventListener("click", openAllNotifications);
    $("all-mark-read-btn")?.addEventListener("click", markAllNotificationsRead);

    $("notification-filters")?.addEventListener("click", event => {
        const button = event.target.closest("[data-filter]");
        if (!button) return;
        state.notificationFilter = button.dataset.filter;
        document.querySelectorAll("#notification-filters [data-filter]").forEach(b =>
            b.classList.toggle("is-active", b === button)
        );
        renderAllNotifications();
    });

    allNotificationsList?.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        if (button.dataset.action === "read") markNotificationAsRead(button.dataset.id);
        if (button.dataset.action === "delete") deleteNotification(button.dataset.id);
    });


    // =====================================================
    // KEYBOARD
    // =====================================================

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (notificationPopup && !notificationPopup.hidden) {
            closeNotificationPopup();
            notificationButton?.focus();
            return;
        }
        const top = openLayers[openLayers.length - 1];
        if (top) closeLayer(top);
        else closeSidebar();
    });


    // =====================================================
    // LOGOUT
    // =====================================================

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


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    setGreeting();

    loadEmployerDashboard();
    loadEmployerProfile();
    loadRecommendedCandidates();
    loadNotifications();

    // Deep links from the other employer pages:
    //   employer-dashboard.html#profile        → open company profile
    //   employer-dashboard.html#notifications  → open all notifications
    function handleHash() {
        const hash = window.location.hash;
        if (hash === "#profile") openProfileDrawer();
        if (hash === "#documents") openProfileDrawer("documents");
        if (hash === "#notifications") openAllNotifications();
        if (hash) history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    handleHash();
    window.addEventListener("hashchange", handleHash);

    // Refresh notifications every minute while the tab is visible
    setInterval(() => {
        if (!document.hidden && !sessionExpired) loadNotifications({ silent: true });
    }, 60000);
});