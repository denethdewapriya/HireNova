/* =====================================================
   HIRENOVA — CANDIDATE APPLICATIONS
   Endpoints (unchanged):
     GET /api/candidates/applications
     GET /api/candidates/applications/{applicationId}
     PUT /api/candidates/applications/{applicationId}/withdraw
     PUT /api/candidates/applications/{applicationId}          { coverLetter }   (edit, PENDING only)
     DELETE /api/candidates/applications/{applicationId}                         (PENDING or WITHDRAWN only)
     GET /api/candidates/jobs          (adds location/industry to each row)
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, prettify, parseDate, toNumber } = H;

    const state = {
        applications: [],
        loaded: false,
        loadError: "",
        jobs: new Map(),          // requestId → job (for extra details)
        filter: "ALL",
        query: "",
        sort: "newest"
    };

    const IN_REVIEW = ["PENDING", "SHORTLISTED"];
    const INTERVIEW = ["INTERVIEW_SCHEDULED", "RECOMMENDED"];
    const OFFERS = ["SELECTED", "HIRED"];

    const appId = (a) => a?.applicationId ?? a?.id;
    const findApp = (id) => state.applications.find(a => String(appId(a)) === String(id));
    const appDate = (a) => parseDate(a.appliedDate || a.appliedAt || a.createdAt)?.getTime() ?? null;
    const jobFor = (a) => state.jobs.get(String(a.requestId));
    const canEdit = (status) => status === "PENDING";
    const canDelete = (status) => status === "PENDING" || status === "WITHDRAWN";


    // =====================================================
    // LOAD
    // =====================================================

    async function loadApplications() {
        if (!state.loaded) $("application-list").innerHTML = skeletonRows(4);
        try {
            state.applications = toList(await api("/candidates/applications"));
            state.loadError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Applications error:", error);
            state.loadError = error.message || "Unable to load applications.";
        }
        state.loaded = true;
    }

    async function loadJobs() {
        try {
            const [jobs] = await Promise.all([api("/candidates/jobs"), H.loadIndustries()]);
            state.jobs = new Map(toList(jobs).map(j => [String(j.requestId), j]));
        } catch (error) {
            console.warn("Jobs not available for enrichment:", error.message);
        }
    }

    function skeletonRows(n) {
        return Array.from({ length: n }, () => `
            <div class="app-row is-skeleton">
                <div class="skel-circle" style="width:44px;height:44px;border-radius:13px"></div>
                <div class="skel-lines"><div class="skel-line w60"></div><div class="skel-line w40"></div></div>
            </div>`).join("").replaceAll("skel-circle", "skel-circle skel-anim").replaceAll("skel-line", "skel-line skel-anim");
    }


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const count = (set) => state.applications.filter(a => set.includes(H.appStatus(a))).length;
        H.animateCount($("stat-total"), state.applications.length);
        H.animateCount($("stat-review"), count(IN_REVIEW));
        H.animateCount($("stat-interview"), count(INTERVIEW));
        H.animateCount($("stat-offers"), count(OFFERS));

        const active = count([...IN_REVIEW, ...INTERVIEW]);
        const badge = $("nav-applications-badge");
        if (badge) { badge.textContent = String(active); badge.hidden = active === 0; }
    }

    function renderTabs() {
        const counts = new Map();
        state.applications.forEach(a => counts.set(H.appStatus(a), (counts.get(H.appStatus(a)) || 0) + 1));
        const order = (s) => { const st = H.statusInfo(s).stage; return st < 0 ? 10 - st : st; };
        const statuses = [...counts.keys()].sort((a, b) => order(a) - order(b));
        if (state.filter !== "ALL" && !counts.has(state.filter)) state.filter = "ALL";

        const tab = (value, label, n) => `
            <button type="button" data-status="${esc(value)}" class="${state.filter === value ? "is-active" : ""}"
                    role="tab" aria-selected="${state.filter === value}">${esc(label)} <span class="count">${n}</span></button>`;

        $("status-tabs").innerHTML = state.applications.length
            ? tab("ALL", "All", state.applications.length) + statuses.map(s => tab(s, H.statusInfo(s).label, counts.get(s))).join("")
            : "";
        $("status-tabs").hidden = !state.applications.length;
    }

    function visibleApplications() {
        const q = state.query.trim().toLowerCase();
        const list = state.applications.filter(a => {
            if (state.filter !== "ALL" && H.appStatus(a) !== state.filter) return false;
            if (!q) return true;
            const job = jobFor(a);
            return [a.jobTitle, appId(a), a.requestId, job?.location, H.industryName(job)]
                .filter(v => v != null).join(" ").toLowerCase().includes(q);
        });

        const progress = (a) => { const st = H.statusInfo(H.appStatus(a)).stage; return st < 0 ? -1 : st; };
        list.sort((a, b) => {
            if (state.sort === "title") return String(a.jobTitle || "").localeCompare(String(b.jobTitle || ""));
            if (state.sort === "progress") return progress(b) - progress(a) || (appDate(b) ?? 0) - (appDate(a) ?? 0);
            const da = appDate(a), db = appDate(b);
            const byDate = da != null && db != null && da !== db ? db - da : toNumber(appId(b)) - toNumber(appId(a));
            return state.sort === "oldest" ? -byDate : byDate;
        });
        return list;
    }

    function renderList() {
        const container = $("application-list");

        if (state.loadError && !state.applications.length) {
            container.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load your applications", state.loadError,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry"><i class="fa-solid fa-rotate-right"></i> Try again</button>`);
            return;
        }

        if (!state.applications.length) {
            container.innerHTML = H.emptyState("fa-regular fa-paper-plane", "You haven't applied to any jobs yet",
                "Find a role that matches your skills and apply in a couple of clicks.",
                `<a class="btn btn-primary btn-sm" href="candidate-jobs.html"><i class="fa-solid fa-magnifying-glass"></i> Browse jobs</a>`);
            return;
        }

        const list = visibleApplications();
        if (!list.length) {
            container.innerHTML = H.emptyState("fa-solid fa-filter-circle-xmark", "No matching applications",
                "Try a different search or status.",
                `<button class="btn btn-light btn-sm" type="button" data-action="clear-filters">Clear filters</button>`);
            return;
        }

        container.innerHTML = list.map(a => {
            const id = appId(a);
            const status = H.appStatus(a);
            const title = a.jobTitle || "Untitled role";
            const job = jobFor(a);
            const industry = H.industryName(job);
            const closed = H.statusInfo(status).stage < 0;
            const sub = [`Application #${id}`, industry, job?.location].filter(Boolean).join(" · ");

            return `
                <div class="app-row ${closed ? "is-closed" : ""}" data-action="view" data-id="${esc(id)}" role="button" tabindex="0"
                     aria-label="View application for ${esc(title)}">
                    <span class="app-icon ${H.toneFor(title)}">${esc(title.charAt(0).toUpperCase())}</span>
                    <div class="app-main">
                        <strong title="${esc(title)}">${esc(title)}</strong>
                        <small>${esc(sub)}</small>
                    </div>
                    <div class="app-progress">
                        ${H.miniSteps(status)}
                        <small>Applied ${esc(H.formatDay(a.appliedDate, "—"))}</small>
                    </div>
                    <div class="app-status">${H.statusPill(status)}</div>
                    <button class="btn btn-light btn-sm" type="button" data-action="view" data-id="${esc(id)}" tabindex="-1">View</button>
                </div>`;
        }).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }


    // =====================================================
    // DETAILS
    // =====================================================

    const STATUS_NOTES = {
        PENDING: ["alert-info", "fa-hourglass-half", "Your application has been received and is waiting to be reviewed by a HireNova recruiter."],
        SHORTLISTED: ["alert-info", "fa-list-check", "Good news — you've been shortlisted. A recruiter may contact you to arrange an interview."],
        INTERVIEW_SCHEDULED: ["alert-info", "fa-calendar-check", "Your interview has been scheduled. Check your notifications and email for the details."],
        RECOMMENDED: ["alert-info", "fa-thumbs-up", "The interviewer has recommended you to the employer, who is making the final decision."],
        SELECTED: ["alert-info", "fa-trophy", "Congratulations! You've been selected for this role. 🎉"],
        HIRED: ["alert-info", "fa-trophy", "Congratulations! You've been hired for this role. 🎉"],
        REJECTED: ["alert-danger", "fa-circle-xmark", "Unfortunately you weren't selected this time. Keep applying — the right role is out there."],
        WITHDRAWN: ["alert-warn", "fa-rotate-left", "You withdrew this application."]
    };

    async function openDetails(id) {
        const cached = findApp(id);
        if (!cached && id == null) return;
        renderDetails(cached || { applicationId: id }, true);
        H.openLayer("details-modal");

        try {
            const full = await api(`/candidates/applications/${encodeURIComponent(id)}`);
            if (!H.isOpen("details-modal")) return;
            renderDetails({ ...(cached || {}), ...(full || {}) }, false);
        } catch (error) {
            if (!cached) {
                H.closeLayer("details-modal");
                H.showError(error, "Unable to load application details.");
            } else {
                renderDetails(cached, false);
            }
        }
    }

    function renderDetails(a, loading) {
        const id = appId(a);
        const status = H.appStatus(a);
        const title = a.jobTitle || "Application";
        const job = jobFor(a);
        const note = STATUS_NOTES[status];
        const cell = (label, value, full) => `<div class="info ${full ? "info-full" : ""}"><span>${label}</span><strong>${value}</strong></div>`;

        $("details-kicker").textContent = `Application #${id ?? "—"}`;
        $("details-title").textContent = title;
        $("details-badges").innerHTML = H.statusPill(status) +
            (H.industryName(job) ? `<span class="industry-chip"><i class="fa-solid fa-industry"></i>${esc(H.industryName(job))}</span>` : "");

        $("details-body").innerHTML = `
            ${loading ? `<div class="loading-bar"></div>` : ""}
            <div class="details-stepper">${H.stepper(status)}</div>
            ${note ? `<div class="alert ${note[0]} status-note"><i class="fa-solid ${note[1]}"></i><span>${esc(note[2])}</span></div>` : ""}

            <div class="info-grid">
                ${cell("Applied on", esc(H.formatDay(a.appliedDate, "—")))}
                ${cell("Application ID", `#${esc(id ?? "—")}`)}
                ${cell("Recruitment request", `#${esc(a.requestId ?? "—")}`)}
                ${cell("Current status", esc(H.statusInfo(status).label))}
                ${job?.location ? cell("Location", esc(job.location)) : ""}
                ${job?.employmentType ? cell("Job type", esc(prettify(job.employmentType))) : ""}
            </div>

            <h4 class="section-label mt">Your cover letter</h4>
            ${a.coverLetter
                ? `<div class="cover-letter">${esc(a.coverLetter)}</div>`
                : `<div class="cover-letter is-empty">No cover letter was included with this application.</div>`}`;

        $("details-actions").innerHTML = `
            ${canEdit(status) ? `<button class="btn btn-light" type="button" data-action="edit" data-id="${esc(id)}"><i class="fa-solid fa-pen"></i> Edit</button>` : ""}
            ${canDelete(status) ? `<button class="btn btn-danger-soft" type="button" data-action="delete" data-id="${esc(id)}"><i class="fa-solid fa-trash"></i> Delete</button>` : ""}
            ${H.canWithdraw(status) ? `<button class="btn btn-danger-soft" type="button" data-action="withdraw" data-id="${esc(id)}"><i class="fa-solid fa-rotate-left"></i> Withdraw</button>` : ""}
            <span class="foot-spacer"></span>
            ${job ? `<a class="btn btn-light" href="candidate-jobs.html?job=${encodeURIComponent(a.requestId)}"><i class="fa-solid fa-briefcase"></i> View job</a>` : ""}
            <button class="btn btn-primary" type="button" data-close-details>Done</button>`;
    }


    // =====================================================
    // WITHDRAW
    // PUT /api/candidates/applications/{id}/withdraw
    // =====================================================

    async function withdraw(id) {
        const a = findApp(id);
        const status = H.appStatus(a);
        if (a && !H.canWithdraw(status)) { H.toast("This application can no longer be withdrawn.", "info"); return; }

        const ok = await H.confirmDialog({
            title: "Withdraw this application?",
            message: `Your application for "${a?.jobTitle || "this job"}" will be withdrawn and recruiters will no longer consider it.`,
            confirmText: "Withdraw",
            icon: "fa-rotate-left"
        });
        if (!ok) return;

        const button = $("details-actions").querySelector('[data-action="withdraw"]');
        H.setLoading(button, true, "Withdrawing…");
        try {
            await api(`/candidates/applications/${encodeURIComponent(id)}/withdraw`, { method: "PUT" });
            H.closeLayer("details-modal");
            H.toast("Application withdrawn.");
            await loadApplications();
            renderAll();
        } catch (error) {
            H.showError(error, "Failed to withdraw application.");
        } finally {
            H.setLoading(button, false);
        }
    }



    // =====================================================
    // EDIT
    // PUT /api/candidates/applications/{id}   { coverLetter }
    // =====================================================

    let editingId = null;
    const editForm = $("edit-form");
    const editCover = $("edit-cover");

    function updateEditCount() {
        $("edit-count").textContent = editCover.value.length;
    }

    async function openEdit(id) {
        const a = findApp(id);
        if (!a) return;
        if (!canEdit(H.appStatus(a))) { H.toast("Only a pending application can be edited.", "info"); return; }
        editingId = id;
        H.clearFieldErrors(editForm);
        editCover.value = a.coverLetter || "";
        updateEditCount();
        H.closeLayer("details-modal");
        H.openLayer("edit-modal");
    }

    editCover.addEventListener("input", updateEditCount);

    editForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (editingId == null) return;
        if (editCover.value.length > 2000) { H.toast("Cover letter can be at most 2000 characters.", "error"); return; }

        const button = $("edit-save");
        H.setLoading(button, true, "Saving…");
        try {
            await api(`/candidates/applications/${encodeURIComponent(editingId)}`, {
                method: "PUT",
                body: { coverLetter: editCover.value.trim() }
            });
            H.closeLayer("edit-modal");
            H.toast("Application updated.");
            await loadApplications();
            renderAll();
        } catch (error) {
            H.showError(error, "Failed to update application.");
        } finally {
            H.setLoading(button, false);
        }
    });


    // =====================================================
    // DELETE
    // DELETE /api/candidates/applications/{id}
    // =====================================================

    async function remove(id) {
        const a = findApp(id);
        if (a && !canDelete(H.appStatus(a))) { H.toast("This application can no longer be deleted.", "info"); return; }

        const ok = await H.confirmDialog({
            title: "Delete this application?",
            message: `Your application for "${a?.jobTitle || "this job"}" will be permanently deleted. This can't be undone.`,
            confirmText: "Delete",
            icon: "fa-trash"
        });
        if (!ok) return;

        try {
            await api(`/candidates/applications/${encodeURIComponent(id)}`, { method: "DELETE" });
            H.closeLayer("details-modal");
            H.toast("Application deleted.");
            await loadApplications();
            renderAll();
        } catch (error) {
            H.showError(error, "Failed to delete application.");
        }
    }


    // =====================================================
    // EVENTS
    // =====================================================

    function handleAction(event) {
        if (event.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const b = event.target.closest("[data-action]");
        if (!b || b.disabled) return;
        const { action, id } = b.dataset;
        if (action === "view") openDetails(id);
        if (action === "withdraw") withdraw(id);
        if (action === "edit") openEdit(id);
        if (action === "delete") remove(id);
        if (action === "retry") loadApplications().then(renderAll);
        if (action === "clear-filters") {
            state.filter = "ALL"; state.query = "";
            $("search-input").value = "";
            renderAll();
        }
    }

    $("application-list").addEventListener("click", handleAction);
    $("application-list").addEventListener("keydown", e => {
        if ((e.key === "Enter" || e.key === " ") && e.target.matches(".app-row")) {
            e.preventDefault();
            openDetails(e.target.dataset.id);
        }
    });
    $("details-actions").addEventListener("click", handleAction);

    $("status-tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-status]");
        if (!b) return;
        state.filter = b.dataset.status;
        renderTabs();
        renderList();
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

    (async () => {
        await loadApplications();
        renderAll();
        await loadJobs();          // enrich rows with location/industry
        renderList();

        const viewId = new URLSearchParams(window.location.search).get("view");
        if (viewId) {
            history.replaceState(null, "", window.location.pathname);
            openDetails(viewId);
        }
    })();
});