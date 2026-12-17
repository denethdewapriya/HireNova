/* =====================================================
   HIRENOVA — RECRUITMENT OFFICER DASHBOARD
   GET /api/recruitment-officers/recruitment-requests
   GET /api/recruitment-officers/recruitment-requests/{id}/applications
   GET /api/recruitment-officer/interviews
   (+ request details / approve / reject from ro-common.js)
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    let requests = [];

    const vacancies = (v) => {
        const n = H.toNumber(v);
        return `${n} ${n === 1 ? "vacancy" : "vacancies"}`;
    };

    // ---------- greeting ----------
    const hour = new Date().getHours();
    $("hero-greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    $("welcome-name").textContent = H.officerName().split(" ")[0];


    // =====================================================
    // REQUESTS
    // =====================================================

    function counts() {
        const c = { total: requests.length, PENDING: 0, APPROVED: 0, REJECTED: 0, other: 0 };
        requests.forEach(r => {
            const s = upper(r.status);
            if (s in c) c[s]++; else c.other++;
        });
        return c;
    }

    function renderStats() {
        const c = counts();
        H.animateCount($("stat-total"), c.total);
        H.animateCount($("stat-pending"), c.PENDING);
        H.animateCount($("stat-approved"), c.APPROVED);
        H.animateCount($("stat-rejected"), c.REJECTED);
        H.setNavBadge("nav-request-badge", c.PENDING);

        $("hero-summary").textContent = c.PENDING
            ? `You have ${H.plural(c.PENDING, "recruitment request")} waiting for review. Keep the pipeline moving!`
            : "No requests are waiting for review. Nice work — the pipeline is clear.";
        renderDonut(c);
    }

    function renderDonut(c) {
        const total = c.total || 0;
        $("donut-total").textContent = total;
        const parts = [
            ["approved", "Approved", c.APPROVED, "var(--green)"],
            ["pending", "Pending", c.PENDING, "var(--accent)"],
            ["rejected", "Rejected", c.REJECTED, "var(--red)"],
            ["other", "Cancelled / completed", c.other, "var(--violet)"]
        ];
        let offset = 0;
        parts.forEach(([key, , value]) => {
            const pct = total ? (value / total) * 100 : 0;
            const seg = $(`seg-${key}`);
            seg.style.strokeDasharray = `${pct} ${100 - pct}`;
            seg.style.strokeDashoffset = `${-offset}`;
            offset += pct;
        });
        $("status-legend").innerHTML = parts.map(([key, label, value, color]) => {
            const pct = total ? Math.round((value / total) * 100) : 0;
            return `
                <div>
                    <div class="legend-top">
                        <span class="legend-name"><span class="dot" style="background:${color}"></span>${esc(label)}</span>
                        <span class="legend-count">${value} · ${pct}%</span>
                    </div>
                    <div class="bar"><span class="bar-fill" style="width:${pct}%;background:${color}"></span></div>
                </div>`;
        }).join("");
    }

    function renderLatest() {
        const box = $("latest-requests");
        if (!requests.length) {
            box.innerHTML = H.emptyState("fa-regular fa-folder-open", "No recruitment requests yet",
                "Requests created by employers will appear here.");
            return;
        }
        // The API has no created date — newest are at the end of the list
        const latest = [...requests].reverse().slice(0, 6);
        box.innerHTML = latest.map(r => {
            const pending = upper(r.status) === "PENDING";
            return `
                <div class="request-row">
                    <span class="req-icon avatar ${H.avatarVariant(r.companyName)}">${esc(H.initialsFrom(r.companyName, "HN"))}</span>
                    <div class="request-row-main">
                        <strong>${esc(r.jobTitle || "Untitled role")}</strong>
                        <span>${esc(r.companyName || "Company")} · ${esc(vacancies(r.numberOfVacancies))}
                            · <span class="${H.deadlineClass(r.applicationDeadline)}">Deadline ${esc(H.formatDay(r.applicationDeadline))}</span></span>
                    </div>
                    ${H.statusPill(r.status)}
                    <div class="row-actions">
                        ${pending ? `
                            <button class="icon-act act-ok" type="button" data-quick="APPROVED" data-id="${esc(r.requestId)}" title="Approve" aria-label="Approve ${esc(r.jobTitle)}"><i class="fa-solid fa-check"></i></button>
                            <button class="icon-act act-danger" type="button" data-quick="REJECTED" data-id="${esc(r.requestId)}" title="Reject" aria-label="Reject ${esc(r.jobTitle)}"><i class="fa-solid fa-xmark"></i></button>` : ""}
                        <button class="icon-act" type="button" data-view="${esc(r.requestId)}" title="View details" aria-label="View ${esc(r.jobTitle)}"><i class="fa-regular fa-eye"></i></button>
                    </div>
                </div>`;
        }).join("");
    }

    function replaceRequest(updated) {
        const i = requests.findIndex(r => String(r.requestId) === String(updated.requestId));
        if (i > -1) requests[i] = { ...requests[i], ...updated };
        renderStats();
        renderLatest();
    }

    async function loadRequests() {
        try {
            requests = await H.loadRequests();
        } catch (error) {
            H.showError(error, "Failed to load recruitment requests.");
            $("latest-requests").innerHTML = H.emptyState("fa-solid fa-triangle-exclamation",
                "Couldn't load requests", error.message || "Please try again.");
            requests = [];
        }
        renderStats();
        if (requests.length) renderLatest();

        const view = H.param("view");
        if (view) {
            const r = requests.find(x => String(x.requestId) === String(view));
            H.requests.open(view, r);
        }
    }

    $("latest-requests").addEventListener("click", async e => {
        const view = e.target.closest("[data-view]");
        if (view) {
            const r = requests.find(x => String(x.requestId) === view.dataset.view);
            H.requests.open(view.dataset.view, r);
            return;
        }
        const quick = e.target.closest("[data-quick]");
        if (quick) {
            const r = requests.find(x => String(x.requestId) === quick.dataset.id);
            if (!r) return;
            const updated = await H.requests.updateStatus(r, quick.dataset.quick, quick);
            if (updated) { replaceRequest(updated); loadPipeline(); }
        }
    });

    H.requests.wire(updated => { replaceRequest(updated); loadPipeline(); });


    // =====================================================
    // INTERVIEWS
    // =====================================================

    async function loadUpcoming() {
        const box = $("upcoming-interviews");
        try {
            const list = await H.loadInterviews();
            const now = Date.now();
            const upcoming = list
                .filter(i => ["SCHEDULED", "IN_PROGRESS"].includes(upper(i.status)))
                .filter(i => (H.parseDate(i.interviewDateTime)?.getTime() || 0) >= now - 3600000)
                .sort((a, b) => H.parseDate(a.interviewDateTime) - H.parseDate(b.interviewDateTime))
                .slice(0, 5);

            if (!upcoming.length) {
                box.innerHTML = H.emptyState("fa-regular fa-calendar", "No upcoming interviews",
                    "Schedule interviews for shortlisted candidates.",
                    `<a class="btn btn-soft btn-sm" href="ro-interviews.html?schedule=new"><i class="fa-solid fa-plus"></i> Schedule interview</a>`);
                return;
            }
            box.innerHTML = upcoming.map(i => {
                const d = H.parseDate(i.interviewDateTime);
                const online = upper(i.interviewType) === "ONLINE";
                return `
                    <a class="feed-item interview-mini" href="ro-interviews.html?view=${encodeURIComponent(i.interviewId)}">
                        <span class="date-chip">
                            <strong>${d ? d.getDate() : "–"}</strong>
                            <small>${d ? d.toLocaleDateString("en-GB", { month: "short" }) : ""}</small>
                        </span>
                        <div class="feed-text">
                            <strong>${esc(i.candidateName || "Candidate")}</strong>
                            <span>${esc(i.jobTitle || "Interview")} · with ${esc(i.interviewerName || "interviewer")}</span>
                            <small><i class="fa-regular fa-clock"></i> ${esc(H.formatTime(i.interviewDateTime))}
                                · <i class="fa-solid ${online ? "fa-video" : "fa-building"}"></i> ${online ? "Online" : "Onsite"}</small>
                        </div>
                    </a>`;
            }).join("");
        } catch (error) {
            if (H.sessionExpired) return;
            console.error(error);
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load interviews", error.message || "Please try again.");
        }
    }


    // =====================================================
    // APPLICATION PIPELINE
    // =====================================================

    const PIPE = [
        ["PENDING", "Pending review", "var(--amber)"],
        ["SHORTLISTED", "Shortlisted", "var(--blue)"],
        ["INTERVIEW_SCHEDULED", "Interview scheduled", "var(--accent)"],
        ["RECOMMENDED", "Recommended", "var(--violet)"],
        ["SELECTED", "Selected / hired", "var(--green)"],
        ["REJECTED", "Rejected / withdrawn", "var(--red)"]
    ];

    async function loadPipeline() {
        const box = $("pipeline");
        try {
            const apps = await H.loadApplicationsFor(requests);
            const c = {};
            apps.forEach(a => {
                let s = upper(a.status);
                if (s === "HIRED") s = "SELECTED";
                if (s === "WITHDRAWN") s = "REJECTED";
                c[s] = (c[s] || 0) + 1;
            });
            H.setNavBadge("nav-application-badge", c.PENDING || 0);
            const total = apps.length;
            if (!total) {
                box.innerHTML = H.emptyState("fa-regular fa-file-lines", "No applications yet", "Candidates who apply to approved requests will appear here.");
                return;
            }
            const max = Math.max(...PIPE.map(([k]) => c[k] || 0), 1);
            box.innerHTML = `
                <div class="pipe-total"><strong>${total}</strong><span>${total === 1 ? "application" : "applications"} in total</span></div>
                ${PIPE.map(([key, label, color]) => {
                    const v = c[key] || 0;
                    return `
                        <a class="pipe-row" href="ro-applications.html?status=${key}">
                            <span class="pipe-label"><span class="dot" style="background:${color}"></span>${esc(label)}</span>
                            <span class="bar"><span class="bar-fill" style="width:${(v / max) * 100}%;background:${color}"></span></span>
                            <strong>${v}</strong>
                        </a>`;
                }).join("")}`;
        } catch (error) {
            if (H.sessionExpired) return;
            console.error(error);
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load applications", error.message || "Please try again.");
        }
    }


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await loadRequests();
        loadUpcoming();
        loadPipeline();
    })();
})();