/* =====================================================
   HIRENOVA — MAIN ADMIN DASHBOARD
   GET /api/admin/candidates · /employers · /recruitment-officers · /interviewers
   GET /api/industries · /api/admin/sub-admins · /api/admin/recruitment-requests
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["MAIN_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const hour = new Date().getHours();
    $("hero-greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    document.addEventListener("hirenova:profile", e => { $("welcome-name").textContent = H.displayName(e.detail).split(" ")[0]; });

    const safe = (p) => p.then(v => ({ ok: true, v }), e => ({ ok: false, e }));

    function statCard(id, list) {
        H.animateCount($(`stat-${id}`), list.length);
        const active = list.filter(x => H.hasActiveFlag(x) && x.active).length;
        const known = list.some(H.hasActiveFlag);
        $(`stat-${id}-foot`).textContent = known ? `${active} active · ${list.length - active} inactive` : "All accounts";
    }

    function renderIndustries(industries, subAdmins, officers, interviewers, requests) {
        const box = $("industry-overview");
        if (!industries.length) {
            box.innerHTML = H.emptyState("fa-solid fa-layer-group", "No industries yet", "Create your first industry to get started.",
                `<a class="btn btn-soft btn-sm" href="admin-industries.html?new=1"><i class="fa-solid fa-plus"></i> New industry</a>`);
            return;
        }
        const count = (list, id) => list.filter(x => String(H.industryIdOf(x)) === String(id)).length;
        box.innerHTML = industries.map(ind => {
            const id = ind.industryId;
            const admins = subAdmins.filter(a => String(H.industryIdOf(a)) === String(id));
            return `
                <div class="ind-row ${ind.active === false ? "is-off" : ""}">
                    <span class="mini-icon tone-accent"><i class="fa-solid fa-layer-group"></i></span>
                    <div class="mini-main">
                        <strong>${esc(ind.industryName || "Industry")} ${ind.active === false ? H.statusPill("INACTIVE") : ""}</strong>
                        <span>${admins.length ? `Sub admin: ${esc(admins.map(a => H.fullName(a)).join(", "))}` : `<em class="warn-text">No sub admin assigned</em>`}</span>
                    </div>
                    <div class="ind-counts">
                        <span title="Recruitment officers"><i class="fa-solid fa-user-tie"></i>${count(officers, id)}</span>
                        <span title="Interviewers"><i class="fa-solid fa-user-check"></i>${count(interviewers, id)}</span>
                        <span title="Recruitment requests"><i class="fa-solid fa-briefcase"></i>${requests.filter(r => String(H.req.industryId(r)) === String(id)).length}</span>
                    </div>
                </div>`;
        }).join("");
    }

    function renderAttention(industries, subAdmins, candidates, employers) {
        const items = [];
        const noAdmin = industries.filter(i => i.active !== false && !subAdmins.some(a => String(H.industryIdOf(a)) === String(i.industryId) && a.active !== false));
        noAdmin.forEach(i => items.push(["tone-amber", "fa-user-slash", `${i.industryName} has no active sub admin`,
            "Assign one so recruitment officers and interviewers can be created.", `admin-manage-sub-admins.html?new=1&industry=${encodeURIComponent(i.industryId)}`, "Assign"]));
        const inactiveSubs = subAdmins.filter(a => a.active === false).length;
        if (inactiveSubs) items.push(["tone-red", "fa-user-lock", `${H.plural(inactiveSubs, "sub admin")} deactivated`, "They can't sign in.", "admin-manage-sub-admins.html", "Review"]);
        const inCand = candidates.filter(c => c.active === false).length;
        if (inCand) items.push(["tone-violet", "fa-user-graduate", `${H.plural(inCand, "candidate")} deactivated`, "Reactivate if it was a mistake.", "admin-candidates.html?status=INACTIVE", "Review"]);
        const inEmp = employers.filter(e => e.active === false).length;
        if (inEmp) items.push(["tone-blue", "fa-building", `${H.plural(inEmp, "employer")} deactivated`, "Reactivate if it was a mistake.", "admin-employers.html?status=INACTIVE", "Review"]);

        $("attention-list").innerHTML = items.length
            ? items.map(([tone, icon, title, text, href, btn]) => `
                <div class="mini-row">
                    <span class="mini-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                    <div class="mini-main"><strong>${esc(title)}</strong><span>${esc(text)}</span></div>
                    <a class="btn btn-soft btn-sm" href="${href}">${btn}</a>
                </div>`).join("")
            : H.emptyState("fa-regular fa-circle-check", "All good", "Every industry has a sub admin.");
    }

    function renderRequestBars(requests) {
        const box = $("request-bars");
        if (!requests.length) { box.innerHTML = H.emptyState("fa-regular fa-folder-open", "No requests yet", "Employers haven't created any recruitment requests."); return; }
        const rows = [["PENDING", "Pending", "var(--amber)"], ["APPROVED", "Approved", "var(--green)"], ["REJECTED", "Rejected", "var(--red)"],
                      ["COMPLETED", "Completed", "var(--violet)"], ["CANCELLED", "Cancelled", "#9aa1b0"]];
        const max = Math.max(1, ...rows.map(([k]) => requests.filter(r => H.req.status(r) === k).length));
        box.innerHTML = `<div class="pipe-total"><strong>${requests.length}</strong><span>requests in total</span></div>` + rows.map(([k, label, color]) => {
            const n = requests.filter(r => H.req.status(r) === k).length;
            return `<a class="bar-row" href="admin-recruitment-requests.html?status=${k}">
                <span><span class="dot" style="background:${color}"></span>${label}</span>
                <span class="bar"><span class="bar-fill" style="width:${(n / max) * 100}%;background:${color}"></span></span>
                <strong>${n}</strong></a>`;
        }).join("");
    }

    function renderSubAdmins(subAdmins, industries) {
        const box = $("subadmin-list");
        if (!subAdmins.length) {
            box.innerHTML = H.emptyState("fa-solid fa-user-shield", "No sub admins yet", "Create one for each industry.",
                `<a class="btn btn-soft btn-sm" href="admin-manage-sub-admins.html?new=1"><i class="fa-solid fa-plus"></i> Add sub admin</a>`);
            return;
        }
        box.innerHTML = subAdmins.slice(0, 6).map(a => {
            const ind = H.industryNameOf(a) || industries.find(i => String(i.industryId) === String(H.industryIdOf(a)))?.industryName || "";
            return `
                <div class="mini-row">
                    <span class="avatar avatar-sm ${H.avatarVariant(a.email)}">${esc(H.initialsFrom(H.fullName(a), "SA"))}</span>
                    <div class="mini-main"><strong>${esc(H.fullName(a))}</strong><span>${esc(a.email || "")}</span></div>
                    <div class="mini-end">${H.industryChip(ind)} ${a.active === false ? H.statusPill("INACTIVE") : ""}</div>
                </div>`;
        }).join("");
    }

    (async () => {
        const [cand, emp, off, int, ind, sub, reqs] = await Promise.all([
            safe(H.data.candidates()), safe(H.data.employers()), safe(H.data.officers()), safe(H.data.interviewers()),
            safe(H.data.industries()), safe(H.data.subAdmins()), safe(H.data.requests())
        ]);
        const v = (r) => (r.ok ? r.v : []);
        [cand, emp, off, int, ind, sub, reqs].forEach(r => { if (!r.ok) H.showError(r.e, "Some dashboard data could not be loaded."); });

        statCard("candidates", v(cand));
        statCard("employers", v(emp));
        statCard("officers", v(off));
        statCard("interviewers", v(int));

        const industries = v(ind);
        const active = industries.filter(i => i.active !== false).length;
        $("hero-summary").textContent = `${H.plural(industries.length, "industry")} (${active} active), ${H.plural(v(sub).length, "sub admin")} and ${H.plural(v(reqs).length, "recruitment request")} in the system.`;

        renderIndustries(industries, v(sub), v(off), v(int), v(reqs));
        renderAttention(industries, v(sub), v(cand), v(emp));
        renderRequestBars(v(reqs));
        renderSubAdmins(v(sub), industries);
    })();
})();