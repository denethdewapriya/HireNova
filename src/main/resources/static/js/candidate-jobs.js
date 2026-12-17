/* =====================================================
   HIRENOVA — CANDIDATE JOBS
   Endpoints (unchanged):
     GET  /api/candidates/jobs
     POST /api/candidates/applications   { requestId, coverLetter }
     GET  /api/candidates/applications   (to mark jobs already applied to)
     GET  /api/candidates/cv             (CV reminder in the apply form)
     GET  /api/industries/active         (industry names)
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, prettify, toNumber } = H;

    const state = {
        jobs: [],
        loaded: false,
        loadError: "",
        profile: null,
        applied: new Map(),        // requestId → applicationId
        industry: "all",
        type: "",
        query: "",
        sort: "match",
        hideApplied: false,
        cv: undefined,             // undefined = not checked, null = none
        applyJob: null
    };


    // =====================================================
    // HELPERS
    // =====================================================

    const jobId = (j) => j?.requestId ?? j?.id;
    const findJob = (id) => state.jobs.find(j => String(jobId(j)) === String(id));
    const isApplied = (j) => state.applied.has(String(jobId(j)));
    const score = (j) => H.matchScore(j.requiredSkills, state.profile?.skills);
    const myIndustryKey = () => (state.profile?.industryId != null ? `id:${state.profile.industryId}` : null);

    function skillChips(text, limit) {
        const skills = H.parseSkills(text);
        if (!skills.length) return `<span class="chip chip-more">Skills not specified</span>`;
        const mine = H.parseSkills(state.profile?.skills).map(s => s.toLowerCase());
        const isMatch = (s) => mine.some(m => m === s.toLowerCase() || (m.length > 2 && (m.includes(s.toLowerCase()) || s.toLowerCase().includes(m))));
        const shown = limit ? skills.slice(0, limit) : skills;
        const extra = skills.length - shown.length;
        return shown.map(s => `<span class="chip ${isMatch(s) ? "is-match" : ""}" title="${esc(s)}">${isMatch(s) ? `<i class="fa-solid fa-check"></i> ` : ""}${esc(s)}</span>`).join("")
            + (extra > 0 ? `<span class="chip chip-more">+${extra}</span>` : "");
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function loadJobs() {
        if (!state.loaded) $("jobs-grid").innerHTML = skeletonCards(6);
        try {
            const [jobs] = await Promise.all([api("/candidates/jobs"), H.loadIndustries()]);
            state.jobs = toList(jobs);
            state.loadError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Jobs error:", error);
            state.loadError = error.message || "Unable to load jobs.";
        }
        state.loaded = true;
    }

    async function loadApplied() {
        try {
            const apps = toList(await api("/candidates/applications"));
            state.applied = new Map(apps
                .filter(a => H.appStatus(a) !== "WITHDRAWN")
                .map(a => [String(a.requestId), a.applicationId]));
        } catch (error) {
            console.warn("Couldn't load applications:", error.message);
        }
    }

    async function loadCV() {
        if (state.cv !== undefined) return state.cv;
        try {
            const cv = await api("/candidates/cv");
            state.cv = cv && typeof cv === "object" && (cv.cvId || cv.fileName || cv.fileUrl) ? cv : null;
        } catch {
            state.cv = null;
        }
        return state.cv;
    }

    function skeletonCards(n) {
        return Array.from({ length: n }, () => `
            <div class="job-card is-skeleton">
                <div class="skel" style="padding:0"><div class="skel-circle"></div>
                    <div class="skel-lines"><div class="skel-line w60"></div><div class="skel-line w40"></div></div></div>
                <div class="skel-line" style="height:36px;border-radius:10px"></div>
                <div class="skel-line w40"></div>
            </div>`).join("");
    }


    // =====================================================
    // INDUSTRY TABS + FILTERS
    // =====================================================

    function industryGroups() {
        const groups = new Map();
        state.jobs.forEach(j => {
            const key = H.industryKey(j);
            const g = groups.get(key) || { key, name: H.industryName(j) || "Other", count: 0 };
            g.count++;
            groups.set(key, g);
        });
        const mine = myIndustryKey();
        return [...groups.values()].sort((a, b) =>
            Number(b.key === mine) - Number(a.key === mine) || b.count - a.count || a.name.localeCompare(b.name));
    }

    function renderIndustryTabs() {
        const groups = industryGroups();
        const container = $("industry-tabs");
        if (!state.jobs.length) { container.hidden = true; return; }
        container.hidden = false;

        if (state.industry !== "all" && !groups.some(g => g.key === state.industry)) state.industry = "all";
        const mine = myIndustryKey();

        const tab = (key, label, count, icon, extra = "") => `
            <button type="button" class="industry-tab ${state.industry === key ? "is-active" : ""}" data-industry="${esc(key)}"
                    role="tab" aria-selected="${state.industry === key}">
                <i class="fa-solid ${icon}"></i>${esc(label)}${extra}<span class="count">${count}</span>
            </button>`;

        container.innerHTML =
            tab("all", "All industries", state.jobs.length, "fa-layer-group") +
            groups.map(g => tab(g.key, g.name, g.count, "fa-industry", g.key === mine ? ` <span class="mine">• Yours</span>` : "")).join("");

        // Intro line
        if (groups.length === 1) {
            $("jobs-intro").textContent = `Showing open roles in ${groups[0].name}${groups[0].key === mine ? ", your industry" : ""}.`;
        } else if (groups.length > 1) {
            $("jobs-intro").textContent = `${H.plural(state.jobs.length, "open role")} across ${groups.length} industries. Pick an industry to narrow down.`;
        }
    }

    function renderTypeFilter() {
        const types = [...new Set(state.jobs.map(j => j.employmentType).filter(Boolean))].sort();
        const select = $("type-filter");
        if (state.type && !types.includes(state.type)) state.type = "";
        select.innerHTML = `<option value="">All job types</option>` +
            types.map(t => `<option value="${esc(t)}"${t === state.type ? " selected" : ""}>${esc(prettify(t))}</option>`).join("");
        select.hidden = types.length < 2;
    }

    function visibleJobs() {
        const q = state.query.trim().toLowerCase();
        const list = state.jobs.filter(j => {
            if (state.industry !== "all" && H.industryKey(j) !== state.industry) return false;
            if (state.type && j.employmentType !== state.type) return false;
            if (state.hideApplied && isApplied(j)) return false;
            if (!q) return true;
            return [j.jobTitle, j.jobDescription, j.requiredSkills, j.experienceRequired, j.employmentType, j.location, j.salaryRange, H.industryName(j)]
                .filter(Boolean).join(" ").toLowerCase().includes(q);
        });

        const deadlineDays = (j) => H.deadlineInfo(j.applicationDeadline).days;
        list.sort((a, b) => {
            // Closed and already-applied jobs sink to the bottom
            const rank = (j) => (H.deadlineInfo(j.applicationDeadline).closed ? 2 : 0) + (isApplied(j) ? 1 : 0);
            const r = rank(a) - rank(b);
            if (r) return r;
            if (state.sort === "premium") return Number(Boolean(b.premium)) - Number(Boolean(a.premium)) || toNumber(jobId(b)) - toNumber(jobId(a));
            if (state.sort === "deadline") return (deadlineDays(a) ?? Infinity) - (deadlineDays(b) ?? Infinity);
            if (state.sort === "newest") return toNumber(jobId(b)) - toNumber(jobId(a));
            return (score(b) ?? -1) - (score(a) ?? -1) || Number(Boolean(b.premium)) - Number(Boolean(a.premium)) || toNumber(jobId(b)) - toNumber(jobId(a));
        });
        return list;
    }


    // =====================================================
    // RENDER LIST
    // =====================================================

    function renderList() {
        const grid = $("jobs-grid");

        if (state.loadError && !state.jobs.length) {
            $("result-count").textContent = "";
            grid.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load jobs", state.loadError,
                `<button class="btn btn-light btn-sm" type="button" data-action="retry"><i class="fa-solid fa-rotate-right"></i> Try again</button>`);
            return;
        }

        if (!state.jobs.length) {
            $("result-count").textContent = "No open roles";
            grid.innerHTML = H.emptyState("fa-regular fa-folder-open", "No open roles right now",
                "Employers in your industry haven't posted approved roles yet. Check back soon.");
            return;
        }

        const list = visibleJobs();
        const appliedCount = list.filter(isApplied).length;
        $("result-count").innerHTML = `Showing <strong>${list.length}</strong> of ${H.plural(state.jobs.length, "job")}` +
            (appliedCount ? ` · ${appliedCount} applied` : "");

        if (!list.length) {
            grid.innerHTML = H.emptyState("fa-solid fa-filter-circle-xmark", "No matching jobs",
                "Try another industry, job type or search term.",
                `<button class="btn btn-light btn-sm" type="button" data-action="clear-filters">Clear filters</button>`);
            return;
        }

        grid.innerHTML = list.map(renderCard).join("");
    }

    function renderCard(j) {
        const id = jobId(j);
        const title = j.jobTitle || "Untitled role";
        const industry = H.industryName(j);
        const deadline = H.deadlineInfo(j.applicationDeadline);
        const applied = isApplied(j);
        const idAttr = `data-id="${esc(id)}"`;

        let applyButton;
        if (applied) {
            applyButton = `<a class="btn btn-soft btn-sm" href="candidate-applications.html?view=${encodeURIComponent(state.applied.get(String(id)) ?? "")}"><i class="fa-solid fa-circle-check"></i> Applied</a>`;
        } else if (deadline.closed) {
            applyButton = `<button class="btn btn-light btn-sm" type="button" disabled><i class="fa-solid fa-lock"></i> Closed</button>`;
        } else {
            applyButton = `<button class="btn btn-primary btn-sm" type="button" data-action="apply" ${idAttr}><i class="fa-solid fa-paper-plane"></i> Apply</button>`;
        }

        return `
            <article class="job-card ${j.premium ? "is-premium" : ""} ${applied ? "is-applied" : ""}">
                <div class="job-top">
                    <span class="job-logo ${H.toneFor(title)}">${esc(title.charAt(0).toUpperCase())}</span>
                    <div class="job-title">
                        <h3 title="${esc(title)}">${esc(title)}</h3>
                        <div class="job-tags">
                            ${applied ? `<span class="applied-badge"><i class="fa-solid fa-check"></i> Applied</span>`
                                : j.premium ? `<span class="premium-badge"><i class="fa-solid fa-crown"></i> Featured</span>` : ""}
                            ${industry ? `<span class="industry-chip" title="${esc(industry)}"><i class="fa-solid fa-industry"></i>${esc(industry)}</span>` : ""}
                            ${score(j) ? H.matchPill(score(j)) : ""}
                        </div>
                    </div>
                </div>

                <div class="job-meta">
                    <span><i class="fa-solid fa-location-dot"></i><b>${esc(j.location || "Location not set")}</b></span>
                    <span><i class="fa-solid fa-clock"></i><b>${esc(prettify(j.employmentType) || "Type not set")}</b></span>
                    <span><i class="fa-solid fa-user-tie"></i><b>${esc(j.experienceRequired || "Any experience")}</b></span>
                    <span><i class="fa-solid fa-money-bill-wave"></i><b>${esc(j.salaryRange || "Salary not listed")}</b></span>
                </div>

                <p class="job-desc">${esc(j.jobDescription || "No description provided.")}</p>

                <div class="chips">${skillChips(j.requiredSkills, 4)}</div>

                <div class="job-foot">
                    <span class="job-deadline ${deadline.cls}"><i class="fa-regular fa-calendar"></i>${esc(deadline.text)}</span>
                    <div class="job-actions">
                        <button class="btn btn-light btn-sm" type="button" data-action="details" ${idAttr}>Details</button>
                        ${applyButton}
                    </div>
                </div>
            </article>`;
    }

    function renderAll() {
        renderIndustryTabs();
        renderTypeFilter();
        renderList();
        $("skills-alert").hidden = !state.jobs.length || Boolean(H.parseSkills(state.profile?.skills).length);
    }


    // =====================================================
    // DETAILS MODAL
    // =====================================================

    function openDetails(id) {
        const j = findJob(id);
        if (!j) { H.toast("This job is no longer available.", "error"); return; }

        const title = j.jobTitle || "Untitled role";
        const industry = H.industryName(j);
        const deadline = H.deadlineInfo(j.applicationDeadline);
        const applied = isApplied(j);
        const s = score(j);
        const cell = (label, value) => `<div class="info"><span>${label}</span><strong>${value}</strong></div>`;

        $("job-modal-kicker").textContent = industry || `Job #${id}`;
        $("job-modal-title").textContent = title;
        $("job-modal-badges").innerHTML =
            (j.premium ? `<span class="premium-badge"><i class="fa-solid fa-crown"></i> Featured</span>` : "") +
            (applied ? `<span class="applied-badge"><i class="fa-solid fa-check"></i> Applied</span>` : "") +
            H.matchPill(s);

        $("job-modal-body").innerHTML = `
            <div class="detail-cols">
                ${cell("Location", esc(j.location || "—"))}
                ${cell("Job type", esc(prettify(j.employmentType) || "—"))}
                ${cell("Vacancies", esc(j.numberOfVacancies ?? "—"))}
                ${cell("Experience", esc(j.experienceRequired || "—"))}
                ${cell("Salary", esc(j.salaryRange || "—"))}
                ${cell("Apply by", `<span class="${deadline.cls}">${esc(j.applicationDeadline ? `${H.formatDay(j.applicationDeadline)}` : "—")}</span>`)}
            </div>

            <div class="detail-section">
                <h4 class="section-label">About the role</h4>
                <p>${esc(j.jobDescription || "No description provided.")}</p>
            </div>

            <div class="detail-section">
                <h4 class="section-label">Required skills</h4>
                <div class="chips">${skillChips(j.requiredSkills)}</div>
                ${s != null ? `<p class="skill-legend"><i class="fa-solid fa-check"></i> Highlighted skills are already on your profile.</p>` : ""}
            </div>`;

        const idAttr = `data-id="${esc(id)}"`;
        $("job-modal-actions").innerHTML = `
            <button class="btn btn-light" type="button" data-close-job>Close</button>
            ${applied
                ? `<a class="btn btn-soft" href="candidate-applications.html?view=${encodeURIComponent(state.applied.get(String(id)) ?? "")}"><i class="fa-solid fa-eye"></i> View my application</a>`
                : deadline.closed
                    ? `<button class="btn btn-light" type="button" disabled><i class="fa-solid fa-lock"></i> Applications closed</button>`
                    : `<button class="btn btn-primary" type="button" data-action="apply" ${idAttr}><i class="fa-solid fa-paper-plane"></i> Apply now</button>`}`;

        H.openLayer("job-modal");
    }


    // =====================================================
    // APPLY
    // POST /api/candidates/applications { requestId, coverLetter }
    // =====================================================

    const applyForm = $("apply-form");
    const coverLetter = $("cover-letter");

    function updateCoverCount() {
        const n = coverLetter.value.length;
        $("cover-count").textContent = n;
        $("cover-count").classList.toggle("is-over", n >= 2000);
    }

    async function openApply(id) {
        const j = findJob(id);
        if (!j) { H.toast("This job is no longer available.", "error"); return; }
        if (isApplied(j)) { H.toast("You've already applied for this job.", "info"); return; }
        if (H.deadlineInfo(j.applicationDeadline).closed) { H.toast("Applications for this job are closed.", "info"); return; }

        state.applyJob = j;
        H.closeLayer("job-modal");
        $("apply-title").textContent = j.jobTitle || "Apply for this job";
        $("apply-subtitle").textContent = [H.industryName(j), j.location, prettify(j.employmentType)].filter(Boolean).join(" · ");
        coverLetter.value = "";
        updateCoverCount();
        $("apply-cv-status").innerHTML = `<div class="loading-bar" style="margin:0"></div>`;
        H.openLayer("apply-modal");

        const cv = await loadCV();
        $("apply-cv-status").innerHTML = cv
            ? `<div class="alert alert-info"><i class="fa-solid fa-file-circle-check"></i><span>Your CV <strong>${esc(cv.fileName || "on file")}</strong> will be shared with the recruiter.</span></div>`
            : `<div class="alert alert-warn"><i class="fa-solid fa-triangle-exclamation"></i><span>You haven't uploaded a CV yet. Recruiters are much more likely to shortlist candidates with a CV. <a href="candidate-profile.html#cv">Upload CV</a></span></div>`;
    }

    applyForm.addEventListener("submit", async event => {
        event.preventDefault();
        const j = state.applyJob;
        if (!j || jobId(j) == null) { H.toast("Job request ID is missing.", "error"); return; }
        if (!HNV.validate(applyForm, { "cover-letter": HNV.length(0, 2000, "Cover letter") })) return;

        const submit = $("apply-submit");
        H.setLoading(submit, true, "Submitting…");

        try {
            const result = await api("/candidates/applications", {
                method: "POST",
                body: { requestId: jobId(j), coverLetter: coverLetter.value.trim() }
            });
            state.applied.set(String(jobId(j)), result?.applicationId ?? "");
            H.closeLayer("apply-modal");
            H.toast(`Application sent for ${j.jobTitle || "this job"}. Good luck! 🎉`);
            renderList();
            loadApplied().then(renderList);
        } catch (error) {
            if (/already/i.test(error.message)) {
                state.applied.set(String(jobId(j)), "");
                H.closeLayer("apply-modal");
                renderList();
            }
            HNV.showServerErrors(applyForm, error, { coverLetter: "cover-letter" });
            H.showError(error, "Failed to submit application.");
        } finally {
            H.setLoading(submit, false);
        }
    });

    coverLetter.addEventListener("input", updateCoverCount);


    // =====================================================
    // EVENTS
    // =====================================================

    function handleAction(event) {
        if (event.target.closest("[data-close-job]")) { H.closeLayer("job-modal"); return; }
        const b = event.target.closest("[data-action]");
        if (!b || b.disabled) return;
        const { action, id } = b.dataset;
        if (action === "details") openDetails(id);
        if (action === "apply") openApply(id);
        if (action === "retry") init();
        if (action === "clear-filters") {
            state.industry = "all"; state.type = ""; state.query = ""; state.hideApplied = false;
            $("search-input").value = ""; $("hide-applied").checked = false;
            renderAll();
        }
    }

    $("jobs-grid").addEventListener("click", handleAction);
    $("job-modal-actions").addEventListener("click", handleAction);

    $("industry-tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-industry]");
        if (!b) return;
        state.industry = b.dataset.industry;
        renderIndustryTabs();
        renderList();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.query = e.target.value; renderList(); }, 150);
    });
    $("type-filter").addEventListener("change", e => { state.type = e.target.value; renderList(); });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });
    $("hide-applied").addEventListener("change", e => { state.hideApplied = e.target.checked; renderList(); });


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    async function init() {
        await Promise.all([
            loadJobs(),
            loadApplied(),
            H.loadProfile().then(p => { state.profile = p; })
        ]);

        // Deep links: ?industry=id:3  or  ?job=12
        const params = new URLSearchParams(window.location.search);
        if (params.get("industry")) state.industry = params.get("industry");
        const jobParam = params.get("job");
        if (params.toString()) history.replaceState(null, "", window.location.pathname);

        renderAll();
        if (jobParam) openDetails(jobParam);
    }

    init();
});