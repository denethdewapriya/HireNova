/* =====================================================
   HIRENOVA — RECOMMENDED CANDIDATES
   Endpoints are unchanged:
     GET /api/employers/recommended-candidates
     GET /api/employers/recommended-candidates/{applicationId}
     PUT /api/employers/recommended-candidates/{applicationId}/hire
     PUT /api/employers/recommended-candidates/{applicationId}/reject
     GET /api/employers/dashboard
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, prettify, toNumber } = H;

    const state = {
        candidates: [],
        loaded: false,
        loadError: "",
        query: "",
        job: "",
        sort: "rating",
        busy: new Set()
    };


    // =====================================================
    // HELPERS
    // =====================================================

    const getId = (c) => c?.applicationId ?? c?.id;
    const fullName = (c) => `${c?.firstName || ""} ${c?.lastName || ""}`.trim() || "Candidate";
    const hasRating = (c) => c?.interviewRating != null && c.interviewRating !== "" && Number.isFinite(Number(c.interviewRating));
    const ratingOf = (c) => (hasRating(c) ? Math.max(0, Math.min(5, Number(c.interviewRating))) : null);

    function initials(c) {
        const text = `${(c?.firstName || "").charAt(0)}${(c?.lastName || "").charAt(0)}`;
        return (text || "C").toUpperCase();
    }

    function stars(rating) {
        if (rating == null) return `<span class="stars is-empty">${'<i class="fa-regular fa-star"></i>'.repeat(5)}</span>`;
        let html = "";
        for (let i = 1; i <= 5; i++) {
            if (rating >= i) html += `<i class="fa-solid fa-star"></i>`;
            else if (rating >= i - 0.5) html += `<i class="fa-solid fa-star-half-stroke"></i>`;
            else html += `<i class="fa-regular fa-star"></i>`;
        }
        return `<span class="stars" aria-label="${rating} out of 5">${html}</span>`;
    }

    function skillList(text) {
        return String(text || "").split(/[,;|\n]/).map(s => s.trim()).filter(Boolean);
    }

    function recommendationTone(text) {
        const t = String(text || "").toUpperCase();
        if (/(STRONG|HIGHLY|HIRE|RECOMMEND)/.test(t) && !/NOT/.test(t)) return "tone-green";
        if (/(NOT|REJECT|NO\b)/.test(t)) return "tone-red";
        if (t) return "tone-amber";
        return "";
    }

    function findCandidate(id) {
        return state.candidates.find(c => String(getId(c)) === String(id));
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function loadCandidates() {
        if (!state.loaded) $("candidate-grid").innerHTML = skeletonCards(4);

        try {
            state.candidates = toList(await api("/employers/recommended-candidates"));
            state.loadError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Recommended candidates error:", error);
            state.loadError = error.message || "Unable to load recommended candidates.";
        }

        state.loaded = true;
        H.setNavCandidateBadge(state.candidates.length);
        renderStats();
        renderJobFilter();
        renderList();
    }

    function skeletonCards(n) {
        return Array.from({ length: n }, () => `
            <div class="cand-card is-skeleton">
                <div class="skel"><div class="skel-circle"></div>
                    <div class="skel-lines"><div class="skel-line w60"></div><div class="skel-line w40"></div></div></div>
                <div class="skel-line" style="height:40px"></div>
            </div>`).join("");
    }


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const rated = state.candidates.filter(hasRating);
        const avg = rated.length ? rated.reduce((s, c) => s + ratingOf(c), 0) / rated.length : null;

        H.animateCount($("stat-count"), state.candidates.length);
        H.animateCount($("stat-rated"), rated.length);
        H.animateCount($("stat-cv"), state.candidates.filter(c => Boolean(c.cvAvailable)).length);
        $("stat-average").textContent = avg == null ? "—" : avg.toFixed(1);
    }

    function renderJobFilter() {
        const select = $("job-filter");
        const jobs = [...new Set(state.candidates.map(c => c.jobTitle).filter(Boolean))].sort();
        if (state.job && !jobs.includes(state.job)) state.job = "";
        select.innerHTML = `<option value="">All positions</option>` +
            jobs.map(j => `<option value="${esc(j)}"${j === state.job ? " selected" : ""}>${esc(j)}</option>`).join("");
        select.hidden = jobs.length < 2;
    }

    function visibleCandidates() {
        const q = state.query.trim().toLowerCase();
        const list = state.candidates.filter(c => {
            if (state.job && c.jobTitle !== state.job) return false;
            if (!q) return true;
            return [c.firstName, c.lastName, c.email, c.jobTitle, c.technicalSkills, c.communicationSkills, c.interviewerRecommendation]
                .join(" ").toLowerCase().includes(q);
        });

        list.sort((a, b) => {
            if (state.sort === "name") return fullName(a).localeCompare(fullName(b));
            if (state.sort === "job") return String(a.jobTitle || "").localeCompare(String(b.jobTitle || "")) || fullName(a).localeCompare(fullName(b));
            return (ratingOf(b) ?? -1) - (ratingOf(a) ?? -1);
        });
        return list;
    }

    function renderList() {
        const grid = $("candidate-grid");

        if (state.loadError && !state.candidates.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load candidates", state.loadError,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry"><i class="fa-solid fa-rotate-right"></i> Try again</button>`);
            return;
        }

        if (!state.candidates.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-user-clock", "No candidates waiting for you",
                "When your Recruitment Officer recommends candidates after interviews, they'll appear here.",
                `<a class="btn btn-light btn-sm" href="recruitment-requests.html"><i class="fa-solid fa-briefcase"></i> View recruitment requests</a>`);
            return;
        }

        const list = visibleCandidates();
        if (!list.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-filter-circle-xmark", "No matching candidates",
                "Try a different search or position.",
                `<button class="btn btn-light btn-sm" type="button" data-action="clear-filters">Clear filters</button>`);
            return;
        }

        grid.innerHTML = list.map((c, i) => renderCard(c, i)).join("");
    }

    function renderCard(c, index) {
        const id = getId(c);
        const name = fullName(c);
        const rating = ratingOf(c);
        const skills = skillList(c.technicalSkills);
        const shown = skills.slice(0, 4);
        const extra = skills.length - shown.length;
        const busy = state.busy.has(String(id));
        const idAttr = `data-id="${esc(id ?? "")}"`;
        const disabled = id == null || busy ? "disabled" : "";
        const recTone = recommendationTone(c.interviewerRecommendation);

        return `
            <article class="cand-card">
                <div class="cand-top">
                    <span class="avatar v${(index % 4) + 1}">${esc(initials(c))}</span>
                    <div class="person-text">
                        <strong title="${esc(name)}">${esc(name)}</strong>
                        <span title="${esc(c.email || "")}">${esc(c.email || "No email")}</span>
                    </div>
                    <div class="cand-score ${rating == null ? "is-empty" : ""}">
                        <strong>${rating == null ? "—" : esc(rating)}</strong>
                        ${stars(rating)}
                    </div>
                </div>

                <div class="cand-job">
                    <i class="fa-solid fa-briefcase"></i>
                    <span title="${esc(c.jobTitle || "")}">${esc(c.jobTitle || "Recruitment position")}</span>
                    ${c.requestId != null ? `<small>Request #${esc(c.requestId)}</small>` : ""}
                </div>

                <div class="cand-rec">
                    <small>Interviewer recommendation</small>
                    <p class="${recTone ? "has-tone" : ""}">
                        ${recTone ? `<span class="rec-dot ${recTone}"></span>` : ""}${esc(c.interviewerRecommendation || "No recommendation notes")}
                    </p>
                </div>

                <div class="chips">
                    ${shown.map(s => `<span class="chip" title="${esc(s)}">${esc(s)}</span>`).join("") || `<span class="chip chip-more">Skills not provided</span>`}
                    ${extra > 0 ? `<span class="chip chip-more">+${extra}</span>` : ""}
                </div>

                <div class="cand-foot">
                    <span class="cv-pill ${c.cvAvailable ? "is-yes" : ""}">
                        <i class="fa-solid ${c.cvAvailable ? "fa-file-circle-check" : "fa-file-circle-xmark"}"></i>
                        ${c.cvAvailable ? "CV available" : "No CV"}
                    </span>
                    <div class="cand-actions">
                        <button class="btn btn-light btn-sm" type="button" data-action="view" ${idAttr} ${id == null ? "disabled" : ""}>Details</button>
                        <button class="btn btn-danger-soft btn-sm" type="button" data-action="reject" ${idAttr} ${disabled} aria-label="Reject ${esc(name)}">
                            <i class="fa-solid fa-xmark"></i><span class="hide-sm">Reject</span>
                        </button>
                        <button class="btn btn-success btn-sm" type="button" data-action="hire" ${idAttr} ${disabled} aria-label="Hire ${esc(name)}">
                            <i class="fa-solid fa-check"></i><span class="hide-sm">Hire</span>
                        </button>
                    </div>
                </div>
            </article>`;
    }


    // =====================================================
    // DETAILS
    // =====================================================

    const detailsModal = $("details-modal");

    function renderDetailsHeader(c) {
        const rating = ratingOf(c);
        $("details-avatar").textContent = initials(c);
        $("details-name").textContent = fullName(c);
        $("details-email").textContent = c.email || "";
        $("details-job").textContent = c.jobTitle || "Candidate";
        $("details-score").hidden = rating == null;
        $("details-score-value").textContent = rating ?? "—";
    }

    async function openDetails(id) {
        if (id == null || id === "") { H.toast("Application ID not found.", "error"); return; }

        const cached = findCandidate(id) || { applicationId: id };
        renderDetailsHeader(cached);
        renderDetailsBody(cached, true);
        renderDetailsActions(id);
        H.openLayer(detailsModal);

        try {
            const full = await api(`/employers/recommended-candidates/${encodeURIComponent(id)}`);
            if (!detailsModal.classList.contains("is-open")) return;
            const merged = { ...cached, ...(full || {}) };
            renderDetailsHeader(merged);
            renderDetailsBody(merged, false);
        } catch (error) {
            if (!findCandidate(id)) {
                H.closeLayer(detailsModal);
                H.showError(error, "Unable to load candidate details.");
            } else {
                renderDetailsBody(cached, false);
                H.showError(error, "Showing summary only — couldn't load full details.");
            }
        }
    }

    function renderDetailsBody(c, loading) {
        const rating = ratingOf(c);
        const cell = (label, value, full = false) =>
            `<div class="info ${full ? "info-full" : ""}"><span>${label}</span><strong>${value}</strong></div>`;
        const tech = skillList(c.technicalSkills);

        $("details-body").innerHTML = `
            ${loading ? `<div class="loading-bar"></div>` : ""}

            <h4 class="section-label">Candidate</h4>
            <div class="info-grid">
                ${cell("Candidate ID", esc(c.candidateId ?? "—"))}
                ${cell("Application ID", esc(getId(c) ?? "—"))}
                ${cell("Contact number", c.contactNumber ? `<a href="tel:${esc(c.contactNumber)}">${esc(c.contactNumber)}</a>` : "—")}
                ${cell("Email", c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : "—")}
                ${cell("NIC", esc(c.nic || "—"))}
                ${cell("CV", c.cvAvailable ? `<span class="cv-pill is-yes"><i class="fa-solid fa-file-circle-check"></i> Available</span>` : "Not available")}
                ${cell("Recruitment request", esc(c.requestId != null ? `#${c.requestId}` : "—"))}
                ${cell("Application status", `<span class="status-pill st-other">${esc(prettify(c.applicationStatus || "RECOMMENDED"))}</span>`)}
            </div>

            <h4 class="section-label mt">Interview feedback</h4>
            <div class="feedback-card">
                <div class="feedback-score">
                    <strong>${rating == null ? "—" : esc(rating)}</strong>
                    ${stars(rating)}
                    <small>${rating == null ? "Not rated" : "Interview rating"}</small>
                </div>
                <div class="feedback-rec">
                    <small>Interviewer recommendation</small>
                    <p>${esc(c.interviewerRecommendation || "—")}</p>
                </div>
            </div>

            <div class="info-grid" style="margin-top:10px">
                ${cell("Technical skills", tech.length ? `<span class="chips">${tech.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</span>` : "—", true)}
                ${cell("Communication skills", `<span class="text-long">${esc(c.communicationSkills || "—")}</span>`, true)}
                ${cell("Interview comments", `<span class="text-long">${esc(c.interviewComments || "—")}</span>`, true)}
            </div>`;
    }

    function renderDetailsActions(id) {
        const idAttr = `data-id="${esc(id)}"`;
        $("details-actions").innerHTML = `
            <button class="btn btn-light" type="button" data-close-details>Close</button>
            <span class="foot-spacer"></span>
            <button class="btn btn-danger-soft" type="button" data-action="reject" ${idAttr}><i class="fa-solid fa-xmark"></i> Reject</button>
            <button class="btn btn-success" type="button" data-action="hire" ${idAttr}><i class="fa-solid fa-check"></i> Hire candidate</button>`;
    }


    // =====================================================
    // HIRE / REJECT
    // PUT /api/employers/recommended-candidates/{id}/hire|reject
    // =====================================================

    async function decide(id, decision) {
        if (id == null || id === "") { H.toast("Application ID not found.", "error"); return; }
        if (state.busy.has(String(id))) return;

        const c = findCandidate(id);
        const name = c ? fullName(c) : "this candidate";
        const job = c?.jobTitle ? ` for ${c.jobTitle}` : "";
        const hiring = decision === "hire";

        const ok = await H.confirmDialog(hiring ? {
            title: `Hire ${name}?`,
            message: `${name} will be marked as hired${job}. HireNova will be notified to continue the process.`,
            confirmText: "Yes, hire",
            tone: "success"
        } : {
            title: `Reject ${name}?`,
            message: `${name} will be rejected${job}. This can't be undone from here.`,
            confirmText: "Reject candidate",
            icon: "fa-user-xmark"
        });
        if (!ok) return;

        state.busy.add(String(id));
        renderList();
        const modalButton = $("details-actions").querySelector(`[data-action="${decision}"]`);
        H.setLoading(modalButton, true, hiring ? "Hiring…" : "Rejecting…");

        try {
            await api(`/employers/recommended-candidates/${encodeURIComponent(id)}/${decision}`, { method: "PUT" });
            H.closeLayer(detailsModal);
            H.toast(hiring ? `${name} hired successfully. 🎉` : `${name} rejected.`);
            state.busy.delete(String(id));
            await loadCandidates();
        } catch (error) {
            state.busy.delete(String(id));
            H.showError(error, hiring ? "Unable to hire candidate." : "Unable to reject candidate.");
            renderList();
        } finally {
            H.setLoading(modalButton, false);
        }
    }


    // =====================================================
    // EVENTS
    // =====================================================

    function handleAction(event) {
        if (event.target.closest("[data-close-details]")) { H.closeLayer(detailsModal); return; }
        const button = event.target.closest("[data-action]");
        if (!button || button.disabled) return;
        const { action, id } = button.dataset;
        if (action === "view") openDetails(id);
        if (action === "hire") decide(id, "hire");
        if (action === "reject") decide(id, "reject");
        if (action === "retry") loadCandidates();
        if (action === "clear-filters") {
            state.query = ""; state.job = "";
            $("search-input").value = ""; $("job-filter").value = "";
            renderList();
        }
    }

    $("candidate-grid").addEventListener("click", handleAction);
    $("details-actions").addEventListener("click", handleAction);

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.query = e.target.value; renderList(); }, 150);
    });
    $("job-filter").addEventListener("change", e => { state.job = e.target.value; renderList(); });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    H.loadDashboard();
    loadCandidates().then(() => {
        // Deep link from the dashboard: ?view={applicationId}
        const params = new URLSearchParams(window.location.search);
        const viewId = params.get("view") || params.get("id");
        if (viewId) {
            history.replaceState(null, "", window.location.pathname);
            openDetails(viewId);
        }
    });
});
