/* =====================================================
   HIRENOVA — INTERVIEWER · MY INTERVIEWS
   GET /api/interviewers/interviews
   GET /api/interviewers/interviews/{id}
   PUT /api/interviewers/interviews/{id}/start
   PUT /api/interviewers/interviews/{id}/complete
   (+ feedback CRUD from interviewer-common.js)

   Deep links: ?view={interviewId}  ?status=UPCOMING|SCHEDULED|…|NEEDS_FEEDBACK
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const TABS = [
        ["ALL", "All"],
        ["UPCOMING", "Upcoming"],
        ["IN_PROGRESS", "In progress"],
        ["NEEDS_FEEDBACK", "Needs feedback"],
        ["COMPLETED", "Completed"],
        ["CANCELLED", "Cancelled"]
    ];

    const state = {
        interviews: [],
        feedback: [],
        loading: true,
        error: "",
        status: upper(H.param("status")) || "ALL",
        search: "",
        type: "",
        sort: "smart"
    };
    if (!TABS.some(([k]) => k === state.status)) state.status = "ALL";

    const when = (i) => H.parseDate(i.interviewDateTime)?.getTime() || 0;
    const feedbackFor = (i) => state.feedback.find(f => String(f.interviewId) === String(i.interviewId));
    const isUpcoming = (i) => upper(i.status) === "SCHEDULED";

    function matches(i, key) {
        const s = upper(i.status);
        if (key === "ALL") return true;
        if (key === "UPCOMING") return isUpcoming(i);
        if (key === "NEEDS_FEEDBACK") return s === "COMPLETED" && !feedbackFor(i);
        return s === key;
    }


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const c = (s) => state.interviews.filter(i => upper(i.status) === s).length;
        H.animateCount($("stat-total"), state.interviews.length);
        H.animateCount($("stat-scheduled"), c("SCHEDULED"));
        H.animateCount($("stat-progress"), c("IN_PROGRESS"));
        H.animateCount($("stat-completed"), c("COMPLETED"));
        const today = state.interviews.filter(i => isUpcoming(i) && H.daysUntil(i.interviewDateTime) === 0).length;
        $("stat-scheduled-foot").textContent = today ? `${today} today` : "Waiting to start";
        const pending = state.interviews.filter(i => matches(i, "NEEDS_FEEDBACK")).length;
        $("stat-completed-foot").textContent = pending ? `${pending} need feedback` : "All feedback given";
    }

    function renderTabs() {
        $("status-filters").innerHTML = TABS
            .filter(([key]) => ["ALL", "UPCOMING", "COMPLETED"].includes(key) || state.interviews.some(i => matches(i, key)) || state.status === key)
            .map(([key, label]) => {
                const n = state.interviews.filter(i => matches(i, key)).length;
                const active = state.status === key;
                return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""} ${key === "NEEDS_FEEDBACK" ? "tab-alert" : ""}" data-status="${key}">
                    ${esc(label)} <span class="count">${n}</span></button>`;
            }).join("");
    }

    function filtered() {
        const q = state.search.toLowerCase();
        let list = state.interviews.filter(i => matches(i, state.status));
        if (state.type) list = list.filter(i => H.typeInfo(i.interviewType)[1] === state.type);
        if (q) {
            list = list.filter(i => [i.candidateName, i.candidateEmail, i.jobTitle, i.interviewId, i.location]
                .some(v => String(v ?? "").toLowerCase().includes(q)));
        }
        if (state.sort === "name") list.sort((a, b) => String(a.candidateName || "").localeCompare(String(b.candidateName || "")));
        else if (state.sort === "soonest") list.sort((a, b) => when(a) - when(b));
        else if (state.sort === "latest") list.sort((a, b) => when(b) - when(a));
        else {
            // Same idea as before: active interviews first (soonest first), finished ones after (newest first)
            const rank = (i) => ({ IN_PROGRESS: 0, SCHEDULED: 1, COMPLETED: 2, CANCELLED: 3 }[upper(i.status)] ?? 2);
            list.sort((a, b) => rank(a) - rank(b) || (rank(a) < 2 ? when(a) - when(b) : when(b) - when(a)));
        }
        return list;
    }

    function row(i) {
        const d = H.parseDate(i.interviewDateTime);
        const [icon, type] = H.typeInfo(i.interviewType);
        const status = upper(i.status);
        const f = feedbackFor(i);
        const late = d && status === "SCHEDULED" && d.getTime() < Date.now() - 3600000;
        const where = i.meetingLink
            ? `<a href="${esc(H.safeUrl(i.meetingLink))}" target="_blank" rel="noopener">Join meeting <i class="fa-solid fa-arrow-up-right-from-square"></i></a>`
            : esc(i.location || type);

        let actions = "";
        if (status === "SCHEDULED") {
            actions += `<button class="btn btn-primary btn-sm" type="button" data-act="start" data-id="${esc(i.interviewId)}"><i class="fa-solid fa-play"></i> Start</button>`;
        } else if (status === "IN_PROGRESS") {
            actions += `<button class="btn btn-success btn-sm" type="button" data-act="complete" data-id="${esc(i.interviewId)}"><i class="fa-solid fa-check"></i> Complete</button>`;
        } else if (status === "COMPLETED") {
            actions += f
                ? `<button class="btn btn-light btn-sm" type="button" data-fb-view="${esc(f.feedbackId)}"><i class="fa-regular fa-comment-dots"></i> Feedback</button>`
                : `<button class="btn btn-soft btn-sm" type="button" data-give="${esc(i.interviewId)}"><i class="fa-solid fa-pen-to-square"></i> Give feedback</button>`;
        }
        actions += `<button class="icon-act" type="button" data-view="${esc(i.interviewId)}" title="View details" aria-label="View interview with ${esc(i.candidateName)}"><i class="fa-regular fa-eye"></i></button>`;

        return `
            <article class="iv-row is-${status.toLowerCase().replace("_", "-")}">
                <div class="iv-date ${type === "Online" ? "" : "is-onsite"}">
                    <small>${d ? esc(d.toLocaleDateString("en-GB", { weekday: "short" })) : "—"}</small>
                    <strong>${d ? d.getDate() : "–"}</strong>
                    <small>${d ? esc(d.toLocaleDateString("en-GB", { month: "short" })) : ""}</small>
                </div>

                <div class="iv-main">
                    <div class="iv-title">
                        <strong>${esc(i.candidateName || "Candidate")}</strong>
                        ${H.statusPill(status)}
                        ${late ? `<span class="status-pill st-rejected"><i class="fa-solid fa-clock-rotate-left"></i>Past start time</span>` : ""}
                        ${status === "COMPLETED" && f ? `<span class="iv-rating">${H.stars(f.rating)}</span>` : ""}
                    </div>
                    <span class="iv-sub">${esc(i.jobTitle || "Interview")}${i.candidateEmail ? ` · ${esc(i.candidateEmail)}` : ""}</span>
                    <div class="iv-meta">
                        <span><i class="fa-regular fa-clock"></i>${esc(H.formatTime(i.interviewDateTime) || "—")}${d ? ` · ${esc(H.relativeDay(i.interviewDateTime))}` : ""}</span>
                        <span><i class="fa-solid ${icon}"></i>${esc(type)}</span>
                        <span class="iv-where"><i class="fa-solid ${i.meetingLink ? "fa-link" : "fa-location-dot"}"></i>${where}</span>
                    </div>
                </div>

                <div class="row-actions">${actions}</div>
            </article>`;
    }

    function renderList() {
        const box = $("interview-list");
        if (state.loading) { box.innerHTML = H.skeleton(4); return; }
        if (state.error && !state.interviews.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Unable to load interviews", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.interviews.length > 0;
            box.innerHTML = H.emptyState("fa-regular fa-calendar",
                any ? "No interviews match" : "No interviews assigned yet",
                any ? "Try another status, type or search term." : "When a recruitment officer schedules an interview with you, it will appear here.");
            return;
        }
        box.innerHTML = list.map(row).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function load(force = false, showSkeleton = true) {
        if (showSkeleton) { state.loading = true; renderList(); }
        try {
            state.interviews = await H.loadInterviews(force);
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Unable to load interviews.");
        }
        try {
            state.feedback = await H.loadFeedback(force);
        } catch (error) {
            state.feedback = [];
        }
        state.loading = false;
        renderAll();
    }

    async function refreshFromCache() {
        state.interviews = await H.loadInterviews().catch(() => state.interviews);
        state.feedback = await H.loadFeedback().catch(() => state.feedback);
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
        await load(true, false);
        H.setLoading(btn, false);
    });

    $("interview-list").addEventListener("click", async e => {
        if (e.target.closest("[data-retry]")) { load(true); return; }

        const view = e.target.closest("[data-view]");
        if (view) { H.interviews.open(view.dataset.view); return; }

        const act = e.target.closest("[data-act]");
        if (act) {
            const i = state.interviews.find(x => String(x.interviewId) === act.dataset.id);
            if (!i) return;
            const updated = await H.interviews.changeStatus(i, act.dataset.act, act);
            if (updated) {
                await refreshFromCache();
                if (act.dataset.act === "complete") H.feedback.open({ interview: updated });
            }
            return;
        }

        const give = e.target.closest("[data-give]");
        if (give) {
            const i = state.interviews.find(x => String(x.interviewId) === give.dataset.give);
            if (i) H.feedback.open({ interview: i });
            return;
        }

        const fv = e.target.closest("[data-fb-view]");
        if (fv) H.feedback.open({ feedbackId: fv.dataset.fbView, mode: "view" });
    });

    H.interviews.wire(() => refreshFromCache());
    H.feedback.onSaved(() => refreshFromCache());


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const view = H.param("view");
        if (view) H.interviews.open(view);
    })();
})();