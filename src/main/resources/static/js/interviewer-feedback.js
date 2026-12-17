/* =====================================================
   HIRENOVA — INTERVIEWER · INTERVIEW FEEDBACK
   GET    /api/recruitment-officer/interviews/feedback
   GET    /api/interviewers/interviews
   GET    /api/recruitment-officer/interviews/feedback/{id}
   POST   /api/recruitment-officer/interviews/feedback
   PUT    /api/recruitment-officer/interviews/feedback/{id}
   DELETE /api/recruitment-officer/interviews/feedback/{id}
   (form + API calls live in interviewer-common.js)

   Deep links: ?interviewId={id} (create or edit)  ?give=1 (pick an interview)
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const state = {
        feedback: [],
        interviews: [],
        loading: true,
        error: "",
        filter: "ALL",
        request: "",
        search: "",
        sort: "newest"
    };

    const rec = (f) => H.normalizeRecommendation(f.recommendation);
    const date = (f) => H.parseDate(f.updatedDate || f.createdDate)?.getTime() || 0;
    const feedbackFor = (i) => state.feedback.find(f => String(f.interviewId) === String(i.interviewId));
    const pendingInterviews = () => state.interviews
        .filter(i => upper(i.status) === "COMPLETED" && !feedbackFor(i))
        .sort((a, b) => (H.parseDate(b.interviewDateTime)?.getTime() || 0) - (H.parseDate(a.interviewDateTime)?.getTime() || 0));


    // =====================================================
    // STATS / FILTERS
    // =====================================================

    function renderStats() {
        const ratings = state.feedback.map(f => Number(f.rating)).filter(Number.isFinite);
        const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
        const requests = new Set(state.feedback.map(f => f.recruitmentRequestId).filter(v => v != null));
        const pending = pendingInterviews().length;

        H.animateCount($("stat-total"), state.feedback.length);
        H.animateCount($("stat-requests"), requests.size);
        $("stat-average").textContent = avg == null ? "—" : `${avg.toFixed(1)}/5`;
        H.animateCount($("stat-pending"), pending);

        const pill = $("pending-count-pill");
        pill.textContent = pending;
        pill.hidden = pending === 0;
    }

    function renderPending() {
        const list = pendingInterviews();
        $("pending-card").hidden = !list.length;
        $("pending-strip").innerHTML = list.slice(0, 6).map(i => `
            <div class="pending-item">
                <span class="avatar avatar-sm ${H.avatarVariant(i.candidateEmail || i.candidateName)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
                <div class="pending-main">
                    <strong>${esc(i.candidateName || "Candidate")}</strong>
                    <span>${esc(i.jobTitle || "Interview")} · ${esc(H.formatDay(i.interviewDateTime))}</span>
                </div>
                <button class="btn btn-primary btn-sm" type="button" data-give="${esc(i.interviewId)}"><i class="fa-solid fa-pen-to-square"></i> Rate</button>
            </div>`).join("")
            + (list.length > 6 ? `<button class="link-btn" type="button" data-pick>+${list.length - 6} more <i class="fa-solid fa-arrow-right"></i></button>` : "");
    }

    function renderRequestOptions() {
        const select = $("request-select");
        const map = new Map();
        state.feedback.forEach(f => {
            if (f.recruitmentRequestId == null) return;
            map.set(String(f.recruitmentRequestId), f.jobTitle || "Recruitment request");
        });
        select.innerHTML = `<option value="">All recruitment requests</option>`
            + [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
                .map(([id, title]) => `<option value="${esc(id)}">Request #${esc(id)} — ${esc(title)}</option>`).join("");
        if (state.request && !map.has(state.request)) state.request = "";
        select.value = state.request;
    }

    const TABS = [["ALL", "All"], ["RECOMMEND", "Recommended"], ["NOT_RECOMMEND", "Not recommended"], ["NONE", "No opinion"]];

    function tabMatch(f, key) {
        if (key === "ALL") return true;
        if (key === "NONE") return !["RECOMMEND", "NOT_RECOMMEND"].includes(rec(f));
        return rec(f) === key;
    }

    function renderTabs() {
        $("status-filters").innerHTML = TABS
            .filter(([key]) => key !== "NONE" || state.feedback.some(f => tabMatch(f, "NONE")) || state.filter === "NONE")
            .map(([key, label]) => {
                const n = state.feedback.filter(f => tabMatch(f, key)).length;
                const active = state.filter === key;
                return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-filter="${key}">
                    ${esc(label)} <span class="count">${n}</span></button>`;
            }).join("");
    }

    function filtered() {
        const q = state.search.toLowerCase();
        let list = state.feedback.filter(f => tabMatch(f, state.filter));
        if (state.request) list = list.filter(f => String(f.recruitmentRequestId) === state.request);
        if (q) {
            list = list.filter(f => [f.candidateName, f.candidateEmail, f.jobTitle, f.recruitmentRequestId, f.interviewId,
                f.comments, f.technicalSkills, f.communicationSkills].join(" ").toLowerCase().includes(q));
        }
        if (state.sort === "rating") list.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || date(b) - date(a));
        else if (state.sort === "name") list.sort((a, b) => String(a.candidateName || "").localeCompare(String(b.candidateName || "")));
        else list.sort((a, b) => date(b) - date(a));
        return list;
    }


    // =====================================================
    // LIST (grouped by recruitment request)
    // =====================================================

    function recPill(f) {
        const r = rec(f);
        if (r === "RECOMMEND") return `<span class="status-pill st-approved"><i class="fa-solid fa-thumbs-up"></i>Recommend</span>`;
        if (r === "NOT_RECOMMEND") return `<span class="status-pill st-rejected"><i class="fa-solid fa-thumbs-down"></i>Not recommend</span>`;
        return `<span class="status-pill st-cancelled"><i class="fa-regular fa-circle"></i>No opinion</span>`;
    }

    function card(f) {
        const r = Number(f.rating);
        return `
            <article class="fb-card">
                <div class="fb-top">
                    <span class="avatar ${H.avatarVariant(f.candidateEmail || f.candidateName)}">${esc(H.initialsFrom(f.candidateName, "C"))}</span>
                    <div class="fb-who">
                        <strong>${esc(f.candidateName || "Candidate")}</strong>
                        <span>${esc(f.candidateEmail || "—")}</span>
                    </div>
                    <div class="fb-score" title="Rating ${Number.isFinite(r) ? r : "—"} out of 5">
                        <strong>${Number.isFinite(r) ? r : "—"}</strong><small>/5</small>
                    </div>
                </div>
                <div class="fb-stars-row">${H.stars(r)} <span>Interview #${esc(f.interviewId ?? "—")}</span></div>
                <div class="badge-row">${recPill(f)}${f.applicationStatus ? H.statusPill(f.applicationStatus) : ""}</div>
                <p class="fb-comment">${f.comments ? esc(f.comments) : `<span class="muted">No comments added.</span>`}</p>
                <div class="fb-foot">
                    <span class="fb-date"><i class="fa-regular fa-clock"></i> ${esc(H.formatDateTime(f.updatedDate || f.createdDate))}</span>
                    <div class="row-actions">
                        <button class="icon-act" type="button" data-fb-view="${esc(f.feedbackId)}" title="View" aria-label="View feedback for ${esc(f.candidateName)}"><i class="fa-regular fa-eye"></i></button>
                        <button class="icon-act" type="button" data-fb-edit="${esc(f.feedbackId)}" title="Edit" aria-label="Edit feedback for ${esc(f.candidateName)}"><i class="fa-solid fa-pen"></i></button>
                        <button class="icon-act act-danger" type="button" data-fb-delete="${esc(f.feedbackId)}" title="Delete" aria-label="Delete feedback for ${esc(f.candidateName)}"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
            </article>`;
    }

    function renderList() {
        const box = $("feedback-groups");
        if (state.loading) { box.innerHTML = H.skeleton(4); return; }
        if (state.error && !state.feedback.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Unable to load feedback", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.feedback.length > 0;
            box.innerHTML = H.emptyState("fa-regular fa-comment-dots",
                any ? "No feedback matches" : "No feedback yet",
                any ? "Try another filter or search term." : "After you complete an interview, give your feedback here.",
                !any && pendingInterviews().length ? `<button class="btn btn-primary btn-sm" type="button" data-pick><i class="fa-solid fa-pen-to-square"></i> Give feedback</button>` : "");
            return;
        }

        const groups = new Map();
        list.forEach(f => {
            const key = f.recruitmentRequestId != null ? String(f.recruitmentRequestId) : `job-${f.jobTitle || "unknown"}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(f);
        });

        box.innerHTML = [...groups.values()].map(records => {
            const first = records[0];
            const ratings = records.map(r => Number(r.rating)).filter(Number.isFinite);
            const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "—";
            return `
                <section class="request-group">
                    <div class="group-head">
                        <span class="group-icon"><i class="fa-solid fa-briefcase"></i></span>
                        <div class="group-title">
                            <strong>${esc(first.jobTitle || "Position not available")}</strong>
                            <span>${first.recruitmentRequestId != null ? `Recruitment request #${esc(first.recruitmentRequestId)}` : "Recruitment request"}</span>
                        </div>
                        <span class="group-meta">${H.plural(records.length, "feedback")} · avg ${avg}/5</span>
                    </div>
                    <div class="fb-grid">${records.map(card).join("")}</div>
                </section>`;
        }).join("");
    }

    function renderAll() {
        renderStats();
        renderPending();
        renderTabs();
        renderList();
    }


    // =====================================================
    // PICK AN INTERVIEW (Give feedback)
    // =====================================================

    function openPicker() {
        const list = pendingInterviews();
        if (!list.length) {
            H.toast("There are no completed interviews waiting for feedback.", "info");
            return;
        }
        $("pick-list").innerHTML = list.map(i => `
            <button type="button" class="pick-item" data-pick-id="${esc(i.interviewId)}">
                <span class="avatar avatar-sm ${H.avatarVariant(i.candidateEmail || i.candidateName)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
                <span class="pick-main">
                    <strong>${esc(i.candidateName || "Candidate")}</strong>
                    <small>${esc(i.jobTitle || "Position")} · Interview #${esc(i.interviewId)} · ${esc(H.formatDay(i.interviewDateTime))}</small>
                </span>
                <i class="fa-solid fa-chevron-right"></i>
            </button>`).join("");
        H.openLayer("pick-modal");
    }

    $("pick-list").addEventListener("click", e => {
        const b = e.target.closest("[data-pick-id]");
        if (!b) return;
        const i = state.interviews.find(x => String(x.interviewId) === b.dataset.pickId);
        H.closeLayer("pick-modal");
        if (i) H.feedback.open({ interview: i });
    });


    // =====================================================
    // LOAD
    // =====================================================

    async function load(force = false, showSkeleton = true) {
        if (showSkeleton) { state.loading = true; renderList(); }
        try {
            const [feedback, interviews] = await Promise.all([H.loadFeedback(force), H.loadInterviews(force)]);
            state.feedback = feedback;
            state.interviews = interviews;
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Unable to load interview feedback.");
        }
        state.loading = false;
        renderRequestOptions();
        renderAll();
    }

    async function refreshFromCache() {
        state.feedback = await H.loadFeedback().catch(() => state.feedback);
        state.interviews = await H.loadInterviews().catch(() => state.interviews);
        renderRequestOptions();
        renderAll();
    }


    // =====================================================
    // EVENTS
    // =====================================================

    $("status-filters").addEventListener("click", e => {
        const btn = e.target.closest("[data-filter]");
        if (!btn) return;
        state.filter = btn.dataset.filter;
        renderTabs();
        renderList();
    });
    $("request-select").addEventListener("change", e => { state.request = e.target.value; renderList(); });
    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await load(true, false);
        H.setLoading(btn, false);
    });
    $("give-feedback-btn").addEventListener("click", openPicker);

    document.querySelector(".content").addEventListener("click", async e => {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-pick]")) { openPicker(); return; }
        const give = e.target.closest("[data-give]");
        if (give) {
            const i = state.interviews.find(x => String(x.interviewId) === give.dataset.give);
            if (i) H.feedback.open({ interview: i });
            return;
        }
        const fv = e.target.closest("[data-fb-view]");
        if (fv) { H.feedback.open({ feedbackId: fv.dataset.fbView, mode: "view" }); return; }
        const fe = e.target.closest("[data-fb-edit]");
        if (fe) { H.feedback.open({ feedbackId: fe.dataset.fbEdit, mode: "edit" }); return; }
        const fd = e.target.closest("[data-fb-delete]");
        if (fd) {
            const f = state.feedback.find(x => String(x.feedbackId) === fd.dataset.fbDelete);
            await H.feedback.remove(f, fd);
        }
    });

    H.feedback.onSaved(() => refreshFromCache());


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const interviewId = H.param("interviewId");
        if (interviewId) {
            H.setParam("interviewId", null);
            const i = state.interviews.find(x => String(x.interviewId) === String(interviewId));
            if (!i) { H.toast("Interview could not be found.", "error"); return; }
            const f = feedbackFor(i);
            if (f) H.feedback.open({ interview: i, feedbackId: f.feedbackId, mode: "edit" });
            else if (upper(i.status) === "COMPLETED") H.feedback.open({ interview: i });
            else H.toast("Feedback can only be given after the interview is completed.", "error");
        } else if (H.param("give")) {
            H.setParam("give", null);
            openPicker();
        }
    })();
})();