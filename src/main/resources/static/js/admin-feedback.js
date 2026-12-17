/* =====================================================
   HIRENOVA — ADMIN · INTERVIEW FEEDBACK (read-only)
   GET /api/admin/feedback
   GET /api/admin/feedback/{id}
   Sub Admin: only feedback on interviews of their industry.
   (The page also filters by GET /api/admin/interviews, so it is
    correct even before the backend filter is added.)
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const state = { list: [], loading: true, error: "", tab: "ALL", search: "" };

    const rec = (f) => {
        const r = H.upper(f.recommendation).replace(/[-\s]/g, "_");
        return r === "NOTRECOMMEND" ? "NOT_RECOMMEND" : r;
    };
    const rating = (f) => (f.rating == null || f.rating === "" ? null : Number(f.rating));

    function renderStats() {
        const l = state.list;
        const r = l.map(rating).filter(Number.isFinite);
        H.animateCount($("stat-total"), l.length);
        $("stat-average").textContent = r.length ? (r.reduce((a, b) => a + b, 0) / r.length).toFixed(1) : "—";
        H.animateCount($("stat-recommend"), l.filter(f => rec(f) === "RECOMMEND").length);
        H.animateCount($("stat-not"), l.filter(f => rec(f) === "NOT_RECOMMEND").length);
    }

    function renderTabs() {
        const l = state.list;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "RECOMMEND", label: "Recommended", count: l.filter(f => rec(f) === "RECOMMEND").length },
            { key: "NOT_RECOMMEND", label: "Not recommended", count: l.filter(f => rec(f) === "NOT_RECOMMEND").length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.list.filter(f => {
            if (state.tab !== "ALL" && rec(f) !== state.tab) return false;
            return !q || `${f.candidateName || ""} ${f.candidateEmail || ""} ${f.interviewerName || ""} ${f.jobTitle || ""} ${f.comments || ""}`.toLowerCase().includes(q);
        }).sort((a, b) => (H.parseDate(b.updatedDate || b.createdDate)?.getTime() || 0) - (H.parseDate(a.updatedDate || a.createdDate)?.getTime() || 0));
    }

    const recPill = (f) => rec(f) === "RECOMMEND" ? H.statusPill("RECOMMEND")
        : rec(f) === "NOT_RECOMMEND" ? H.statusPill("NOT_RECOMMEND")
        : `<span class="status-pill st-cancelled"><i class="fa-regular fa-circle"></i>No opinion</span>`;

    function renderList() {
        const box = $("list");
        if (state.loading) { box.innerHTML = H.skeleton(4); return; }
        if (state.error && !state.list.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load feedback", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        if (!list.length) {
            box.innerHTML = H.emptyState("fa-regular fa-comment-dots", state.list.length ? "No feedback matches" : "No feedback yet",
                state.list.length ? "Try another filter." : "Feedback appears after interviewers complete interviews.");
            return;
        }
        box.innerHTML = list.map(f => {
            const r = rating(f);
            return `
            <article class="fb-card">
                <div class="fb-top">
                    <span class="avatar ${H.avatarVariant(f.candidateEmail)}">${esc(H.initialsFrom(f.candidateName, "C"))}</span>
                    <div class="fb-who"><strong>${esc(f.candidateName || "Candidate")}</strong><span>${esc(f.jobTitle || "Interview")}</span></div>
                    <div class="fb-score"><strong>${Number.isFinite(r) ? r : "—"}</strong><small>/5</small></div>
                </div>
                <div class="fb-stars-row">${H.stars(r)}<span>by ${esc(f.interviewerName || "Interviewer")}</span></div>
                <div class="badge-row">${recPill(f)}${f.applicationStatus ? `<span class="status-pill st-other"><i class="fa-solid fa-file-lines"></i>${esc(H.prettify(f.applicationStatus))}</span>` : ""}</div>
                <p class="fb-comment">${f.comments ? esc(f.comments) : `<span class="cell-sub">No comments.</span>`}</p>
                <div class="fb-foot">
                    <span class="cell-sub">${esc(H.formatDay(f.updatedDate || f.createdDate))} · Interview #${esc(f.interviewId ?? "—")}</span>
                    <button class="icon-act" type="button" data-view="${esc(f.feedbackId)}" title="View" aria-label="View feedback"><i class="fa-regular fa-eye"></i></button>
                </div>
            </article>`;
        }).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }

    function renderDetails(f) {
        const r = rating(f);
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(f.candidateEmail)}">${esc(H.initialsFrom(f.candidateName, "C"))}</span>
            <div>
                <span class="kicker">Feedback #${esc(f.feedbackId)} · Interview #${esc(f.interviewId ?? "—")}</span>
                <h2 id="details-title">${esc(f.candidateName || "Candidate")}</h2>
                <div class="badge-row">${recPill(f)}</div>
            </div>`;
        $("details-body").innerHTML = `
            <div class="score-row">${H.stars(r)} <strong>${Number.isFinite(r) ? r : "—"}/5</strong> <span class="cell-sub">rated by ${esc(f.interviewerName || "the interviewer")}</span></div>
            <div class="info-grid" style="margin-top:14px">
                <div class="info"><span>Candidate email</span><strong>${esc(f.candidateEmail || "—")}</strong></div>
                <div class="info"><span>Position</span><strong>${esc(f.jobTitle || "—")}</strong></div>
                <div class="info"><span>Technical skills</span><strong>${esc(f.technicalSkills || "—")}</strong></div>
                <div class="info"><span>Communication skills</span><strong>${esc(f.communicationSkills || "—")}</strong></div>
                <div class="info"><span>Application status</span><strong>${esc(H.prettify(f.applicationStatus) || "—")}</strong></div>
                <div class="info"><span>Submitted</span><strong>${esc(H.formatDateTime(f.createdDate))}</strong></div>
            </div>
            <div class="section-label mt">Comments</div>
            <div class="text-block ${f.comments ? "" : "is-empty"}">${esc(f.comments || "No comments.")}</div>`;
        $("details-actions").innerHTML = `<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.list.find(f => String(f.feedbackId) === String(id));
        if (!local) return;
        renderDetails(local);
        H.openLayer("details-modal");
        try {
            const fresh = await H.api(`/admin/feedback/${encodeURIComponent(id)}`);
            if (fresh && typeof fresh === "object" && $("details-modal").classList.contains("is-open")) renderDetails({ ...local, ...fresh });
        } catch { /* list data is enough */ }
    }

    async function load(force = false) {
        try {
            let list = await H.data.feedback(force);
            if (H.isSub) {
                // Only keep feedback for interviews the Sub Admin can see (own industry)
                const ids = new Set((await H.data.interviews(force).catch(() => [])).map(i => String(i.interviewId)));
                list = list.filter(f => ids.has(String(f.interviewId)));
            }
            const unique = new Map();
            list.forEach(f => unique.set(String(f.feedbackId), f));
            state.list = [...unique.values()];
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Couldn't load feedback.");
        }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (!b) return; state.tab = b.dataset.tab; renderTabs(); renderList(); });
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
    load();
})();