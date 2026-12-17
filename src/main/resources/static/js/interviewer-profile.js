/* =====================================================
   HIRENOVA — INTERVIEWER · MY PROFILE (read-only)
   GET /api/interviewers/interviews   (→ interviewerId, like before)
   GET /api/interviewers/{interviewerId}
   GET /api/recruitment-officer/interviews/feedback  (for the stats)
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    function info(label, value, full = false) {
        return `<div class="info ${full ? "info-full" : ""}"><span>${esc(label)}</span><strong>${value}</strong></div>`;
    }

    function renderProfile(p) {
        const first = p.firstName || "";
        const last = p.lastName || "";
        const full = `${first} ${last}`.trim() || H.displayName();
        const email = p.email || H.loginEmail || "";
        const active = p.active === true;

        $("profile-avatar").textContent = H.initialsFrom(full, "IV");
        $("profile-name").textContent = full;
        $("profile-email-line").textContent = email;
        $("profile-badges").innerHTML = `
            <span class="status-pill ${active ? "st-approved" : "st-cancelled"}"><i class="fa-solid ${active ? "fa-circle-check" : "fa-circle-pause"}"></i>${active ? "Active account" : "Inactive account"}</span>
            <span class="status-pill st-accent"><i class="fa-solid fa-user-tie"></i>Interviewer</span>`;

        $("profile-info").innerHTML =
            info("First name", esc(first || "—"))
            + info("Last name", esc(last || "—"))
            + info("Email", email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "—")
            + info("Contact number", p.contactNumber ? `<a href="tel:${esc(p.contactNumber)}">${esc(p.contactNumber)}</a>` : "—");

        $("account-list").innerHTML = `
            <div class="account-row"><span><i class="fa-solid fa-id-badge"></i> Interviewer ID</span><strong>#${esc(p.interviewerId ?? "—")}</strong></div>
            <div class="account-row"><span><i class="fa-solid fa-shield-halved"></i> Status</span><strong class="${active ? "text-ok" : "text-muted"}">${active ? "Active" : "Inactive"}</strong></div>
            <div class="account-row"><span><i class="fa-solid fa-right-to-bracket"></i> Signed in as</span><strong>${esc(H.loginEmail || email || "—")}</strong></div>`;
    }

    function renderError(message) {
        const box = $("profile-error");
        box.hidden = false;
        box.innerHTML = `<i class="fa-solid fa-circle-info"></i><span>${esc(message)}</span>
            <button class="btn btn-light btn-sm" type="button" id="retry-btn"><i class="fa-solid fa-rotate"></i> Retry</button>`;
        $("retry-btn").addEventListener("click", () => { box.hidden = true; load(true); });

        $("profile-name").textContent = H.displayName();
        $("profile-email-line").textContent = H.loginEmail;
        $("profile-avatar").textContent = H.initialsFrom(H.displayName(), "IV");
        $("profile-info").innerHTML = info("Email", esc(H.loginEmail || "—"), true);
        $("account-list").innerHTML = `<div class="account-row"><span><i class="fa-solid fa-right-to-bracket"></i> Signed in as</span><strong>${esc(H.loginEmail || "—")}</strong></div>`;
    }

    async function renderStats(force) {
        const [interviews, feedback] = await Promise.all([
            H.loadInterviews(force).catch(() => []),
            H.loadFeedback(force).catch(() => [])
        ]);
        const ratings = feedback.map(f => Number(f.rating)).filter(Number.isFinite);
        H.animateCount($("stat-total"), interviews.length);
        H.animateCount($("stat-completed"), interviews.filter(i => upper(i.status) === "COMPLETED").length);
        H.animateCount($("stat-feedback"), feedback.length);
        $("stat-average").textContent = ratings.length ? `${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)}/5` : "—";
    }

    async function load(force = false) {
        renderStats(force);
        try {
            const profile = await H.loadProfile(force);
            renderProfile(profile || {});
        } catch (error) {
            if (H.sessionExpired) return;
            renderError(error.message || "Unable to load your profile.");
        }
    }

    load();
})();