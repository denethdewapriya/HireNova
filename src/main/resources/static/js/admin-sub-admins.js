/* =====================================================
   HIRENOVA — SUB ADMIN DASHBOARD  (admin-sub-admins.html)
   Everything is already filtered to the Sub Admin's industry
   by the backend.
   GET /api/admin/profile · /recruitment-officers · /interviewers
       /candidates · /employers · /recruitment-requests · /interviews
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["SUB_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const hour = new Date().getHours();
    $("hero-greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    document.addEventListener("hirenova:profile", e => {
        const p = e.detail;
        $("welcome-name").textContent = H.displayName(p).split(" ")[0];
        const ind = p?.industry;
        const warn = $("industry-warning");
        if (p && !ind) {
            warn.hidden = false;
            warn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>You are <strong>not assigned to an industry</strong> yet. Ask the Main Admin to assign one — until then you can't manage staff.</span>`;
        } else if (ind && ind.active === false) {
            warn.hidden = false;
            warn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>Your industry <strong>${esc(ind.industryName)}</strong> is inactive. You can view data, but new staff can't be created until the Main Admin activates it.</span>`;
        }
        if (ind?.description) $("hero-summary").innerHTML = `You manage <strong>${esc(ind.industryName)}</strong> — ${esc(ind.description)}`;
    });

    const safe = (p) => p.then(v => ({ ok: true, v }), e => ({ ok: false, e }));
    const v = (r) => (r.ok ? r.v : []);

    function staffStat(id, list) {
        H.animateCount($(`stat-${id}`), list.length);
        const active = list.filter(H.isActive).length;
        $(`stat-${id}-foot`).textContent = `${active} active · ${list.length - active} inactive`;
    }

    function renderTeam(officers, interviewers) {
        const box = $("team-list");
        const team = [
            ...officers.map(x => ({ ...x, _kind: "Recruitment officer", _page: "admin-recruitment-officers.html", _tone: "tone-accent", _icon: "fa-user-tie" })),
            ...interviewers.map(x => ({ ...x, _kind: "Interviewer", _page: "admin-interviewers.html", _tone: "tone-violet", _icon: "fa-user-check" }))
        ];
        if (!team.length) {
            box.innerHTML = H.emptyState("fa-solid fa-users", "Your team is empty", "Add recruitment officers and interviewers for your industry.",
                `<a class="btn btn-soft btn-sm" href="admin-recruitment-officers.html?new=1"><i class="fa-solid fa-user-plus"></i> Add recruitment officer</a>`);
            return;
        }
        box.innerHTML = team.slice(0, 7).map(x => `
            <a class="mini-row mini-link" href="${x._page}?view=${encodeURIComponent(H.staffId(x))}">
                <span class="mini-icon ${x._tone}"><i class="fa-solid ${x._icon}"></i></span>
                <div class="mini-main"><strong>${esc(H.fullName(x))}</strong><span>${esc(x._kind)} · ${esc(x.email || "")}</span></div>
                ${H.activePill(x)}
            </a>`).join("")
            + (team.length > 7 ? `<p class="cell-sub" style="margin-top:10px">+${team.length - 7} more</p>` : "");
    }

    function renderRequestBars(requests) {
        const box = $("request-bars");
        if (!requests.length) { box.innerHTML = H.emptyState("fa-regular fa-folder-open", "No requests yet", "Employers in your industry haven't created requests."); return; }
        const rows = [["PENDING", "Pending", "var(--amber)"], ["APPROVED", "Approved", "var(--green)"], ["REJECTED", "Rejected", "var(--red)"],
                      ["COMPLETED", "Completed", "var(--violet)"], ["CANCELLED", "Cancelled", "#9aa1b0"]];
        const max = Math.max(1, ...rows.map(([k]) => requests.filter(r => H.req.status(r) === k).length));
        box.innerHTML = `<div class="pipe-total"><strong>${requests.length}</strong><span>requests</span></div>` + rows.map(([k, label, color]) => {
            const n = requests.filter(r => H.req.status(r) === k).length;
            return `<a class="bar-row" href="admin-recruitment-requests.html?status=${k}">
                <span><span class="dot" style="background:${color}"></span>${label}</span>
                <span class="bar"><span class="bar-fill" style="width:${(n / max) * 100}%;background:${color}"></span></span>
                <strong>${n}</strong></a>`;
        }).join("");
    }

    function renderInterviews(interviews) {
        const box = $("interview-list");
        const now = Date.now() - 3600000;
        const list = interviews
            .filter(i => ["SCHEDULED", "IN_PROGRESS"].includes(upper(i.status)) && (H.parseDate(i.interviewDateTime)?.getTime() || 0) >= now)
            .sort((a, b) => H.parseDate(a.interviewDateTime) - H.parseDate(b.interviewDateTime))
            .slice(0, 5);
        if (!list.length) { box.innerHTML = H.emptyState("fa-regular fa-calendar", "No upcoming interviews", "Scheduled interviews will appear here."); return; }
        box.innerHTML = list.map(i => {
            const d = H.parseDate(i.interviewDateTime);
            return `
                <a class="mini-row mini-link" href="admin-interviews.html?view=${encodeURIComponent(i.interviewId)}">
                    <span class="date-chip"><strong>${d ? d.getDate() : "–"}</strong><small>${d ? esc(d.toLocaleDateString("en-GB", { month: "short" })) : ""}</small></span>
                    <div class="mini-main"><strong>${esc(i.candidateName || "Candidate")}</strong><span>${esc(i.jobTitle || "Interview")} · ${esc(i.interviewerName || "")} · ${esc(H.formatTime(i.interviewDateTime))}</span></div>
                    ${H.statusPill(i.status)}
                </a>`;
        }).join("");
    }

    function renderLatest(requests) {
        const box = $("latest-requests");
        const list = [...requests].sort((a, b) => H.toNumber(H.req.id(b)) - H.toNumber(H.req.id(a))).slice(0, 5);
        if (!list.length) { box.innerHTML = H.emptyState("fa-regular fa-folder-open", "No requests", "Nothing here yet."); return; }
        box.innerHTML = list.map(r => `
            <a class="mini-row mini-link" href="admin-recruitment-requests.html?view=${encodeURIComponent(H.req.id(r))}">
                <span class="mini-icon tone-accent"><i class="fa-solid fa-briefcase"></i></span>
                <div class="mini-main"><strong>${esc(H.req.title(r))}</strong><span>${esc(H.req.company(r) || "Company")} · #${esc(H.req.id(r))}</span></div>
                ${H.statusPill(H.req.status(r))}
            </a>`).join("");
    }

    (async () => {
        const [off, int, cand, emp, reqs, ivs] = await Promise.all([
            safe(H.data.officers()), safe(H.data.interviewers()), safe(H.data.candidates()),
            safe(H.data.employers()), safe(H.data.requests()), safe(H.data.interviews())
        ]);
        const failed = [off, int, cand, emp, reqs, ivs].filter(r => !r.ok);
        if (failed.length) H.showError(failed[0].e, "Some dashboard data could not be loaded.");

        staffStat("officers", v(off));
        staffStat("interviewers", v(int));
        H.animateCount($("stat-candidates"), v(cand).length);
        H.animateCount($("stat-employers"), v(emp).length);
        renderTeam(v(off), v(int));
        renderRequestBars(v(reqs));
        renderInterviews(v(ivs));
        renderLatest(v(reqs));
    })();
})();