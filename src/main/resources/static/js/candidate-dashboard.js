/* =====================================================
   HIRENOVA — CANDIDATE DASHBOARD
   Endpoints (unchanged):
     GET /api/candidates/profile
     GET /api/candidates/applications
     GET /api/candidates/jobs
     GET /api/candidates/cv          (profile strength only)
     GET /api/industries/active      (industry names)
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, parseDate } = H;

    const state = {
        profile: null,
        applications: [],
        applicationsError: "",
        jobs: [],
        jobsError: "",
        hasCV: undefined
    };


    // =====================================================
    // LOADERS
    // =====================================================

    async function loadApplications() {
        try {
            state.applications = toList(await api("/candidates/applications"));
            state.applicationsError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Applications error:", error);
            state.applicationsError = error.message || "Couldn't load applications.";
        }
    }

    async function loadJobs() {
        try {
            const [jobs] = await Promise.all([api("/candidates/jobs"), H.loadIndustries()]);
            state.jobs = toList(jobs);
            state.jobsError = "";
        } catch (error) {
            if (H.sessionExpired) return;
            console.error("Jobs error:", error);
            state.jobsError = error.message || "Couldn't load jobs.";
        }
    }

    async function loadCV() {
        try {
            const cv = await api("/candidates/cv");
            state.hasCV = Boolean(cv && typeof cv === "object" && (cv.cvId || cv.fileName || cv.fileUrl));
        } catch (error) {
            // 404 = no CV yet
            state.hasCV = error.status === 404 || /not found/i.test(error.message) ? false : undefined;
        }
    }


    // =====================================================
    // HELPERS
    // =====================================================

    const appliedIds = () => new Set(state.applications.map(a => String(a.requestId)));
    const countStatus = (...statuses) => state.applications.filter(a => statuses.includes(H.appStatus(a))).length;
    const appDate = (a) => parseDate(a.appliedDate || a.appliedAt || a.createdAt)?.getTime() ?? null;

    function sortedApplications() {
        return [...state.applications].sort((a, b) => {
            const da = appDate(a), db = appDate(b);
            if (da != null && db != null && da !== db) return db - da;
            return H.toNumber(b.applicationId) - H.toNumber(a.applicationId);
        });
    }


    // =====================================================
    // RENDER: HERO + STATS
    // =====================================================

    function renderHero() {
        const hour = new Date().getHours();
        $("greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

        const name = $("welcome-name");
        name.textContent = H.firstName(state.profile);
        name.classList.remove("is-loading");

        const interviews = countStatus("INTERVIEW_SCHEDULED", "RECOMMENDED");
        const offers = countStatus("SELECTED", "HIRED");
        const review = countStatus("PENDING", "SHORTLISTED");
        let message;
        if (offers) message = `Congratulations! You have ${H.plural(offers, "offer")} — check your applications for next steps. 🎉`;
        else if (interviews) message = `You have ${H.plural(interviews, "application")} at interview stage. Good luck!`;
        else if (review) message = `${H.plural(review, "application")} ${review === 1 ? "is" : "are"} being reviewed by HireNova recruiters.`;
        else if (state.jobs.length) message = `There ${state.jobs.length === 1 ? "is" : "are"} ${H.plural(state.jobs.length, "open role")} waiting for you. Start applying today.`;
        else message = "Here's what's happening with your job search today.";
        $("hero-message").textContent = message;
    }

    function renderStrength() {
        const { percent, items, missing } = H.profileCompleteness(state.profile, state.hasCV);
        const ring = $("strength-ring");
        ring.classList.toggle("is-good", percent >= 80);
        ring.querySelector(".ring-fill").style.strokeDasharray = `${percent} 100`;
        $("strength-value").textContent = `${percent}%`;
        $("strength-text").textContent = percent >= 100
            ? "Your profile is complete ✓"
            : `${H.plural(missing.length, "item")} left — tap to finish`;

        const card = $("checklist-card");
        card.hidden = percent >= 100;
        $("profile-checklist").innerHTML = items.map(i =>
            `<li class="${i.done ? "is-done" : ""}"><i class="fa-solid fa-check"></i>${esc(i.label)}</li>`).join("");
    }

    function renderStats() {
        H.animateCount($("stat-jobs"), state.jobs.length);
        H.animateCount($("stat-applications"), state.applications.length);
        H.animateCount($("stat-interviews"), countStatus("INTERVIEW_SCHEDULED", "RECOMMENDED"));
        H.animateCount($("stat-offers"), countStatus("SELECTED", "HIRED"));

        const industries = new Set(state.jobs.map(H.industryKey).filter(k => k !== "none"));
        $("stat-jobs-foot").textContent = state.jobsError ? "Couldn't load jobs"
            : industries.size === 1 ? `In ${H.industryName(state.jobs[0])}`
            : industries.size > 1 ? `Across ${industries.size} industries`
            : "Available to you";

        const active = countStatus("PENDING", "SHORTLISTED", "INTERVIEW_SCHEDULED", "RECOMMENDED");
        $("stat-applications-foot").textContent = state.applicationsError ? "Couldn't load applications"
            : state.applications.length ? `${active} still in progress` : "None yet — start applying";

        const badge = $("nav-applications-badge");
        if (badge) { badge.textContent = String(active); badge.hidden = active === 0; }
    }


    // =====================================================
    // RENDER: RECOMMENDED JOBS
    // =====================================================

    function renderRecommended() {
        const container = $("recommended-jobs");

        if (state.jobsError) {
            container.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load jobs", state.jobsError);
            return;
        }

        const applied = appliedIds();
        const skills = state.profile?.skills;
        const open = state.jobs
            .filter(j => !applied.has(String(j.requestId)) && !H.deadlineInfo(j.applicationDeadline).closed)
            .map(j => ({ job: j, score: H.matchScore(j.requiredSkills, skills) }));

        $("recommended-sub").textContent = skills
            ? "Open roles ranked by how well they match your skills"
            : "Featured open roles — add skills to your profile for better matches";

        if (!open.length) {
            container.innerHTML = state.jobs.length
                ? H.emptyState("fa-solid fa-check-double", "You've applied to every open role", "New roles will show up here as employers post them.")
                : H.emptyState("fa-regular fa-folder-open", "No open roles right now", "Check back soon — new roles are added regularly.");
            return;
        }

        open.sort((a, b) =>
            (b.score ?? -1) - (a.score ?? -1) ||
            Number(Boolean(b.job.premium)) - Number(Boolean(a.job.premium)) ||
            H.toNumber(b.job.requestId) - H.toNumber(a.job.requestId));

        container.innerHTML = open.slice(0, 5).map(({ job, score }) => {
            const title = job.jobTitle || "Untitled role";
            const deadline = H.deadlineInfo(job.applicationDeadline);
            const industry = H.industryName(job);
            return `
                <a class="rec-item" href="candidate-jobs.html?job=${encodeURIComponent(job.requestId)}">
                    <span class="rec-icon ${H.toneFor(title)}">${esc(title.charAt(0).toUpperCase())}</span>
                    <span class="rec-text">
                        <strong title="${esc(title)}">${esc(title)}</strong>
                        <span class="rec-meta">
                            ${industry ? `<span><i class="fa-solid fa-industry"></i>${esc(industry)}</span>` : ""}
                            <span><i class="fa-solid fa-location-dot"></i>${esc(job.location || "Location not set")}</span>
                            <span class="${deadline.cls}"><i class="fa-regular fa-calendar"></i>${esc(deadline.text)}</span>
                        </span>
                    </span>
                    <span class="rec-side">
                        ${job.premium ? `<span class="premium-badge"><i class="fa-solid fa-crown"></i> Featured</span>` : ""}
                        ${score ? H.matchPill(score) : ""}
                    </span>
                </a>`;
        }).join("");
    }


    // =====================================================
    // RENDER: PIPELINE
    // =====================================================

    const PIPE = [
        { label: "Applied",        statuses: ["PENDING"],             tone: "tone-amber",  color: "var(--amber)",  icon: "fa-paper-plane" },
        { label: "Shortlisted",    statuses: ["SHORTLISTED"],         tone: "tone-blue",   color: "var(--blue)",   icon: "fa-list-check" },
        { label: "Interview",      statuses: ["INTERVIEW_SCHEDULED"], tone: "tone-violet", color: "var(--violet)", icon: "fa-calendar-check" },
        { label: "Recommended",    statuses: ["RECOMMENDED"],         tone: "tone-teal",   color: "var(--teal)",   icon: "fa-thumbs-up" },
        { label: "Selected / hired", statuses: ["SELECTED", "HIRED"], tone: "tone-green",  color: "var(--green)",  icon: "fa-trophy" },
        { label: "Not selected",   statuses: ["REJECTED"],            tone: "tone-red",    color: "var(--red)",    icon: "fa-circle-xmark" },
        { label: "Withdrawn",      statuses: ["WITHDRAWN"],           tone: "tone-cancel", color: "#9ca3af",       icon: "fa-rotate-left" }
    ];

    function renderPipeline() {
        const container = $("pipeline");
        if (state.applicationsError) {
            container.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load applications", state.applicationsError);
            return;
        }
        if (!state.applications.length) {
            container.innerHTML = H.emptyState("fa-regular fa-paper-plane", "No applications yet",
                "Your progress will appear here once you apply.",
                `<a href="candidate-jobs.html" class="btn btn-primary btn-sm"><i class="fa-solid fa-magnifying-glass"></i> Find jobs</a>`);
            return;
        }
        const total = state.applications.length;
        container.innerHTML = PIPE.map(p => {
            const n = countStatus(...p.statuses);
            if (!n && ["Not selected", "Withdrawn"].includes(p.label)) return "";
            return `
                <div class="pipe-row">
                    <span class="pipe-icon ${p.tone}"><i class="fa-solid ${p.icon}"></i></span>
                    <div class="pipe-body">
                        <span>${esc(p.label)}</span>
                        <div class="pipe-bar"><i style="width:${(n / total) * 100}%;background:${p.color}"></i></div>
                    </div>
                    <strong class="pipe-count">${n}</strong>
                </div>`;
        }).join("");
    }


    // =====================================================
    // RENDER: RECENT APPLICATIONS
    // =====================================================

    function renderRecent() {
        const container = $("recent-applications");
        if (state.applicationsError) {
            container.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load applications", state.applicationsError,
                `<button class="btn btn-light btn-sm" type="button" id="retry-apps"><i class="fa-solid fa-rotate-right"></i> Try again</button>`);
            $("retry-apps")?.addEventListener("click", async () => { await loadApplications(); renderAll(); });
            return;
        }
        if (!state.applications.length) {
            container.innerHTML = H.emptyState("fa-regular fa-folder-open", "No applications yet",
                "Browse open roles and apply in a couple of clicks.",
                `<a href="candidate-jobs.html" class="btn btn-soft btn-sm">Browse jobs</a>`);
            return;
        }
        container.innerHTML = sortedApplications().slice(0, 5).map(a => {
            const title = a.jobTitle || "Untitled role";
            const status = H.appStatus(a);
            return `
                <a class="app-mini" href="candidate-applications.html?view=${encodeURIComponent(a.applicationId)}">
                    <span class="rec-icon ${H.toneFor(title)}">${esc(title.charAt(0).toUpperCase())}</span>
                    <span class="app-mini-text">
                        <strong title="${esc(title)}">${esc(title)}</strong>
                        <small>Applied ${esc(H.formatDay(a.appliedDate, "recently"))}</small>
                    </span>
                    ${H.statusPill(status)}
                </a>`;
        }).join("");
    }


    // =====================================================
    // RENDER: INDUSTRIES
    // =====================================================

    function renderIndustries() {
        const container = $("industry-breakdown");
        if (state.jobsError) {
            container.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load jobs", state.jobsError);
            return;
        }
        const groups = new Map();
        state.jobs.forEach(j => {
            const key = H.industryKey(j);
            const g = groups.get(key) || { key, name: H.industryName(j) || "Other", count: 0 };
            g.count++;
            groups.set(key, g);
        });
        if (!groups.size) {
            container.innerHTML = H.emptyState("fa-solid fa-industry", "No open roles yet", "Industries will appear here when jobs are posted.");
            return;
        }
        const myIndustry = state.profile?.industryId != null ? `id:${state.profile.industryId}` : null;
        container.innerHTML = [...groups.values()]
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
            .map(g => `
                <a class="industry-tile ${g.key === myIndustry ? "is-mine" : ""}" href="candidate-jobs.html?industry=${encodeURIComponent(g.key)}">
                    <span class="rec-icon ${H.toneFor(g.name)}"><i class="fa-solid fa-industry"></i></span>
                    <span>
                        <strong>${esc(g.name)}</strong>
                        <span>${H.plural(g.count, "open role")}${g.key === myIndustry ? " · Your industry" : ""}</span>
                    </span>
                </a>`).join("");
    }


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    function renderAll() {
        renderHero();
        renderStrength();
        renderStats();
        renderRecommended();
        renderPipeline();
        renderRecent();
        renderIndustries();
    }

    ["recommended-jobs", "pipeline", "recent-applications", "industry-breakdown"].forEach(id => { $(id).innerHTML = H.skeleton(3); });
    $("recent-notification-list").innerHTML = H.skeleton(3);

    Promise.all([
        H.loadProfile().then(p => { state.profile = p; }),
        loadApplications(),
        loadJobs(),
        loadCV()
    ]).then(renderAll);
});