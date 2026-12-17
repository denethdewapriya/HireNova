/* =====================================================
   HIRENOVA — RO RECRUITMENT REQUESTS
   GET /api/recruitment-officers/recruitment-requests
   GET /api/recruitment-officers/recruitment-requests/{id}
   PUT /api/recruitment-officers/recruitment-requests/{id}/status?status=APPROVED|REJECTED

   Deep links: ?status=PENDING  ?view={requestId}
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
        ["APPROVED", "Approved"],
        ["REJECTED", "Rejected"],
        ["CANCELLED", "Cancelled"],
        ["COMPLETED", "Completed"]
    ];

    const state = {
        requests: [],
        loading: true,
        error: "",
        status: upper(H.param("status")) || "ALL",
        search: "",
        type: "",
        sort: "newest"
    };
    if (!TABS.some(([k]) => k === state.status)) state.status = "ALL";

    const vacancies = (v) => {
        const n = H.toNumber(v);
        return `${n} ${n === 1 ? "vacancy" : "vacancies"}`;
    };


    // =====================================================
    // STATS + TABS
    // =====================================================

    function countBy(status) {
        return state.requests.filter(r => upper(r.status) === status).length;
    }

    function renderStats() {
        H.animateCount($("stat-total"), state.requests.length);
        H.animateCount($("stat-pending"), countBy("PENDING"));
        H.animateCount($("stat-approved"), countBy("APPROVED"));
        H.animateCount($("stat-rejected"), countBy("REJECTED"));
        H.setNavBadge("nav-request-badge", countBy("PENDING"));
    }

    function renderTabs() {
        $("status-filters").innerHTML = TABS
            .filter(([key]) => ["ALL", "PENDING", "APPROVED", "REJECTED"].includes(key) || countBy(key) > 0 || state.status === key)
            .map(([key, label]) => {
                const n = key === "ALL" ? state.requests.length : countBy(key);
                const active = state.status === key;
                return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-status="${key}">
                    ${esc(label)} <span class="count">${n}</span></button>`;
            }).join("");
    }

    function renderTypeOptions() {
        const select = $("type-select");
        const types = [...new Set(state.requests.map(r => upper(r.employmentType)).filter(Boolean))].sort();
        const current = select.value;
        select.innerHTML = `<option value="">All employment types</option>`
            + types.map(t => `<option value="${esc(t)}">${esc(H.prettify(t))}</option>`).join("");
        if (types.includes(current)) select.value = current;
    }


    // =====================================================
    // LIST
    // =====================================================

    function filtered() {
        const q = state.search.toLowerCase();
        let list = state.requests.map((r, index) => ({ r, index }));

        if (state.status !== "ALL") list = list.filter(({ r }) => upper(r.status) === state.status);
        if (state.type) list = list.filter(({ r }) => upper(r.employmentType) === state.type);
        if (q) {
            list = list.filter(({ r }) => [r.jobTitle, r.companyName, r.location, r.requiredSkills, r.employmentType, r.requestId]
                .some(v => String(v ?? "").toLowerCase().includes(q)));
        }

        const byText = (key) => (a, b) => String(a.r[key] || "").localeCompare(String(b.r[key] || ""));
        if (state.sort === "title") list.sort(byText("jobTitle"));
        else if (state.sort === "company") list.sort(byText("companyName"));
        else if (state.sort === "deadline") {
            list.sort((a, b) => (H.parseDate(a.r.applicationDeadline)?.getTime() ?? Infinity)
                              - (H.parseDate(b.r.applicationDeadline)?.getTime() ?? Infinity));
        } else {
            // No created date in the API — highest ID / last in list = newest
            list.sort((a, b) => (H.toNumber(b.r.requestId) - H.toNumber(a.r.requestId)) || (b.index - a.index));
        }
        return list.map(x => x.r);
    }

    function skeletonCards() {
        return Array.from({ length: 6 }, () => `
            <div class="req-card is-skeleton">
                <div class="skel-line w60" style="height:14px"></div>
                <div class="skel-line w40"></div>
                <div class="skel-line" style="width:90%"></div>
                <div class="skel-line" style="width:70%"></div>
            </div>`).join("");
    }

    function card(r) {
        const status = upper(r.status);
        const pending = status === "PENDING";
        const closed = ["REJECTED", "CANCELLED", "COMPLETED"].includes(status);
        return `
            <article class="req-card ${pending ? "is-pending" : ""} ${closed ? "is-closed" : ""}">
                <div class="req-top">
                    <div class="req-company">
                        <span class="avatar ${H.avatarVariant(r.companyName)}">${esc(H.initialsFrom(r.companyName, "HN"))}</span>
                        <div class="req-title">
                            <h3 title="${esc(r.jobTitle)}">${esc(r.jobTitle || "Untitled role")}</h3>
                            <span class="req-id">${esc(r.companyName || "Company")} · #${esc(r.requestId)}</span>
                        </div>
                    </div>
                    ${H.statusPill(status)}
                </div>

                <div class="req-meta">
                    <span><i class="fa-solid fa-users"></i>${esc(vacancies(r.numberOfVacancies))}</span>
                    ${r.employmentType ? `<span><i class="fa-regular fa-clock"></i>${esc(H.prettify(r.employmentType))}</span>` : ""}
                    ${r.location ? `<span><i class="fa-solid fa-location-dot"></i>${esc(r.location)}</span>` : ""}
                    ${r.salaryRange ? `<span><i class="fa-solid fa-wallet"></i>${esc(r.salaryRange)}</span>` : ""}
                    <span class="${H.deadlineClass(r.applicationDeadline)}"><i class="fa-regular fa-calendar"></i>${esc(H.deadlineText(r.applicationDeadline))}</span>
                </div>

                <p class="req-desc">${esc(r.jobDescription || "No description provided.")}</p>
                ${H.chips(r.requiredSkills, 4)}

                <div class="req-foot">
                    <div class="req-foot-left">
                        ${pending ? `<span class="cell-sub">Needs review</span>`
                                  : `<a class="link-btn" href="ro-applications.html?request=${encodeURIComponent(r.requestId)}">Applications <i class="fa-solid fa-arrow-right"></i></a>`}
                    </div>
                    <div class="req-actions">
                        ${pending ? `
                            <button class="btn btn-danger-soft btn-sm" type="button" data-quick="REJECTED" data-id="${esc(r.requestId)}" aria-label="Reject ${esc(r.jobTitle)}"><i class="fa-solid fa-xmark"></i> Reject</button>
                            <button class="btn btn-success btn-sm" type="button" data-quick="APPROVED" data-id="${esc(r.requestId)}" aria-label="Approve ${esc(r.jobTitle)}"><i class="fa-solid fa-check"></i> Approve</button>` : ""}
                        <button class="icon-act" type="button" data-view="${esc(r.requestId)}" title="View details" aria-label="View ${esc(r.jobTitle)}"><i class="fa-regular fa-eye"></i></button>
                    </div>
                </div>
            </article>`;
    }

    function renderList() {
        const grid = $("request-grid");
        if (state.loading) { grid.innerHTML = skeletonCards(); return; }
        if (state.error && !state.requests.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load recruitment requests", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.requests.length > 0;
            grid.innerHTML = H.emptyState("fa-regular fa-folder-open",
                any ? "No requests match" : "No recruitment requests yet",
                any ? "Try another status, type or search term." : "Requests created by employers will appear here.");
            return;
        }
        grid.innerHTML = list.map(card).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function load(showSkeleton = true) {
        if (showSkeleton) { state.loading = true; renderList(); }
        try {
            state.requests = await H.loadRequests();
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Failed to load recruitment requests.");
        }
        state.loading = false;
        renderTypeOptions();
        renderAll();
    }

    function replaceRequest(updated) {
        const i = state.requests.findIndex(r => String(r.requestId) === String(updated.requestId));
        if (i > -1) state.requests[i] = { ...state.requests[i], ...updated };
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
        renderList();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });
    $("type-select").addEventListener("change", e => { state.type = e.target.value; renderList(); });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await load(false);
        H.setLoading(btn, false);
    });

    $("request-grid").addEventListener("click", async e => {
        if (e.target.closest("[data-retry]")) { load(); return; }

        const view = e.target.closest("[data-view]");
        if (view) {
            const r = state.requests.find(x => String(x.requestId) === view.dataset.view);
            H.requests.open(view.dataset.view, r);
            return;
        }
        const quick = e.target.closest("[data-quick]");
        if (quick) {
            const r = state.requests.find(x => String(x.requestId) === quick.dataset.id);
            if (!r) return;
            const updated = await H.requests.updateStatus(r, quick.dataset.quick, quick);
            if (updated) replaceRequest(updated);
        }
    });

    H.requests.wire(replaceRequest);


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const view = H.param("view");
        if (view) {
            const r = state.requests.find(x => String(x.requestId) === String(view));
            H.requests.open(view, r);
        }
    })();
})();