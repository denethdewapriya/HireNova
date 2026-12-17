/* =====================================================
   HIRENOVA — RO INTERVIEW FEEDBACK
   GET  /api/recruitment-officers/recruitment-requests
   GET  /api/recruitment-officers/recruitment-requests/{id}/feedback
   GET  /api/recruitment-officer/interviews/{interviewId}      (→ applicationId)
   PUT  /api/recruitment-officers/applications/{applicationId}/recommend
   POST /api/recruitment-officers/applications/recommend       { applicationIds: [...] }

   feedback.recommendation    = the interviewer's opinion (RECOMMEND / NOT_RECOMMEND)
   feedback.applicationStatus = the RO decision ("RECOMMENDED" = already recommended)

   Deep links: ?request={requestId}  ?view={feedbackId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    // Interviewers rate candidates 1–5 (interviewer feedback form)
    const RATING_MAX = 5;

    const TABS = [
        ["ALL", "All feedback"],
        ["PENDING", "Awaiting recommendation"],
        ["RECOMMENDED", "Recommended by you"],
        ["POSITIVE", "Interviewer recommends"]
    ];

    const state = {
        requests: [],
        feedback: [],
        loading: true,
        error: "",
        request: H.param("request") || "",
        filter: "ALL",
        search: "",
        sort: "rating",
        selected: new Set(),
        current: null
    };

    // RO decision — NOT the interviewer's recommendation
    const isRecommendedByRO = (f) => upper(f.applicationStatus) === "RECOMMENDED";
    const interviewerRecommends = (f) => {
        const r = upper(f.recommendation);
        return r === "RECOMMEND" || r === "RECOMMENDED" || r === "YES" || r === "STRONGLY_RECOMMEND";
    };
    const interviewerRejects = (f) => /NOT|NO_|^NO$|REJECT/.test(upper(f.recommendation));
    const canRecommend = (f) => !isRecommendedByRO(f) && !["REJECTED", "WITHDRAWN", "HIRED", "SELECTED"].includes(upper(f.applicationStatus));
    const rating = (f) => (f.rating == null || f.rating === "" ? null : H.toNumber(f.rating));

    function ratingTone(value) {
        if (value == null) return "rt-none";
        if (value / RATING_MAX >= 0.7) return "rt-good";
        if (value / RATING_MAX >= 0.5) return "rt-avg";
        return "rt-low";
    }

    function opinionPill(f) {
        if (interviewerRecommends(f)) return `<span class="status-pill st-approved"><i class="fa-solid fa-thumbs-up"></i>Interviewer recommends</span>`;
        if (interviewerRejects(f)) return `<span class="status-pill st-rejected"><i class="fa-solid fa-thumbs-down"></i>Interviewer doesn't recommend</span>`;
        if (f.recommendation) return `<span class="status-pill st-other"><i class="fa-solid fa-comment"></i>${esc(H.prettify(f.recommendation))}</span>`;
        return "";
    }

    function decisionPill(f) {
        if (isRecommendedByRO(f)) return `<span class="status-pill st-done"><i class="fa-solid fa-star"></i>Recommended</span>`;
        const s = upper(f.applicationStatus);
        if (s && s !== "INTERVIEW_SCHEDULED" && s !== "SHORTLISTED") return H.statusPill(s);
        return `<span class="status-pill st-pending"><i class="fa-solid fa-hourglass-half"></i>Awaiting decision</span>`;
    }

    function ringStyle(value) {
        const pct = value == null ? 0 : Math.max(0, Math.min(100, (value / RATING_MAX) * 100));
        return `--pct:${pct}`;
    }


    // =====================================================
    // STATS / TABS
    // =====================================================

    function renderStats() {
        const list = state.feedback;
        const rated = list.map(rating).filter(v => v != null);
        const avg = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : 0;
        H.animateCount($("stat-total"), list.length);
        $("stat-average").dataset.value = "";
        $("stat-average").textContent = rated.length ? avg.toFixed(1) : "—";
        H.animateCount($("stat-recommended"), list.filter(isRecommendedByRO).length);
        H.animateCount($("stat-pending"), list.filter(canRecommend).length);
        const r = state.requests.find(x => String(x.requestId) === String(state.request));
        $("stat-total-foot").textContent = r ? `For ${r.jobTitle || `request #${r.requestId}`}` : "Across all requests";
    }

    function tabCount(key) {
        const list = state.feedback;
        if (key === "PENDING") return list.filter(canRecommend).length;
        if (key === "RECOMMENDED") return list.filter(isRecommendedByRO).length;
        if (key === "POSITIVE") return list.filter(interviewerRecommends).length;
        return list.length;
    }

    function renderTabs() {
        $("status-filters").innerHTML = TABS.map(([key, label]) => {
            const active = state.filter === key;
            return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-status="${key}">
                ${esc(label)} <span class="count">${tabCount(key)}</span></button>`;
        }).join("");
    }

    function renderRequestOptions() {
        const select = $("request-select");
        select.innerHTML = `<option value="">All recruitment requests</option>`
            + state.requests.map(r => `<option value="${esc(r.requestId)}">#${esc(r.requestId)} · ${esc(r.jobTitle || "Job")} — ${esc(r.companyName || "Company")}</option>`).join("");
        if (state.request && !state.requests.some(r => String(r.requestId) === String(state.request))) state.request = "";
        select.value = state.request;
    }


    // =====================================================
    // LIST
    // =====================================================

    function filtered() {
        const q = state.search.toLowerCase();
        let list = [...state.feedback];
        if (state.filter === "PENDING") list = list.filter(canRecommend);
        else if (state.filter === "RECOMMENDED") list = list.filter(isRecommendedByRO);
        else if (state.filter === "POSITIVE") list = list.filter(interviewerRecommends);
        if (q) {
            list = list.filter(f => [f.candidateName, f.candidateEmail, f.jobTitle, f.interviewerName, f.comments]
                .some(v => String(v ?? "").toLowerCase().includes(q)));
        }
        const date = (f) => H.parseDate(f.updatedDate || f.createdDate)?.getTime() || 0;
        if (state.sort === "name") list.sort((a, b) => String(a.candidateName || "").localeCompare(String(b.candidateName || "")));
        else if (state.sort === "newest") list.sort((a, b) => date(b) - date(a));
        else list.sort((a, b) => (rating(b) ?? -1) - (rating(a) ?? -1));
        return list;
    }

    function skillBox(label, value) {
        if (value == null || value === "") return "";
        const numeric = Number.isFinite(Number(value));
        return `<div class="fb-skill"><span>${esc(label)}</span><strong>${esc(numeric ? `${value}/${RATING_MAX}` : value)}</strong></div>`;
    }

    function card(f) {
        const id = String(f.feedbackId);
        const r = rating(f);
        const selectable = canRecommend(f);
        const checked = state.selected.has(id);
        return `
            <article class="fb-card ${isRecommendedByRO(f) ? "is-recommended" : ""} ${checked ? "is-selected" : ""}">
                <div class="fb-head">
                    ${selectable ? `<label class="fb-check" title="Select for batch recommendation">
                        <input type="checkbox" class="fb-select" value="${esc(id)}" ${checked ? "checked" : ""} aria-label="Select ${esc(f.candidateName)}">
                    </label>` : ""}
                    <span class="avatar ${H.avatarVariant(f.candidateEmail || f.candidateName)}">${esc(H.initialsFrom(f.candidateName, "C"))}</span>
                    <div class="fb-who">
                        <strong>${esc(f.candidateName || "Candidate")}</strong>
                        <span>${esc(f.jobTitle || "Position")}</span>
                    </div>
                    <div class="rating-ring ${ratingTone(r)}" style="${ringStyle(r)}" title="Rating ${r ?? "—"} / ${RATING_MAX}">
                        <strong>${r ?? "—"}</strong><small>/${RATING_MAX}</small>
                    </div>
                </div>

                <div class="badge-row">${opinionPill(f)}${decisionPill(f)}</div>

                <div class="fb-skills">
                    ${skillBox("Technical", f.technicalSkills)}
                    ${skillBox("Communication", f.communicationSkills)}
                </div>

                <p class="fb-comment">${f.comments ? `“${esc(f.comments)}”` : `<span class="muted">No comments from the interviewer.</span>`}</p>

                <div class="fb-foot">
                    <span class="fb-by"><i class="fa-solid fa-user-tie"></i> ${esc(f.interviewerName || "Interviewer")}
                        ${f.createdDate ? `· ${esc(H.formatDay(f.updatedDate || f.createdDate))}` : ""}</span>
                    <div class="row-actions">
                        <button class="icon-act" type="button" data-view="${esc(id)}" title="View feedback" aria-label="View feedback for ${esc(f.candidateName)}"><i class="fa-regular fa-eye"></i></button>
                        ${selectable ? `<button class="btn btn-primary btn-sm" type="button" data-recommend="${esc(id)}"><i class="fa-solid fa-star"></i> Recommend</button>` : ""}
                    </div>
                </div>
            </article>`;
    }

    function renderList() {
        const grid = $("feedback-grid");
        if (state.loading) {
            grid.innerHTML = Array.from({ length: 4 }, () => `<div class="fb-card">${H.skeleton(2)}</div>`).join("");
            renderBulk();
            return;
        }
        if (state.error && !state.feedback.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load interview feedback", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            renderBulk();
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.feedback.length > 0;
            grid.innerHTML = H.emptyState("fa-regular fa-comments",
                any ? "No feedback matches" : "No interview feedback yet",
                any ? "Try another filter or search term."
                    : state.request ? "Interviewers haven't submitted feedback for this request yet."
                                    : "Feedback appears here after interviewers complete their interviews.");
        } else {
            grid.innerHTML = list.map(card).join("");
        }
        renderBulk();
    }

    function renderBulk() {
        const selectable = filtered().filter(canRecommend).map(f => String(f.feedbackId));
        // Drop selections that are no longer selectable
        [...state.selected].forEach(id => {
            const f = state.feedback.find(x => String(x.feedbackId) === id);
            if (!f || !canRecommend(f)) state.selected.delete(id);
        });
        const n = state.selected.size;
        $("bulk-bar").hidden = state.loading || (!selectable.length && !n);
        $("bulk-count").textContent = n ? `${n} selected` : "None selected";
        $("bulk-recommend").disabled = n === 0;
        $("bulk-recommend").innerHTML = `<i class="fa-solid fa-star"></i> Recommend selected${n ? ` (${n})` : ""}`;
        const all = $("select-all");
        const chosen = selectable.filter(id => state.selected.has(id)).length;
        all.checked = selectable.length > 0 && chosen === selectable.length;
        all.indeterminate = chosen > 0 && chosen < selectable.length;
        all.disabled = !selectable.length;
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }


    // =====================================================
    // DETAILS
    // =====================================================

    function renderDetails(f) {
        const r = rating(f);
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(f.candidateEmail || f.candidateName)}">${esc(H.initialsFrom(f.candidateName, "C"))}</span>
            <div>
                <span class="kicker">Feedback #${esc(f.feedbackId)} · Interview #${esc(f.interviewId ?? "—")}</span>
                <h2 id="details-title">${esc(f.candidateName || "Candidate")}</h2>
                <div class="badge-row">${opinionPill(f)}${decisionPill(f)}</div>
            </div>`;

        $("details-body").innerHTML = `
            <div class="fb-score">
                <div class="rating-ring rating-ring-lg ${ratingTone(r)}" style="${ringStyle(r)}">
                    <strong>${r ?? "—"}</strong><small>/${RATING_MAX}</small>
                </div>
                <div>
                    <strong>${r == null ? "No rating" : r / RATING_MAX >= 0.7 ? "Strong performance" : r / RATING_MAX >= 0.5 ? "Average performance" : "Below expectations"}</strong>
                    <span>Rated by ${esc(f.interviewerName || "the interviewer")}${f.createdDate ? ` on ${esc(H.formatDay(f.createdDate))}` : ""}</span>
                </div>
            </div>

            <div class="section-label mt">Assessment</div>
            <div class="info-grid">
                <div class="info"><span>Technical skills</span><strong>${esc(f.technicalSkills ?? "—")}</strong></div>
                <div class="info"><span>Communication skills</span><strong>${esc(f.communicationSkills ?? "—")}</strong></div>
                <div class="info"><span>Interviewer recommendation</span><strong>${esc(H.prettify(f.recommendation) || "—")}</strong></div>
                <div class="info"><span>Application status</span><strong>${esc(H.statusLabel(f.applicationStatus) || "—")}</strong></div>
            </div>

            <div class="section-label mt">Comments</div>
            <div class="text-block ${f.comments ? "" : "is-empty"}">${esc(f.comments || "No comments from the interviewer.")}</div>

            <div class="section-label mt">Candidate</div>
            <div class="info-grid">
                <div class="info"><span>Email</span><strong>${f.candidateEmail ? `<a href="mailto:${esc(f.candidateEmail)}">${esc(f.candidateEmail)}</a>` : "—"}</strong></div>
                <div class="info"><span>Position</span><strong>${esc(f.jobTitle || "—")}</strong></div>
                ${f.updatedDate && f.updatedDate !== f.createdDate ? `<div class="info info-full"><span>Last updated</span><strong>${esc(H.formatDateTime(f.updatedDate))}</strong></div>` : ""}
            </div>
            ${isRecommendedByRO(f) ? `<div class="details-note"><i class="fa-solid fa-circle-check"></i>
                <span>You have already recommended this candidate to the employer.</span></div>` : ""}`;

        $("details-actions").innerHTML = `
            <span class="foot-spacer"></span>
            <button class="btn btn-light" type="button" data-close-details>Close</button>
            ${canRecommend(f) ? `<button class="btn btn-primary" type="button" data-recommend="${esc(f.feedbackId)}"><i class="fa-solid fa-star"></i> Recommend to employer</button>` : ""}`;
    }

    function openDetails(id) {
        const f = state.feedback.find(x => String(x.feedbackId) === String(id));
        if (!f) return false;
        state.current = f;
        renderDetails(f);
        H.openLayer("details-modal");
        H.setParam("view", id);
        return true;
    }

    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });


    // =====================================================
    // RECOMMEND
    // =====================================================

    // Feedback gives interviewId → the interview gives applicationId
    async function applicationIdFor(f) {
        const interview = await H.api(`/recruitment-officer/interviews/${encodeURIComponent(f.interviewId)}`);
        if (!interview?.applicationId) throw new Error(`Application ID could not be found for ${f.candidateName || `interview #${f.interviewId}`}.`);
        return interview.applicationId;
    }

    function markRecommended(ids) {
        state.feedback.forEach(f => {
            if (ids.includes(String(f.feedbackId))) f.applicationStatus = "RECOMMENDED";
        });
        ids.forEach(id => state.selected.delete(id));
    }

    async function recommendOne(id, button) {
        const f = state.feedback.find(x => String(x.feedbackId) === String(id));
        if (!f) { H.toast("Feedback not found.", "error"); return; }
        if (isRecommendedByRO(f)) { H.toast("This candidate is already recommended.", "info"); return; }

        const ok = await H.confirmDialog({
            title: "Recommend this candidate?",
            message: `${f.candidateName || "This candidate"} will be recommended to the employer for ${f.jobTitle || "this role"}.`
                + (interviewerRejects(f) ? " Note: the interviewer did not recommend this candidate." : ""),
            confirmText: "Recommend",
            tone: "primary",
            icon: "fa-star"
        });
        if (!ok) return;

        H.setLoading(button, true, "Recommending…");
        try {
            const applicationId = await applicationIdFor(f);
            await H.api(`/recruitment-officers/applications/${encodeURIComponent(applicationId)}/recommend`, { method: "PUT" });
            markRecommended([String(f.feedbackId)]);
            H.toast(`${f.candidateName || "Candidate"} recommended to the employer.`);
            if (state.current && String(state.current.feedbackId) === String(f.feedbackId)) renderDetails(f);
            renderAll();
            loadFeedback(false);
        } catch (error) {
            H.showError(error, "Failed to recommend candidate.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    async function recommendSelected(button) {
        const chosen = [...state.selected]
            .map(id => state.feedback.find(f => String(f.feedbackId) === id))
            .filter(f => f && canRecommend(f));
        if (!chosen.length) { H.toast("Please select at least one candidate.", "info"); return; }

        const ok = await H.confirmDialog({
            title: `Recommend ${H.plural(chosen.length, "candidate")}?`,
            message: chosen.map(f => f.candidateName || `Interview #${f.interviewId}`).slice(0, 6).join(", ")
                + (chosen.length > 6 ? ` and ${chosen.length - 6} more` : "")
                + " will be recommended to their employers.",
            confirmText: "Recommend selected",
            tone: "primary",
            icon: "fa-star"
        });
        if (!ok) return;

        H.setLoading(button, true, "Recommending…");
        try {
            const ids = [];
            for (const f of chosen) ids.push(await applicationIdFor(f));
            const applicationIds = [...new Set(ids)];
            if (!applicationIds.length) throw new Error("No valid applications found.");
            await H.api("/recruitment-officers/applications/recommend", { method: "POST", body: { applicationIds } });
            markRecommended(chosen.map(f => String(f.feedbackId)));
            H.toast(`${H.plural(applicationIds.length, "candidate")} recommended successfully.`);
            renderAll();
            loadFeedback(false);
        } catch (error) {
            H.showError(error, "Failed to recommend selected candidates.");
        } finally {
            H.setLoading(button, false);
            renderBulk();
        }
    }


    // =====================================================
    // LOAD
    // =====================================================

    let loadToken = 0;

    async function loadFeedback(showSkeleton = true) {
        const my = ++loadToken;
        if (showSkeleton) { state.loading = true; renderList(); }
        try {
            const targets = state.request
                ? state.requests.filter(r => String(r.requestId) === String(state.request))
                : state.requests;
            const lists = await Promise.all(targets.map(async r => {
                try {
                    return H.toList(await H.api(`/recruitment-officers/recruitment-requests/${encodeURIComponent(r.requestId)}/feedback`));
                } catch (error) {
                    if (error.message === "Session expired" || state.request) throw error;
                    console.warn("Feedback failed for request", r.requestId, error);
                    return [];
                }
            }));
            if (my !== loadToken) return;
            // Remove duplicate feedback IDs
            const unique = new Map();
            lists.flat().forEach(f => unique.set(String(f.feedbackId), f));
            state.feedback = [...unique.values()];
            state.error = "";
        } catch (error) {
            if (my !== loadToken) return;
            state.feedback = [];
            state.error = error.message || "Please try again.";
            H.showError(error, "Failed to load interview feedback.");
        }
        state.loading = false;
        renderAll();
    }

    async function load() {
        state.loading = true;
        renderList();
        try {
            state.requests = await H.loadRequests();
        } catch (error) {
            state.loading = false;
            state.error = error.message || "Please try again.";
            H.showError(error, "Failed to load recruitment requests.");
            renderAll();
            return;
        }
        renderRequestOptions();
        await loadFeedback();
    }


    // =====================================================
    // EVENTS
    // =====================================================

    $("status-filters").addEventListener("click", e => {
        const btn = e.target.closest("[data-status]");
        if (!btn) return;
        state.filter = btn.dataset.status;
        renderTabs();
        renderList();
    });

    $("request-select").addEventListener("change", e => {
        state.request = e.target.value;
        state.selected.clear();
        H.setParam("request", state.request || null);
        loadFeedback();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await load();
        H.setLoading(btn, false);
    });

    $("feedback-grid").addEventListener("change", e => {
        const box = e.target.closest(".fb-select");
        if (!box) return;
        if (box.checked) state.selected.add(box.value); else state.selected.delete(box.value);
        box.closest(".fb-card")?.classList.toggle("is-selected", box.checked);
        renderBulk();
    });

    $("select-all").addEventListener("change", e => {
        const ids = filtered().filter(canRecommend).map(f => String(f.feedbackId));
        ids.forEach(id => (e.target.checked ? state.selected.add(id) : state.selected.delete(id)));
        renderList();
    });

    $("bulk-recommend").addEventListener("click", e => recommendSelected(e.currentTarget));

    function handleClick(e) {
        if (e.target.closest("[data-retry]")) { load(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const view = e.target.closest("[data-view]");
        if (view) { openDetails(view.dataset.view); return; }
        const rec = e.target.closest("[data-recommend]");
        if (rec) recommendOne(rec.dataset.recommend, rec);
    }
    $("feedback-grid").addEventListener("click", handleClick);
    $("details-actions").addEventListener("click", handleClick);


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const view = H.param("view");
        if (view && !openDetails(view)) H.setParam("view", null);
    })();
})();