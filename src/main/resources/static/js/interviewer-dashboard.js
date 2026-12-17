/* =====================================================
   HIRENOVA — INTERVIEWER DASHBOARD
   GET /api/interviewers/interviews
   GET /api/recruitment-officer/interviews/feedback
   (+ interview start/complete and feedback CRUD from interviewer-common.js)
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const state = { interviews: [], feedback: [] };

    // ---------- greeting ----------
    const hour = new Date().getHours();
    $("hero-greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const setWelcome = () => { $("welcome-name").textContent = H.displayName().split(" ")[0]; };
    setWelcome();
    document.addEventListener("hirenova:identity", setWelcome);

    const when = (i) => H.parseDate(i.interviewDateTime)?.getTime() || 0;
    const feedbackFor = (i) => state.feedback.find(f => String(f.interviewId) === String(i.interviewId));
    const needsFeedback = () => state.interviews.filter(i => upper(i.status) === "COMPLETED" && !feedbackFor(i));


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const c = (s) => state.interviews.filter(i => upper(i.status) === s).length;
        H.animateCount($("stat-total"), state.interviews.length);
        H.animateCount($("stat-scheduled"), c("SCHEDULED"));
        H.animateCount($("stat-progress"), c("IN_PROGRESS"));
        H.animateCount($("stat-completed"), c("COMPLETED"));
        const today = state.interviews.filter(i => upper(i.status) === "SCHEDULED" && H.daysUntil(i.interviewDateTime) === 0).length;
        $("stat-scheduled-foot").textContent = today ? `${today} today` : "Waiting to start";
        const pending = needsFeedback().length;
        $("stat-completed-foot").textContent = pending ? `${pending} need feedback` : "All feedback given";

        const upcoming = state.interviews.filter(i => upper(i.status) === "SCHEDULED" && when(i) >= Date.now() - 3600000).length;
        const parts = [];
        if (today) parts.push(`${H.plural(today, "interview")} today`);
        else if (upcoming) parts.push(`${H.plural(upcoming, "upcoming interview")}`);
        if (pending) parts.push(`${H.plural(pending, "candidate")} waiting for your feedback`);
        $("hero-summary").textContent = parts.length
            ? `You have ${parts.join(" and ")}.`
            : "Your schedule is clear — nothing needs your attention right now.";
        $("hero-feedback-btn").hidden = pending === 0;
    }

    function renderNext() {
        const card = $("next-card");
        const live = state.interviews.find(i => upper(i.status) === "IN_PROGRESS");
        const next = live || state.interviews
            .filter(i => upper(i.status) === "SCHEDULED" && when(i) >= Date.now() - 3600000)
            .sort((a, b) => when(a) - when(b))[0];
        if (!next) { card.hidden = true; return; }

        const d = H.parseDate(next.interviewDateTime);
        const [icon, type] = H.typeInfo(next.interviewType);
        const isLive = upper(next.status) === "IN_PROGRESS";
        card.hidden = false;
        card.classList.toggle("is-live", isLive);
        card.innerHTML = `
            <div class="next-date">
                <small>${d ? esc(d.toLocaleDateString("en-GB", { weekday: "short" })) : "—"}</small>
                <strong>${d ? d.getDate() : "–"}</strong>
                <small>${d ? esc(d.toLocaleDateString("en-GB", { month: "short" })) : ""}</small>
            </div>
            <div class="next-main">
                <span class="kicker">${isLive ? '<span class="live-dot"></span> In progress now' : `Next interview · ${esc(H.relativeDay(next.interviewDateTime))}`}</span>
                <h3>${esc(next.candidateName || "Candidate")}</h3>
                <p>${esc(next.jobTitle || "Interview")}</p>
                <div class="next-meta">
                    <span><i class="fa-regular fa-clock"></i>${esc(H.formatTime(next.interviewDateTime))}</span>
                    <span><i class="fa-solid ${icon}"></i>${esc(type)}</span>
                    ${next.location ? `<span><i class="fa-solid fa-location-dot"></i>${esc(next.location)}</span>` : ""}
                </div>
            </div>
            <div class="next-actions">
                ${next.meetingLink ? `<a class="btn btn-light" href="${esc(H.safeUrl(next.meetingLink))}" target="_blank" rel="noopener"><i class="fa-solid fa-video"></i> Join</a>` : ""}
                ${isLive
                    ? `<button class="btn btn-success" type="button" data-act="complete" data-id="${esc(next.interviewId)}"><i class="fa-solid fa-check"></i> Complete</button>`
                    : `<button class="btn btn-primary" type="button" data-act="start" data-id="${esc(next.interviewId)}"><i class="fa-solid fa-play"></i> Start</button>`}
                <button class="icon-act" type="button" data-view="${esc(next.interviewId)}" title="View details" aria-label="View details"><i class="fa-regular fa-eye"></i></button>
            </div>`;
    }

    function renderUpcoming() {
        const box = $("upcoming-list");
        const list = state.interviews
            .filter(i => ["SCHEDULED", "IN_PROGRESS"].includes(upper(i.status)))
            .sort((a, b) => (upper(b.status) === "IN_PROGRESS") - (upper(a.status) === "IN_PROGRESS") || when(a) - when(b))
            .slice(0, 5);
        if (!list.length) {
            box.innerHTML = H.emptyState("fa-regular fa-calendar", "No upcoming interviews", "New interviews assigned to you will appear here.");
            return;
        }
        box.innerHTML = list.map(i => {
            const d = H.parseDate(i.interviewDateTime);
            const [icon, type] = H.typeInfo(i.interviewType);
            const status = upper(i.status);
            return `
                <div class="iv-mini">
                    <span class="date-chip ${status === "IN_PROGRESS" ? "is-live" : ""}">
                        <strong>${d ? d.getDate() : "–"}</strong>
                        <small>${d ? esc(d.toLocaleDateString("en-GB", { month: "short" })) : ""}</small>
                    </span>
                    <div class="iv-mini-main">
                        <strong>${esc(i.candidateName || "Candidate")}</strong>
                        <span>${esc(i.jobTitle || "Interview")}</span>
                        <small><i class="fa-regular fa-clock"></i> ${esc(H.relativeDay(i.interviewDateTime))}, ${esc(H.formatTime(i.interviewDateTime))} · <i class="fa-solid ${icon}"></i> ${esc(type)}</small>
                    </div>
                    ${H.statusPill(status)}
                    <div class="row-actions">
                        ${status === "SCHEDULED"
                            ? `<button class="icon-act act-accent" type="button" data-act="start" data-id="${esc(i.interviewId)}" title="Start interview" aria-label="Start interview with ${esc(i.candidateName)}"><i class="fa-solid fa-play"></i></button>`
                            : `<button class="icon-act act-ok" type="button" data-act="complete" data-id="${esc(i.interviewId)}" title="Complete interview" aria-label="Complete interview with ${esc(i.candidateName)}"><i class="fa-solid fa-check"></i></button>`}
                        <button class="icon-act" type="button" data-view="${esc(i.interviewId)}" title="View details" aria-label="View interview with ${esc(i.candidateName)}"><i class="fa-regular fa-eye"></i></button>
                    </div>
                </div>`;
        }).join("");
    }

    function renderTodo() {
        const box = $("todo-list");
        const list = needsFeedback().sort((a, b) => when(b) - when(a));
        if (!list.length) {
            box.innerHTML = H.emptyState("fa-regular fa-circle-check", "You're all caught up", "Every completed interview has feedback.");
            return;
        }
        box.innerHTML = list.slice(0, 5).map(i => `
            <div class="todo-item">
                <span class="avatar avatar-sm ${H.avatarVariant(i.candidateEmail || i.candidateName)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
                <div class="todo-main">
                    <strong>${esc(i.candidateName || "Candidate")}</strong>
                    <span>${esc(i.jobTitle || "Interview")} · ${esc(H.formatDay(i.interviewDateTime))}</span>
                </div>
                <button class="btn btn-primary btn-sm" type="button" data-give="${esc(i.interviewId)}"><i class="fa-solid fa-pen-to-square"></i> Give</button>
            </div>`).join("")
            + (list.length > 5 ? `<a class="link-btn todo-more" href="interviewer-feedback.html?give=1">+${list.length - 5} more <i class="fa-solid fa-arrow-right"></i></a>` : "");
    }

    function renderCompleted() {
        const box = $("completed-list");
        const list = state.interviews
            .filter(i => upper(i.status) === "COMPLETED")
            .sort((a, b) => when(b) - when(a))
            .slice(0, 4);
        if (!list.length) {
            box.innerHTML = H.emptyState("fa-regular fa-circle-check", "No completed interviews", "Completed interviews will appear here.");
            return;
        }
        box.innerHTML = list.map(i => {
            const f = feedbackFor(i);
            return `
                <div class="done-item">
                    <span class="avatar avatar-sm ${H.avatarVariant(i.candidateEmail || i.candidateName)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
                    <div class="done-main">
                        <strong>${esc(i.candidateName || "Candidate")}</strong>
                        <span>${esc(i.jobTitle || "-")} · ${esc(H.formatDay(i.interviewDateTime))} · #${esc(i.interviewId)}</span>
                    </div>
                    ${f
                        ? `<span class="done-rating">${H.stars(f.rating)}<small>${esc(f.rating ?? "—")}/5</small></span>
                           <div class="row-actions">
                               <button class="icon-act" type="button" data-fb-view="${esc(f.feedbackId)}" title="View feedback" aria-label="View feedback"><i class="fa-regular fa-eye"></i></button>
                               <button class="icon-act" type="button" data-fb-edit="${esc(f.feedbackId)}" title="Edit feedback" aria-label="Edit feedback"><i class="fa-solid fa-pen"></i></button>
                               <button class="icon-act act-danger" type="button" data-fb-delete="${esc(f.feedbackId)}" title="Delete feedback" aria-label="Delete feedback"><i class="fa-solid fa-trash"></i></button>
                           </div>`
                        : `<span class="status-pill st-pending"><i class="fa-regular fa-clock"></i>Feedback pending</span>
                           <div class="row-actions"><button class="btn btn-soft btn-sm" type="button" data-give="${esc(i.interviewId)}">Give feedback</button></div>`}
                </div>`;
        }).join("");
    }

    function renderSummary() {
        const box = $("summary-box");
        const list = state.feedback;
        if (!list.length) {
            box.innerHTML = H.emptyState("fa-regular fa-comment-dots", "No feedback yet", "After you complete an interview, rate the candidate here.");
            return;
        }
        const ratings = list.map(f => Number(f.rating)).filter(Number.isFinite);
        const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
        const rec = list.filter(f => H.normalizeRecommendation(f.recommendation) === "RECOMMEND").length;
        const notRec = list.filter(f => H.normalizeRecommendation(f.recommendation) === "NOT_RECOMMEND").length;
        const dist = [5, 4, 3, 2, 1].map(v => [v, ratings.filter(r => Math.round(r) === v).length]);
        const max = Math.max(1, ...dist.map(d => d[1]));
        box.innerHTML = `
            <div class="avg-row">
                <div class="avg-big"><strong>${avg.toFixed(1)}</strong><span>/5</span></div>
                <div>
                    ${H.stars(avg)}
                    <p>Average from ${H.plural(list.length, "feedback")}</p>
                </div>
            </div>
            <div class="dist">
                ${dist.map(([v, n]) => `
                    <div class="dist-row">
                        <span>${v} <i class="fa-solid fa-star"></i></span>
                        <span class="bar"><span class="bar-fill" style="width:${(n / max) * 100}%;background:#f5a524"></span></span>
                        <strong>${n}</strong>
                    </div>`).join("")}
            </div>
            <div class="rec-split">
                <span class="status-pill st-approved"><i class="fa-solid fa-thumbs-up"></i>${rec} recommended</span>
                <span class="status-pill st-rejected"><i class="fa-solid fa-thumbs-down"></i>${notRec} not recommended</span>
            </div>`;
    }

    function renderAll() {
        renderStats();
        renderNext();
        renderUpcoming();
        renderTodo();
        renderCompleted();
        renderSummary();
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function load(force = false) {
        try {
            state.interviews = await H.loadInterviews(force);
        } catch (error) {
            H.showError(error, "Unable to load interviews.");
            const err = H.emptyState("fa-solid fa-triangle-exclamation", "Unable to load interviews", error.message || "Please refresh and try again.");
            ["upcoming-list", "todo-list", "completed-list"].forEach(id => { $(id).innerHTML = err; });
            $("summary-box").innerHTML = "";
            return;
        }
        try {
            state.feedback = await H.loadFeedback(force);
        } catch (error) {
            if (!H.sessionExpired) console.error("Feedback loading error:", error);
            state.feedback = [];
        }
        renderAll();
    }

    async function refreshFromCache() {
        state.interviews = await H.loadInterviews().catch(() => state.interviews);
        state.feedback = await H.loadFeedback().catch(() => state.feedback);
        renderAll();
    }


    // =====================================================
    // EVENTS
    // =====================================================

    document.querySelector(".content").addEventListener("click", async e => {
        const view = e.target.closest("[data-view]");
        if (view) { H.interviews.open(view.dataset.view); return; }

        const act = e.target.closest("[data-act]");
        if (act) {
            const i = state.interviews.find(x => String(x.interviewId) === act.dataset.id);
            if (!i) return;
            const updated = await H.interviews.changeStatus(i, act.dataset.act, act);
            if (updated) {
                await refreshFromCache();
                if (act.dataset.act === "complete") H.feedback.open({ interview: updated });
            }
            return;
        }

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
            if (await H.feedback.remove(f, fd)) refreshFromCache();
        }
    });

    H.interviews.wire(() => refreshFromCache());
    H.feedback.onSaved(() => refreshFromCache());

    (async () => {
        await load();
        const view = H.param("view");
        if (view) H.interviews.open(view);
    })();
})();