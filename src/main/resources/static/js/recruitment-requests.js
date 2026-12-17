/* =====================================================
   HIRENOVA — RECRUITMENT REQUESTS
   Endpoints and payload field names are unchanged:
     GET    /api/employers/recruitment-requests
     GET    /api/employers/recruitment-requests/{id}
     POST   /api/employers/recruitment-requests
     PUT    /api/employers/recruitment-requests/{id}
     PUT    /api/employers/recruitment-requests/{id}/cancel
     DELETE /api/employers/recruitment-requests/{id}
     GET    /api/employers/premium-packages
     POST   /api/employers/payments                (start a Premium checkout -> employer-checkout.html)
     GET    /api/employers/dashboard
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, prettify, plural, toNumber, parseDate, formatDay, todayISO } = H;

    const state = {
        requests: [],
        loaded: false,
        loadError: "",
        filter: "ALL",
        query: "",
        sort: "newest",
        dashboard: null,
        premiumTarget: null
    };


    // =====================================================
    // HELPERS
    // =====================================================

    const getId = (r) => r?.requestId ?? r?.recruitmentRequestId ?? r?.id;

    // The old page did `r.status || "PENDING"`, so when the backend sends the
    // status under a different name (or not at all in the list), EVERY request
    // showed as Pending. Read the real value from any likely field instead.
    const STATUS_KEYS = [
        "status", "requestStatus", "recruitmentStatus", "recruitmentRequestStatus",
        "approvalStatus", "currentStatus", "state"
    ];

    function normaliseStatus(v) {
        if (v && typeof v === "object") v = v.name ?? v.statusName ?? v.status ?? v.value ?? v.code;
        if (v == null || typeof v === "boolean" || String(v).trim() === "") return "";
        return String(v).trim().toUpperCase().replace(/[\s-]+/g, "_");
    }

    function rawStatus(r) {
        if (!r || typeof r !== "object") return "";
        for (const key of STATUS_KEYS) {
            const s = normaliseStatus(r[key]);
            if (s) return s;
        }
        // Any other field that looks like a status (statusName, requestState, …),
        // ignoring unrelated ones like paymentStatus.
        for (const [key, value] of Object.entries(r)) {
            if (!/status|state/i.test(key)) continue;
            if (/payment|premium|cv|read|notification|application/i.test(key)) continue;
            const s = normaliseStatus(value);
            if (s) return s;
        }
        return "";
    }

    const getStatus = (r) => rawStatus(r) || "UNKNOWN";

    const PREMIUM_KEYS = ["premium", "isPremium", "premiumRequest", "isPremiumRequest"];
    function isPremium(r) {
        for (const key of PREMIUM_KEYS) {
            if (r?.[key] != null) return r[key] === true || String(r[key]).toLowerCase() === "true";
        }
        return Boolean(r?.premiumPackage || r?.premiumPackageId);
    }

    // Status groups (covers the common names Spring enums use)
    const PENDING_SET  = ["PENDING", "SUBMITTED", "UNDER_REVIEW", "NEW"];
    const APPROVED_SET = ["APPROVED", "ACCEPTED"];
    const ACTIVE_SET   = ["ACTIVE", "OPEN", "IN_PROGRESS", "ONGOING", "PROCESSING"];
    const REJECTED_SET = ["REJECTED", "DECLINED"];
    const CANCELLED_SET = ["CANCELLED", "CANCELED"];
    const DONE_SET     = ["COMPLETED", "CLOSED", "FILLED", "EXPIRED"];

    const inSet = (r, set) => set.includes(getStatus(r));
    const isClosed = (r) => inSet(r, [...REJECTED_SET, ...CANCELLED_SET, ...DONE_SET]);

    // Same rules as the original page, extended to active-type statuses.
    // (UNKNOWN keeps edit/cancel available — the backend still validates.)
    const canEdit = (r) => inSet(r, [...PENDING_SET, ...APPROVED_SET, ...ACTIVE_SET, "UNKNOWN"]);
    const canCancel = (r) => !isClosed(r);
    const canDelete = (r) => inSet(r, [...PENDING_SET, ...REJECTED_SET, ...CANCELLED_SET]);
    // Backend only allows premium on APPROVED requests that aren't premium yet
    // Premium can be bought (or renewed after it ended) for APPROVED requests
    const premiumEnded = (r) => { const end = parseDate(r?.premiumEndDate); return Boolean(end && end.getTime() < Date.now()); };
    const canUpgrade = (r) => (!isPremium(r) || premiumEnded(r)) && inSet(r, APPROVED_SET);

    function statusMeta(status) {
        if (PENDING_SET.includes(status))   return { cls: "st-pending",   icon: "fa-hourglass-half", order: 1 };
        if (APPROVED_SET.includes(status))  return { cls: "st-approved",  icon: "fa-circle-check",   order: 2 };
        if (ACTIVE_SET.includes(status))    return { cls: "st-active",    icon: "fa-bolt",           order: 3 };
        if (DONE_SET.includes(status))      return { cls: "st-done",      icon: "fa-flag-checkered", order: 4 };
        if (REJECTED_SET.includes(status))  return { cls: "st-rejected",  icon: "fa-circle-xmark",   order: 5 };
        if (CANCELLED_SET.includes(status)) return { cls: "st-cancelled", icon: "fa-ban",            order: 6 };
        if (status === "UNKNOWN")           return { cls: "st-cancelled", icon: "fa-circle-question", order: 9 };
        return { cls: "st-other", icon: "fa-circle", order: 7 };
    }

    const statusLabel = (status) => (status === "UNKNOWN" ? "Status unavailable" : prettify(status));

    function statusPill(r) {
        const status = getStatus(r);
        const meta = statusMeta(status);
        return `<span class="status-pill ${meta.cls}"><i class="fa-solid ${meta.icon}"></i>${esc(statusLabel(status))}</span>`;
    }

    function premiumBadge(r) {
        const end = parseDate(r?.premiumEndDate);
        if (end && end.getTime() < Date.now()) {
            return `<span class="premium-badge is-ended" title="Ended ${esc(formatDay(r.premiumEndDate))}"><i class="fa-solid fa-crown"></i> Premium ended</span>`;
        }
        const until = end ? ` title="Until ${esc(formatDay(r.premiumEndDate))}"` : "";
        return `<span class="premium-badge"${until}><i class="fa-solid fa-crown"></i> Premium</span>`;
    }

    function deadlineInfo(value) {
        const d = parseDate(value);
        if (!d) return { text: "No deadline", cls: "" };
        const today = parseDate(todayISO());
        const days = Math.round((d - today) / 86400000);
        if (days < 0) return { text: `Closed ${formatDay(value)}`, cls: "is-past" };
        if (days === 0) return { text: "Closes today", cls: "is-soon" };
        if (days <= 7) return { text: `${days} day${days === 1 ? "" : "s"} left`, cls: "is-soon" };
        return { text: formatDay(value), cls: "" };
    }

    function skillList(text) {
        return String(text || "").split(/[,;|\n]/).map(s => s.trim()).filter(Boolean);
    }

    function findRequest(id) {
        return state.requests.find(r => String(getId(r)) === String(id));
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function loadRequests() {
        if (!state.loaded) $("request-grid").innerHTML = skeletonCards(4);

        try {
            state.requests = toList(await api("/employers/recruitment-requests"));
            state.loadError = "";
            await fillMissingStatuses();
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Recruitment requests error:", error);
            state.loadError = error.message || "Unable to load recruitment requests.";
        }

        state.loaded = true;
        renderStats();
        renderFilterTabs();
        renderList();
    }

    // If the list endpoint leaves the status out, read it from
    // GET /employers/recruitment-requests/{id} (the details endpoint).
    async function fillMissingStatuses() {
        const missing = state.requests.filter(r => !rawStatus(r) && getId(r) != null).slice(0, 60);
        if (!missing.length) return;

        console.warn(
            `[HireNova] ${missing.length} recruitment request(s) came back without a status field. ` +
            "Fields received:", Object.keys(missing[0]), "→ loading details to get the real status."
        );

        const details = await Promise.allSettled(
            missing.map(r => api(`/employers/recruitment-requests/${encodeURIComponent(getId(r))}`))
        );

        details.forEach((result, i) => {
            if (result.status === "fulfilled" && result.value && typeof result.value === "object") {
                Object.assign(missing[i], result.value);
            }
        });

        const stillMissing = state.requests.filter(r => !rawStatus(r));
        if (stillMissing.length) {
            console.warn(
                `[HireNova] ${stillMissing.length} request(s) have NO status in the API response ` +
                "(list or details). The backend response DTO needs a status field. Sample object:",
                JSON.stringify(stillMissing[0], null, 2)
            );
        }
    }

    async function loadDashboardStats() {
        state.dashboard = await H.loadDashboard();
        renderStats();
    }

    async function refresh() {
        await Promise.all([loadRequests(), loadDashboardStats()]);
    }

    function skeletonCards(n) {
        return Array.from({ length: n }, () => `
            <div class="req-card is-skeleton">
                <div class="skel-line w60" style="height:14px"></div>
                <div class="skel-line w40"></div>
                <div class="skel-line" style="height:34px;margin-top:6px"></div>
            </div>`).join("");
    }


    // =====================================================
    // RENDER
    // =====================================================

    // Stat cards use the SAME numbers as the dashboard (GET /employers/dashboard),
    // falling back to counting the list only if the dashboard call fails.
    function renderStats() {
        const d = state.dashboard || {};
        const pick = (key, fallback) => (d[key] != null ? toNumber(d[key]) : fallback);
        const countIn = (set) => state.requests.filter(r => inSet(r, set)).length;

        const listActive = state.requests.filter(r => !isClosed(r) && getStatus(r) !== "UNKNOWN").length;

        H.animateCount($("stat-total"), pick("totalRequests", state.requests.length));
        H.animateCount($("stat-active"), pick("activeRequests", listActive));
        H.animateCount($("stat-pending"), pick("pendingRequests", countIn(PENDING_SET)));
        H.animateCount($("stat-approved"), pick("approvedRequests", countIn(APPROVED_SET)));

        const premium = pick("premiumRequests", state.requests.filter(isPremium).length);
        const premiumFoot = $("stat-premium-foot");
        if (premiumFoot) premiumFoot.textContent = `${premium} premium`;
    }

    // Tabs are built from the statuses that actually exist in the data
    function renderFilterTabs() {
        const counts = new Map();
        state.requests.forEach(r => counts.set(getStatus(r), (counts.get(getStatus(r)) || 0) + 1));

        const statuses = [...counts.keys()].sort((a, b) =>
            statusMeta(a).order - statusMeta(b).order || a.localeCompare(b));

        if (state.filter !== "ALL" && !counts.has(state.filter)) state.filter = "ALL";

        const tab = (value, label, count) => `
            <button type="button" data-status="${esc(value)}" class="${state.filter === value ? "is-active" : ""}"
                    aria-selected="${state.filter === value}">${esc(label)} <span class="count">${count}</span></button>`;

        $("status-filters").innerHTML =
            tab("ALL", "All", state.requests.length) +
            statuses.map(s => tab(s, statusLabel(s), counts.get(s))).join("");
    }

    function visibleRequests() {
        const q = state.query.trim().toLowerCase();

        const list = state.requests.filter(r => {
            if (state.filter !== "ALL" && getStatus(r) !== state.filter) return false;
            if (!q) return true;
            return [r.jobTitle, r.location, r.requiredSkills, r.employmentType, getId(r)]
                .join(" ").toLowerCase().includes(q);
        });

        const time = (v) => parseDate(v)?.getTime();
        list.sort((a, b) => {
            if (state.sort === "title") return String(a.jobTitle || "").localeCompare(String(b.jobTitle || ""));
            if (state.sort === "deadline") {
                return (time(a.applicationDeadline) ?? Infinity) - (time(b.applicationDeadline) ?? Infinity);
            }
            const ca = time(a.createdAt || a.createdDate), cb = time(b.createdAt || b.createdDate);
            if (ca != null && cb != null) return cb - ca;
            return toNumber(getId(b)) - toNumber(getId(a));
        });

        return list;
    }

    function renderList() {
        const grid = $("request-grid");

        if (state.loadError && !state.requests.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load your requests", state.loadError,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry"><i class="fa-solid fa-rotate-right"></i> Try again</button>`);
            return;
        }

        if (!state.requests.length) {
            grid.innerHTML = H.emptyState("fa-regular fa-folder-open", "No recruitment requests yet",
                "Create your first request and HireNova will start finding candidates.",
                `<button class="btn btn-primary btn-sm" type="button" data-action="new"><i class="fa-solid fa-plus"></i> New recruitment request</button>`);
            return;
        }

        const list = visibleRequests();
        if (!list.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-filter-circle-xmark", "No matching requests",
                "Try a different search or status filter.",
                `<button class="btn btn-light btn-sm" type="button" data-action="clear-filters">Clear filters</button>`);
            return;
        }

        grid.innerHTML = list.map(renderCard).join("");
    }

    function renderCard(r) {
        const id = getId(r);
        const deadline = deadlineInfo(r.applicationDeadline);
        const idAttr = `data-id="${esc(id)}"`;
        const title = r.jobTitle || "Untitled role";

        return `
            <article class="req-card ${isClosed(r) ? "is-closed" : ""}">
                <div class="req-top">
                    <div class="req-title">
                        <h3 title="${esc(title)}">${esc(title)}</h3>
                        <span class="req-id">Request #${esc(id ?? "—")}</span>
                    </div>
                    ${statusPill(r)}
                </div>

                <div class="req-meta">
                    <span><i class="fa-solid fa-location-dot"></i>${esc(r.location || "Location not set")}</span>
                    <span><i class="fa-solid fa-clock"></i>${esc(prettify(r.employmentType) || "Type not set")}</span>
                    <span><i class="fa-solid fa-users"></i>${esc(`${toNumber(r.numberOfVacancies)} ${toNumber(r.numberOfVacancies) === 1 ? "vacancy" : "vacancies"}`)}</span>
                    <span class="${deadline.cls}"><i class="fa-regular fa-calendar"></i>${esc(deadline.text)}</span>
                </div>

                <p class="req-desc">${esc(r.jobDescription || "No description provided.")}</p>

                <div class="req-foot">
                    <div class="req-foot-left">
                        ${isPremium(r) ? premiumBadge(r)
                            : canUpgrade(r) ? `<button class="link-btn" type="button" data-action="premium" ${idAttr}><i class="fa-solid fa-crown"></i> Go premium</button>` : ""}
                    </div>
                    <div class="req-actions">
                        <button class="btn btn-light btn-sm" type="button" data-action="view" ${idAttr}>View</button>
                        ${canEdit(r) ? `<button class="icon-act" type="button" data-action="edit" ${idAttr} title="Edit" aria-label="Edit ${esc(title)}"><i class="fa-solid fa-pen"></i></button>` : ""}
                        ${canCancel(r) ? `<button class="icon-act act-warn" type="button" data-action="cancel" ${idAttr} title="Cancel request" aria-label="Cancel ${esc(title)}"><i class="fa-solid fa-ban"></i></button>` : ""}
                        ${canDelete(r) ? `<button class="icon-act act-danger" type="button" data-action="delete" ${idAttr} title="Delete" aria-label="Delete ${esc(title)}"><i class="fa-solid fa-trash"></i></button>` : ""}
                    </div>
                </div>
            </article>`;
    }


    // =====================================================
    // CREATE / EDIT
    // =====================================================

    const requestModal = $("request-modal");
    const requestForm = $("request-form");
    let editingDeadline = "";

    function fillForm(r = {}) {
        $("request-id").value = r ? (getId(r) ?? "") : "";
        $("job-title").value = r.jobTitle || "";
        $("vacancies").value = r.numberOfVacancies ?? "";
        $("employment-type").value = r.employmentType || "";
        $("location").value = r.location || "";
        $("deadline").value = String(r.applicationDeadline || "").substring(0, 10);
        $("experience").value = r.experienceRequired || "";
        $("salary").value = r.salaryRange || "";
        $("skills").value = r.requiredSkills || "";
        $("description").value = r.jobDescription || "";
        state.editingPremium = isPremium(r);
        editingDeadline = $("deadline").value;
    }

    function openCreate() {
        requestForm.reset();
        H.clearFieldErrors(requestForm);
        fillForm({});
        $("request-id").value = "";
        // the deadline must be after today (same rule as the backend)
        const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
        $("deadline").min = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
        $("request-modal-title").textContent = "New recruitment request";
        $("request-submit").innerHTML = `<i class="fa-solid fa-check"></i> Create request`;
        H.openLayer(requestModal);
    }

    async function openEdit(id) {
        const cached = findRequest(id);
        if (!cached) { H.toast("Recruitment request not found.", "error"); return; }
        if (!canEdit(cached)) { H.toast("Only pending or approved requests can be edited.", "info"); return; }

        H.clearFieldErrors(requestForm);
        fillForm(cached);
        $("deadline").removeAttribute("min");
        $("request-modal-title").textContent = "Edit recruitment request";
        $("request-submit").innerHTML = `<i class="fa-solid fa-check"></i> Save changes`;
        H.closeLayer("details-modal");
        H.openLayer(requestModal);

        // Refresh with full details (list rows may omit some fields)
        try {
            const full = await api(`/employers/recruitment-requests/${encodeURIComponent(id)}`);
            if (full && typeof full === "object" && requestModal.classList.contains("is-open") && $("request-id").value === String(id)) {
                fillForm({ ...cached, ...full });
            }
        } catch (error) {
            console.warn("Could not refresh request details:", error);
        }
    }

    // ---- Validation rules (same as the backend: RecruitmentRequestDTO) ----
    HNV.attach(requestForm, {
        "job-title": HNV.length(3, 150, "Job title"),
        "vacancies": HNV.integer(1, 100, "Number of vacancies"),
        "description": HNV.length(20, 5000, "Job description"),
        "skills": HNV.length(0, 1000, "Required skills"),
        "experience": HNV.length(0, 100, "Experience"),
        "salary": HNV.salaryRange(),
        "location": HNV.length(0, 100, "Location"),
        "deadline": HNV.futureDate(6)
    }, {
        jobTitle: "job-title", numberOfVacancies: "vacancies", jobDescription: "description",
        requiredSkills: "skills", experienceRequired: "experience", salaryRange: "salary",
        employmentType: "employment-type", location: "location", applicationDeadline: "deadline"
    });

    function extraValidation(input) {
        if (input.id === "vacancies" && input.value && !Number.isInteger(Number(input.value))) {
            return "Enter a whole number.";
        }
        if (input.id === "deadline" && input.value && !$("request-id").value && input.value < todayISO()) {
            return "The deadline can't be in the past.";
        }
        if (input.id === "deadline" && input.value && $("request-id").value && input.value !== editingDeadline && input.value < todayISO()) {
            return "The deadline can't be in the past.";
        }
        return "";
    }

    requestForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!H.validateForm(requestForm, extraValidation)) return;

        const id = $("request-id").value;
        const orNull = (v) => (v.trim() ? v.trim() : null);

        // Same field names as the original page
        const payload = {
            jobTitle: $("job-title").value.trim(),
            numberOfVacancies: Number($("vacancies").value),
            jobDescription: $("description").value.trim(),
            requiredSkills: $("skills").value.trim(),
            experienceRequired: $("experience").value.trim(),
            salaryRange: $("salary").value.trim(),
            employmentType: orNull($("employment-type").value),      // "" breaks Java enums → send null
            location: $("location").value.trim(),
            applicationDeadline: orNull($("deadline").value),        // "" breaks LocalDate → send null
            // Premium is bought separately (Go premium); keep the current value
            premium: id ? Boolean(state.editingPremium) : false
        };

        const submit = $("request-submit");
        H.setLoading(submit, true);

        try {
            await api(id ? `/employers/recruitment-requests/${encodeURIComponent(id)}` : "/employers/recruitment-requests", {
                method: id ? "PUT" : "POST",
                body: payload
            });
            H.closeLayer(requestModal);
            H.toast(id ? "Request updated." : "Request created. HireNova will review it shortly.");
            if (!id) setFilter("ALL");
            await refresh();
        } catch (error) {
            HNV.showServerErrors(requestForm, error);
            H.showError(error, "Failed to save the request.");
        } finally {
            H.setLoading(submit, false);
        }
    });


    // =====================================================
    // VIEW DETAILS
    // =====================================================

    const detailsModal = $("details-modal");

    async function openDetails(id) {
        const cached = findRequest(id);
        renderDetails(cached || { requestId: id }, true);
        H.openLayer(detailsModal);

        try {
            const full = await api(`/employers/recruitment-requests/${encodeURIComponent(id)}`);
            if (detailsModal.classList.contains("is-open")) renderDetails({ ...(cached || {}), ...(full || {}) }, false);
        } catch (error) {
            if (!cached) {
                H.closeLayer(detailsModal);
                H.showError(error, "Unable to load request details.");
            } else {
                renderDetails(cached, false);
            }
        }
    }

    function renderDetails(r, loading) {
        const id = getId(r);
        const skills = skillList(r.requiredSkills);
        const deadline = deadlineInfo(r.applicationDeadline);
        const cell = (label, value, full = false) =>
            `<div class="info ${full ? "info-full" : ""}"><span>${label}</span><strong>${value}</strong></div>`;

        $("details-kicker").textContent = `Request #${id ?? "—"}`;
        $("details-title").textContent = r.jobTitle || "Recruitment request";
        $("details-badges").innerHTML = `${statusPill(r)}${isPremium(r) ? premiumBadge(r) : ""}`;

        $("details-body").innerHTML = `
            ${loading ? `<div class="loading-bar"></div>` : ""}
            <div class="info-grid">
                ${cell("Vacancies", esc(r.numberOfVacancies ?? "—"))}
                ${cell("Employment type", esc(prettify(r.employmentType) || "—"))}
                ${cell("Location", esc(r.location || "—"))}
                ${cell("Application deadline", `<span class="${deadline.cls}">${esc(r.applicationDeadline ? formatDay(r.applicationDeadline) : "—")}</span>`)}
                ${cell("Experience required", esc(r.experienceRequired || "—"))}
                ${cell("Salary range", esc(r.salaryRange || "—"))}
                ${cell("Required skills", skills.length ? `<span class="chips">${skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</span>` : "—", true)}
                ${cell("Job description", `<span class="text-long">${esc(r.jobDescription || "—")}</span>`, true)}
                ${r.createdAt || r.createdDate ? cell("Submitted", esc(formatDay(r.createdAt || r.createdDate))) : ""}
                ${r.rejectionReason || r.adminComment ? cell("HireNova comment", esc(r.rejectionReason || r.adminComment), true) : ""}
            </div>`;

        const idAttr = `data-id="${esc(id)}"`;
        $("details-actions").innerHTML = `
            ${canDelete(r) ? `<button class="btn btn-danger-soft" type="button" data-action="delete" ${idAttr}><i class="fa-solid fa-trash"></i> Delete</button>` : ""}
            ${canCancel(r) ? `<button class="btn btn-light" type="button" data-action="cancel" ${idAttr}><i class="fa-solid fa-ban"></i> Cancel request</button>` : ""}
            <span class="foot-spacer"></span>
            ${canUpgrade(r) ? `<button class="btn btn-soft" type="button" data-action="premium" ${idAttr}><i class="fa-solid fa-crown"></i> Go premium</button>` : ""}
            ${canEdit(r) ? `<button class="btn btn-primary" type="button" data-action="edit" ${idAttr}><i class="fa-solid fa-pen"></i> Edit</button>` : ""}`;
    }


    // =====================================================
    // CANCEL / DELETE
    // =====================================================

    async function cancelRequest(id) {
        const r = findRequest(id);
        const ok = await H.confirmDialog({
            title: "Cancel this request?",
            message: `"${r?.jobTitle || "This request"}" will stop being processed. You can delete it afterwards.`,
            confirmText: "Cancel request",
            icon: "fa-ban"
        });
        if (!ok) return;

        try {
            await api(`/employers/recruitment-requests/${encodeURIComponent(id)}/cancel`, { method: "PUT" });
            H.closeLayer(detailsModal);
            H.toast("Request cancelled.");
            await refresh();
        } catch (error) {
            H.showError(error, "Failed to cancel the request.");
        }
    }

    async function deleteRequest(id) {
        const r = findRequest(id);
        const ok = await H.confirmDialog({
            title: "Delete this request?",
            message: `"${r?.jobTitle || "This request"}" will be permanently deleted. This can't be undone.`,
            confirmText: "Delete permanently"
        });
        if (!ok) return;

        try {
            await api(`/employers/recruitment-requests/${encodeURIComponent(id)}`, { method: "DELETE" });
            H.closeLayer(detailsModal);
            H.toast("Request deleted.");
            await refresh();
        } catch (error) {
            H.showError(error, "Failed to delete the request.");
        }
    }


    // =====================================================
    // PREMIUM PACKAGES
    // =====================================================

    const premiumModal = $("premium-modal");

    async function openPremium(id) {
        const r = findRequest(id);
        if (r && !canUpgrade(r)) { H.toast("This request can't be upgraded.", "info"); return; }

        state.premiumTarget = id;
        $("premium-subtitle").textContent = `For "${r?.jobTitle || `Request #${id}`}"`;
        $("package-list").innerHTML = H.skeleton(3);
        H.closeLayer(detailsModal);
        H.openLayer(premiumModal);

        try {
            const packages = toList(await api("/employers/premium-packages"));
            renderPackages(packages);
        } catch (error) {
            if (H.sessionExpired) return;
            $("package-list").innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load packages", error.message);
        }
    }

    function renderPackages(packages) {
        const active = packages.filter(p => p.active !== false && p.isActive !== false);
        if (!active.length) {
            $("package-list").innerHTML = H.emptyState("fa-regular fa-gem", "No packages available", "Please check back later.");
            return;
        }

        // "Best value" = the lowest price per day
        const perDay = (p) => toNumber(p.price) / Math.max(1, toNumber(p.durationDays));
        const bestPerDay = Math.min(...active.map(perDay));

        $("package-list").innerHTML = active.map(p => {
            const pid = p.packageId ?? p.id;
            const price = toNumber(p.price);
            const days = toNumber(p.durationDays);
            const featured = active.length > 1 && perDay(p) === bestPerDay;
            return `
                <div class="package-card ${featured ? "is-featured" : ""}">
                    ${featured ? `<span class="package-tag">Best value</span>` : ""}
                    <span class="package-icon"><i class="fa-solid fa-crown"></i></span>
                    <h3>${esc(p.packageName || "Premium package")}</h3>
                    <div class="package-price">LKR ${esc(price.toLocaleString("en-LK"))}</div>
                    <ul>
                        <li><i class="fa-solid fa-check"></i>${esc(days)} ${days === 1 ? "day" : "days"} at the top of the job list</li>
                        <li><i class="fa-solid fa-check"></i>Premium badge on your job</li>
                        <li><i class="fa-solid fa-check"></i>About LKR ${esc(Math.round(perDay(p)).toLocaleString("en-LK"))} per day</li>
                        ${p.description ? `<li><i class="fa-solid fa-check"></i>${esc(p.description)}</li>` : ""}
                    </ul>
                    <button class="btn ${featured ? "btn-primary" : "btn-light"}" type="button"
                            data-package="${esc(pid)}" data-name="${esc(p.packageName || "Premium package")}" data-price="${esc(price)}">
                        Continue to payment
                    </button>
                </div>`;
        }).join("");
    }

    // Choosing a package creates a checkout (price is taken from the server),
    // then opens the payment page. Premium is switched on only after payment.
    $("package-list").addEventListener("click", async event => {
        const button = event.target.closest("[data-package]");
        if (!button || state.premiumTarget == null) return;

        H.setLoading(button, true, "Opening checkout…");
        try {
            const checkout = await api("/employers/payments", {
                method: "POST",
                body: { requestId: Number(state.premiumTarget), packageId: Number(button.dataset.package) }
            });
            if (!checkout?.reference) throw new Error("Couldn't start the checkout. Please try again.");
            window.location.href = `employer-checkout.html?ref=${encodeURIComponent(checkout.reference)}`;
        } catch (error) {
            H.setLoading(button, false);
            H.showError(error, "Couldn't start the checkout.");
        }
    });


    // =====================================================
    // EVENTS
    // =====================================================

    function handleAction(event) {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const { action, id } = button.dataset;
        if (action === "view") openDetails(id);
        if (action === "edit") openEdit(id);
        if (action === "cancel") cancelRequest(id);
        if (action === "delete") deleteRequest(id);
        if (action === "premium") openPremium(id);
        if (action === "new") openCreate();
        if (action === "retry") loadRequests();
        if (action === "clear-filters") {
            $("search-input").value = "";
            state.query = "";
            setFilter("ALL");
        }
    }

    $("request-grid").addEventListener("click", handleAction);
    $("details-actions").addEventListener("click", handleAction);
    $("new-request-btn").addEventListener("click", openCreate);

    function setFilter(status) {
        state.filter = status;
        document.querySelectorAll("#status-filters [data-status]").forEach(b => {
            const active = b.dataset.status === status;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-selected", String(active));
        });
        renderList();
    }

    $("status-filters").addEventListener("click", e => {
        const b = e.target.closest("[data-status]");
        if (b) setFilter(b.dataset.status);
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.query = e.target.value; renderList(); }, 150);
    });

    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    refresh();

    // Deep links from the dashboard: ?new=1 or ?view={id}
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") openCreate();
    if (params.get("view")) {
        const viewId = params.get("view");
        const wait = setInterval(() => {
            if (state.loaded) { clearInterval(wait); openDetails(viewId); }
        }, 100);
    }
    if (params.has("new") || params.has("view")) {
        history.replaceState(null, "", window.location.pathname);
    }
});