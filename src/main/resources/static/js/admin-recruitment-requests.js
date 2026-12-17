/* =====================================================
   HIRENOVA — ADMIN · RECRUITMENT REQUESTS (read-only)
   GET /api/admin/recruitment-requests
   (Main Admin: all · Sub Admin: own industry — filtered by the backend)
   Approving / rejecting is done by recruitment officers.

   Deep links: ?status=PENDING  ?view={requestId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;
    const R = H.req;

    const TABS = [["ALL", "All"], ["PENDING", "Pending"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]];
    const state = {
        list: [], industries: [], loading: true, error: "", search: "", industry: "",
        tab: TABS.some(([k]) => k === H.upper(H.param("status"))) ? H.upper(H.param("status")) : "ALL"
    };

    const scoped = () => state.industry ? state.list.filter(r => String(R.industryId(r)) === state.industry) : state.list;
    const count = (l, k) => k === "ALL" ? l.length : l.filter(r => R.status(r) === k).length;

    function renderStats() {
        const l = scoped();
        H.animateCount($("stat-total"), l.length);
        H.animateCount($("stat-pending"), count(l, "PENDING"));
        H.animateCount($("stat-approved"), count(l, "APPROVED"));
        H.animateCount($("stat-closed"), count(l, "REJECTED") + count(l, "CANCELLED"));
    }

    function renderTabs() {
        const l = scoped();
        H.renderTabs($("tabs"), TABS.filter(([k]) => ["ALL", "PENDING", "APPROVED", "REJECTED"].includes(k) || count(l, k) || state.tab === k)
            .map(([key, label]) => ({ key, label, count: count(l, key) })), state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return scoped().filter(r => {
            if (state.tab !== "ALL" && R.status(r) !== state.tab) return false;
            return !q || `${R.title(r)} ${R.company(r)} ${r.location || ""} ${r.requiredSkills || ""} ${R.id(r)}`.toLowerCase().includes(q);
        }).sort((a, b) => H.toNumber(R.id(b)) - H.toNumber(R.id(a)));
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="6">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load requests", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-regular fa-folder-open", state.list.length ? "No requests match" : "No recruitment requests yet",
            state.list.length ? "Try another filter." : "Employers' hiring requests will appear here."));

        body.innerHTML = list.map(r => {
            const days = H.daysUntil(r.applicationDeadline);
            return `
            <tr>
                <td data-main>
                    <div class="person">
                        <span class="avatar tone-accent"><i class="fa-solid fa-briefcase"></i></span>
                        <div class="person-text"><strong>${esc(R.title(r))}</strong><span>#${esc(R.id(r))}${r.numberOfVacancies ? ` · ${esc(r.numberOfVacancies)} vacanc${Number(r.numberOfVacancies) === 1 ? "y" : "ies"}` : ""}${r.location ? ` · ${esc(r.location)}` : ""}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Company">${esc(R.company(r) || "—")}</td>
                <td data-extra data-label="Industry">${H.industryChip(R.industry(r))}</td>
                <td data-extra data-label="Deadline"><span class="${days != null && days < 0 ? "is-past" : days != null && days <= 7 ? "is-soon" : ""}">${esc(H.formatDay(r.applicationDeadline))}</span></td>
                <td data-status>${H.statusPill(R.status(r) || "UNKNOWN")}</td>
                <td data-actions><div class="row-actions">
                    <button class="icon-act" type="button" data-view="${esc(R.id(r))}" title="View" aria-label="View ${esc(R.title(r))}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`;
        }).join("");
    }

    function renderIndustryOptions() {
        const sel = $("industry-select");
        if (!sel) return;
        const map = new Map();
        state.industries.forEach(i => map.set(String(i.industryId), i.industryName));
        state.list.forEach(r => { if (R.industryId(r) != null && !map.has(String(R.industryId(r)))) map.set(String(R.industryId(r)), R.industry(r)); });
        sel.innerHTML = `<option value="">All industries</option>` + [...map.entries()].map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("");
        sel.value = state.industry;
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }

    function openDetails(id) {
        const r = state.list.find(x => String(R.id(x)) === String(id));
        if (!r) return;
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg tone-accent"><i class="fa-solid fa-briefcase"></i></span>
            <div>
                <span class="kicker">Request #${esc(R.id(r))}${R.company(r) ? ` · ${esc(R.company(r))}` : ""}</span>
                <h2 id="details-title">${esc(R.title(r))}</h2>
                <div class="badge-row">${H.statusPill(R.status(r) || "UNKNOWN")}${R.industry(r) ? H.industryChip(R.industry(r)) : ""}</div>
            </div>`;
        const skills = H.skillsList(r.requiredSkills);
        $("details-body").innerHTML = `
            <div class="info-grid">
                <div class="info"><span>Company</span><strong>${esc(R.company(r) || "—")}</strong></div>
                <div class="info"><span>Vacancies</span><strong>${esc(r.numberOfVacancies ?? "—")}</strong></div>
                <div class="info"><span>Employment type</span><strong>${esc(H.prettify(r.employmentType) || "—")}</strong></div>
                <div class="info"><span>Location</span><strong>${esc(r.location || "—")}</strong></div>
                <div class="info"><span>Experience</span><strong>${esc(r.experienceRequired || "—")}</strong></div>
                <div class="info"><span>Salary range</span><strong>${esc(r.salaryRange || "—")}</strong></div>
                <div class="info info-full"><span>Application deadline</span><strong>${esc(H.formatDay(r.applicationDeadline))}</strong></div>
            </div>
            <div class="section-label mt">Required skills</div>
            ${skills.length ? `<div class="chips chips-lg">${skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div>` : `<div class="text-block is-empty">No skills listed.</div>`}
            <div class="section-label mt">Job description</div>
            <div class="text-block ${r.jobDescription ? "" : "is-empty"}">${esc(r.jobDescription || "No description provided.")}</div>
            <div class="details-note"><i class="fa-solid fa-circle-info"></i><span>Recruitment officers approve or reject requests. Admins can view them here.</span></div>`;
        $("details-actions").innerHTML = `<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
        H.openLayer("details-modal");
        H.setParam("view", id);
    }
    $("details-modal").addEventListener("layer:close", () => H.setParam("view", null));

    async function load(force = false) {
        try { state.list = await H.data.requests(force); state.error = ""; }
        catch (error) { state.error = error.message || "Please try again."; H.showError(error, "Couldn't load recruitment requests."); }
        if (H.isMain) state.industries = await H.data.industries(force).catch(() => []);
        state.loading = false;
        renderIndustryOptions();
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]"); if (!b) return;
        state.tab = b.dataset.tab; H.setParam("status", state.tab === "ALL" ? null : state.tab);
        renderTabs(); renderList();
    });
    $("industry-select")?.addEventListener("change", e => { state.industry = e.target.value; renderAll(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const v = e.target.closest("[data-view]");
        if (v) openDetails(v.dataset.view);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => { await load(); if (H.param("view")) openDetails(H.param("view")); })();
})();