/* =====================================================
   HIRENOVA — RO APPLICATIONS
   GET /api/recruitment-officers/recruitment-requests
   GET /api/recruitment-officers/recruitment-requests/{id}/applications
   GET /api/recruitment-officers/applications/{id}
   PUT /api/recruitment-officers/applications/{id}/shortlist
   PUT /api/recruitment-officers/applications/{id}/reject

   Deep links: ?request={requestId}  ?status=PENDING  ?view={applicationId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const TABS = [
        ["ALL", "All"],
        ["PENDING", "Pending"],
        ["SHORTLISTED", "Shortlisted"],
        ["INTERVIEW_SCHEDULED", "Interview scheduled"],
        ["RECOMMENDED", "Recommended"],
        ["SELECTED", "Selected"],
        ["HIRED", "Hired"],
        ["REJECTED", "Rejected"],
        ["WITHDRAWN", "Withdrawn"]
    ];

    const state = {
        requests: [],
        apps: [],
        loading: true,
        error: "",
        status: upper(H.param("status")) || "ALL",
        request: H.param("request") || "",
        search: "",
        sort: "newest",
        current: null
    };
    if (!TABS.some(([k]) => k === state.status)) state.status = "ALL";


    // =====================================================
    // HELPERS
    // =====================================================

    function appliedAgo(value) {
        const days = H.daysUntil(value);
        if (days == null || days > 0) return "";
        const ago = -days;
        if (ago === 0) return "Today";
        if (ago === 1) return "Yesterday";
        if (ago < 30) return `${ago} days ago`;
        const months = Math.floor(ago / 30);
        return months < 12 ? `${months} month${months === 1 ? "" : "s"} ago` : "Over a year ago";
    }

    const count = (list, status) => list.filter(a => upper(a.status) === status).length;

    function scoped() {
        return state.request ? state.apps.filter(a => String(a.requestId) === String(state.request)) : state.apps;
    }

    function actionButtons(a, compact = true) {
        const status = upper(a.status);
        const id = esc(a.applicationId);
        const name = esc(a.candidateName || "candidate");
        let html = "";
        if (status === "PENDING") {
            html += compact
                ? `<button class="icon-act act-ok" type="button" data-act="shortlist" data-id="${id}" title="Shortlist" aria-label="Shortlist ${name}"><i class="fa-solid fa-user-check"></i></button>
                   <button class="icon-act act-danger" type="button" data-act="reject" data-id="${id}" title="Reject" aria-label="Reject ${name}"><i class="fa-solid fa-user-xmark"></i></button>`
                : "";
        } else if (status === "SHORTLISTED") {
            html += `<a class="btn btn-soft btn-sm" href="ro-interviews.html?schedule=${encodeURIComponent(a.applicationId)}" title="Schedule interview"><i class="fa-solid fa-calendar-plus"></i><span class="hide-sm"> Schedule</span></a>`;
        }
        html += `<button class="icon-act" type="button" data-view="${id}" title="View application" aria-label="View application from ${name}"><i class="fa-regular fa-eye"></i></button>`;
        return html;
    }


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const list = scoped();
        H.animateCount($("stat-total"), list.length);
        H.animateCount($("stat-pending"), count(list, "PENDING"));
        H.animateCount($("stat-shortlisted"), count(list, "SHORTLISTED"));
        H.animateCount($("stat-recommended"), count(list, "RECOMMENDED"));
        const r = state.requests.find(x => String(x.requestId) === String(state.request));
        $("stat-total-foot").textContent = r ? `For ${r.jobTitle || `request #${r.requestId}`}` : "Across all requests";
        H.setNavBadge("nav-application-badge", count(state.apps, "PENDING"));
    }

    function renderTabs() {
        const list = scoped();
        $("status-filters").innerHTML = TABS
            .filter(([key]) => ["ALL", "PENDING", "SHORTLISTED"].includes(key) || count(list, key) > 0 || state.status === key)
            .map(([key, label]) => {
                const n = key === "ALL" ? list.length : count(list, key);
                const active = state.status === key;
                return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-status="${key}">
                    ${esc(label)} <span class="count">${n}</span></button>`;
            }).join("");
    }

    function renderRequestOptions() {
        const select = $("request-select");
        select.innerHTML = `<option value="">All recruitment requests</option>`
            + state.requests.map(r => {
                const n = state.apps.filter(a => String(a.requestId) === String(r.requestId)).length;
                return `<option value="${esc(r.requestId)}">#${esc(r.requestId)} · ${esc(r.jobTitle || "Job")} — ${esc(r.companyName || "Company")} (${n})</option>`;
            }).join("");
        if (state.request && !state.requests.some(r => String(r.requestId) === String(state.request))) state.request = "";
        select.value = state.request;
    }

    function filtered() {
        const q = state.search.toLowerCase();
        let list = scoped();
        if (state.status !== "ALL") list = list.filter(a => upper(a.status) === state.status);
        if (q) {
            list = list.filter(a => [a.candidateName, a.candidateEmail, a.jobTitle, a.companyName, a.applicationId]
                .some(v => String(v ?? "").toLowerCase().includes(q)));
        }
        const time = (a) => H.parseDate(a.appliedDate)?.getTime() || 0;
        if (state.sort === "name") list = [...list].sort((a, b) => String(a.candidateName || "").localeCompare(String(b.candidateName || "")));
        else if (state.sort === "oldest") list = [...list].sort((a, b) => time(a) - time(b) || a.applicationId - b.applicationId);
        else list = [...list].sort((a, b) => time(b) - time(a) || b.applicationId - a.applicationId);
        return list;
    }

    function renderTable() {
        const body = $("applications-body");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="5">${html}</td></tr>`; };

        if (state.loading) {
            empty(H.skeleton(4));
            return;
        }
        if (state.error && !state.apps.length) {
            empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load applications", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.apps.length > 0;
            empty(H.emptyState("fa-regular fa-file-lines",
                any ? "No applications match" : "No applications yet",
                any ? "Try another status, request or search term." : "Candidates who apply to approved requests will appear here."));
            return;
        }

        body.innerHTML = list.map(a => `
            <tr>
                <td data-label="Candidate">
                    <div class="person">
                        <span class="avatar avatar-sm ${H.avatarVariant(a.candidateEmail || a.candidateName)}">${esc(H.initialsFrom(a.candidateName, "C"))}</span>
                        <div class="person-text">
                            <strong>${esc(a.candidateName || "Candidate")}</strong>
                            <span>${esc(a.candidateEmail || "—")}</span>
                        </div>
                    </div>
                </td>
                <td data-label="Position">
                    <div class="cell-main">${esc(a.jobTitle || "—")}</div>
                    <div class="cell-sub">${esc(a.companyName || "Company")} · Request #${esc(a.requestId)}</div>
                </td>
                <td data-label="Applied">
                    <div>${esc(H.formatDay(a.appliedDate))}</div>
                    <div class="cell-sub">${esc(appliedAgo(a.appliedDate))}</div>
                </td>
                <td data-label="Status">${H.statusPill(a.status)}</td>
                <td data-label="Actions"><div class="row-actions">${actionButtons(a)}</div></td>
            </tr>`).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderTable();
    }


    // =====================================================
    // DETAILS
    // =====================================================

    function renderDetails(a) {
        const status = upper(a.status);
        const pending = status === "PENDING";

        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(a.candidateEmail || a.candidateName)}">${esc(H.initialsFrom(a.candidateName, "C"))}</span>
            <div>
                <span class="kicker">Application #${esc(a.applicationId)}</span>
                <h2 id="details-title">${esc(a.candidateName || "Candidate")}</h2>
                <div class="badge-row">${H.statusPill(status)}</div>
            </div>`;

        const request = state.requests.find(r => String(r.requestId) === String(a.requestId)) || {};
        $("details-body").innerHTML = `
            <div class="section-label">Candidate</div>
            <div class="info-grid">
                <div class="info"><span>Full name</span><strong>${esc(a.candidateName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${a.candidateEmail ? `<a href="mailto:${esc(a.candidateEmail)}">${esc(a.candidateEmail)}</a>` : "—"}</strong></div>
            </div>

            <div class="section-label mt">Position</div>
            <div class="info-grid">
                <div class="info"><span>Job title</span><strong>${esc(a.jobTitle || request.jobTitle || "—")}</strong></div>
                <div class="info"><span>Company</span><strong>${esc(a.companyName || request.companyName || "—")}</strong></div>
                <div class="info"><span>Recruitment request</span><strong>#${esc(a.requestId ?? "—")}${request.status ? ` · ${esc(H.statusLabel(request.status))}` : ""}</strong></div>
                <div class="info"><span>Applied on</span><strong>${esc(H.formatDay(a.appliedDate))}</strong></div>
            </div>

            <div class="section-label mt">Cover letter</div>
            <div class="text-block ${a.coverLetter ? "" : "is-empty"}">${esc(a.coverLetter || "No cover letter provided.")}</div>

            ${pending ? `<div class="details-note is-warn"><i class="fa-solid fa-hourglass-half"></i>
                <span>This application is waiting for screening. Shortlist the candidate to schedule an interview.</span></div>` : ""}
            ${status === "SHORTLISTED" ? `<div class="details-note"><i class="fa-solid fa-circle-info"></i>
                <span>Shortlisted — the next step is to schedule an interview.</span></div>` : ""}`;

        let actions = `<a class="btn btn-light" href="ro-recruitment-requests.html?view=${encodeURIComponent(a.requestId)}">
            <i class="fa-solid fa-briefcase"></i> View request</a><span class="foot-spacer"></span>`;
        if (pending) {
            actions += `
                <button class="btn btn-danger-soft" type="button" data-act="reject" data-id="${esc(a.applicationId)}"><i class="fa-solid fa-user-xmark"></i> Reject</button>
                <button class="btn btn-success" type="button" data-act="shortlist" data-id="${esc(a.applicationId)}"><i class="fa-solid fa-user-check"></i> Shortlist</button>`;
        } else if (status === "SHORTLISTED") {
            actions += `<a class="btn btn-primary" href="ro-interviews.html?schedule=${encodeURIComponent(a.applicationId)}"><i class="fa-solid fa-calendar-plus"></i> Schedule interview</a>`;
        } else if (status === "INTERVIEW_SCHEDULED") {
            actions += `<a class="btn btn-primary" href="ro-interviews.html"><i class="fa-solid fa-calendar-check"></i> View interviews</a>`;
        } else {
            actions += `<button class="btn btn-light" type="button" data-close-details>Close</button>`;
        }
        $("details-actions").innerHTML = actions;
    }

    async function openDetails(id) {
        const local = state.apps.find(a => String(a.applicationId) === String(id));
        if (local) renderDetails(local);
        else {
            $("details-identity").innerHTML = `<div><span class="kicker">Application</span><h2 id="details-title">Loading…</h2></div>`;
            $("details-body").innerHTML = H.skeleton(3);
            $("details-actions").innerHTML = "";
        }
        state.current = local || { applicationId: id };
        H.openLayer("details-modal");
        H.setParam("view", id);

        try {
            const data = await H.api(`/recruitment-officers/applications/${encodeURIComponent(id)}`);
            if (data && typeof data === "object") {
                state.current = { ...(local || {}), ...data };
                if ($("details-modal").classList.contains("is-open")) renderDetails(state.current);
            }
        } catch (error) {
            if (!local) {
                H.showError(error, "Failed to load application details.");
                H.closeLayer("details-modal");
            } else {
                console.warn("Application details endpoint failed, showing list data", error);
            }
        }
    }

    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });


    // =====================================================
    // SHORTLIST / REJECT
    // =====================================================

    async function updateStatus(id, act, button) {
        const app = state.apps.find(a => String(a.applicationId) === String(id)) || state.current;
        if (!app) return;
        const shortlist = act === "shortlist";
        const ok = await H.confirmDialog({
            title: shortlist ? "Shortlist this candidate?" : "Reject this application?",
            message: `${app.candidateName || "Candidate"} · ${app.jobTitle || "Position"}. `
                + (shortlist ? "They will be ready for an interview." : "The candidate will no longer be considered for this role."),
            confirmText: shortlist ? "Shortlist" : "Reject",
            tone: shortlist ? "success" : "danger",
            icon: shortlist ? "fa-user-check" : "fa-user-xmark"
        });
        if (!ok) return;

        H.setLoading(button, true, shortlist ? "Shortlisting…" : "Rejecting…");
        try {
            await H.api(`/recruitment-officers/applications/${encodeURIComponent(app.applicationId)}/${shortlist ? "shortlist" : "reject"}`, { method: "PUT" });
            const newStatus = shortlist ? "SHORTLISTED" : "REJECTED";
            state.apps.forEach(a => { if (String(a.applicationId) === String(app.applicationId)) a.status = newStatus; });
            if (state.current && String(state.current.applicationId) === String(app.applicationId)) {
                state.current.status = newStatus;
                renderDetails(state.current);
            }
            renderAll();
            H.toast(shortlist ? `${app.candidateName || "Candidate"} shortlisted.` : "Application rejected.");
        } catch (error) {
            H.showError(error, `Failed to ${act} candidate.`);
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function load(showSkeleton = true) {
        if (showSkeleton) { state.loading = true; renderTable(); }
        try {
            state.requests = await H.loadRequests();
            state.apps = await H.loadApplicationsFor(state.requests);
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Failed to load applications.");
        }
        state.loading = false;
        renderRequestOptions();
        renderAll();
    }


    // =====================================================
    // EVENTS
    // =====================================================

    $("status-filters").addEventListener("click", e => {
        const btn = e.target.closest("[data-status]");
        if (!btn) return;
        state.status = btn.dataset.status;
        H.setParam("status", state.status === "ALL" ? null : state.status);
        renderTabs();
        renderTable();
    });

    $("request-select").addEventListener("change", e => {
        state.request = e.target.value;
        H.setParam("request", state.request || null);
        renderAll();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderTable(); }, 150);
    });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderTable(); });

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await load(false);
        H.setLoading(btn, false);
    });

    function handleClick(e) {
        if (e.target.closest("[data-retry]")) { load(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const view = e.target.closest("[data-view]");
        if (view) { openDetails(view.dataset.view); return; }
        const act = e.target.closest("[data-act]");
        if (act) updateStatus(act.dataset.id, act.dataset.act, act);
    }
    $("applications-body").addEventListener("click", handleClick);
    $("details-actions").addEventListener("click", handleClick);


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const view = H.param("view");
        if (view) openDetails(view);
    })();
})();