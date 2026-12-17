/* =====================================================
   HIRENOVA — ADMIN · INTERVIEWS
   GET /api/admin/interviews
   GET /api/admin/interviews/{id}
   PUT /api/admin/interviews/{id}/cancel
   (Main Admin: all · Sub Admin: own industry — filtered by the backend)

   Deep links: ?status=SCHEDULED  ?view={interviewId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const TABS = [["ALL", "All"], ["SCHEDULED", "Scheduled"], ["IN_PROGRESS", "In progress"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]];
    const state = {
        list: [], loading: true, error: "", search: "", type: "", current: null,
        tab: TABS.some(([k]) => k === upper(H.param("status"))) ? upper(H.param("status")) : "ALL"
    };

    const count = (k) => k === "ALL" ? state.list.length : state.list.filter(i => upper(i.status) === k).length;
    const canCancel = (i) => !["COMPLETED", "CANCELLED"].includes(upper(i.status));
    const when = (i) => H.parseDate(i.interviewDateTime)?.getTime() || 0;

    function renderStats() {
        H.animateCount($("stat-total"), state.list.length);
        H.animateCount($("stat-scheduled"), count("SCHEDULED") + count("IN_PROGRESS"));
        H.animateCount($("stat-completed"), count("COMPLETED"));
        H.animateCount($("stat-cancelled"), count("CANCELLED"));
    }

    function renderTabs() {
        H.renderTabs($("tabs"), TABS.filter(([k]) => k !== "IN_PROGRESS" || count(k) || state.tab === k)
            .map(([key, label]) => ({ key, label, count: count(key) })), state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.list.filter(i => {
            if (state.tab !== "ALL" && upper(i.status) !== state.tab) return false;
            if (state.type && upper(i.interviewType) !== state.type) return false;
            return !q || `${i.candidateName || ""} ${i.candidateEmail || ""} ${i.interviewerName || ""} ${i.jobTitle || ""} ${i.interviewId}`.toLowerCase().includes(q);
        }).sort((a, b) => when(b) - when(a));
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="6">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load interviews", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-regular fa-calendar", state.list.length ? "No interviews match" : "No interviews yet",
            state.list.length ? "Try another filter." : "Interviews scheduled by recruitment officers will appear here."));

        body.innerHTML = list.map(i => `
            <tr>
                <td data-main>
                    <div class="person">
                        <span class="avatar ${H.avatarVariant(i.candidateEmail)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
                        <div class="person-text"><strong>${esc(i.candidateName || "Candidate")}</strong><span>${esc(i.jobTitle || "Interview")}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Interviewer">${esc(i.interviewerName || "—")}</td>
                <td data-extra data-label="When"><div>${esc(H.formatDay(i.interviewDateTime))}</div><div class="cell-sub">${esc(H.formatTime(i.interviewDateTime))}</div></td>
                <td data-extra data-label="Type"><i class="fa-solid ${upper(i.interviewType) === "ONLINE" ? "fa-video" : "fa-building"}" style="color:var(--muted);margin-right:6px"></i>${esc(H.prettify(i.interviewType) || "—")}</td>
                <td data-status>${H.statusPill(i.status)}</td>
                <td data-actions><div class="row-actions">
                    ${canCancel(i) ? `<button class="icon-act act-danger" type="button" data-cancel="${esc(i.interviewId)}" title="Cancel interview" aria-label="Cancel interview with ${esc(i.candidateName)}"><i class="fa-solid fa-ban"></i></button>` : ""}
                    <button class="icon-act" type="button" data-view="${esc(i.interviewId)}" title="View" aria-label="View interview with ${esc(i.candidateName)}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }

    function renderDetails(i) {
        const online = upper(i.interviewType) === "ONLINE";
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(i.candidateEmail)}">${esc(H.initialsFrom(i.candidateName, "C"))}</span>
            <div>
                <span class="kicker">Interview #${esc(i.interviewId)} · Application #${esc(i.applicationId ?? "—")}</span>
                <h2 id="details-title">${esc(i.candidateName || "Interview")}</h2>
                <div class="badge-row">${H.statusPill(i.status)}<span class="status-pill st-other"><i class="fa-solid ${online ? "fa-video" : "fa-building"}"></i>${online ? "Online" : "Onsite"}</span></div>
            </div>`;
        $("details-body").innerHTML = `
            <div class="info-grid">
                <div class="info"><span>Candidate</span><strong>${esc(i.candidateName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${i.candidateEmail ? `<a href="mailto:${esc(i.candidateEmail)}">${esc(i.candidateEmail)}</a>` : "—"}</strong></div>
                <div class="info"><span>Position</span><strong>${esc(i.jobTitle || "—")}</strong></div>
                <div class="info"><span>Interviewer</span><strong>${esc(i.interviewerName || "—")}</strong></div>
                <div class="info info-full"><span>Date &amp; time</span><strong>${esc(H.formatDateTime(i.interviewDateTime))}</strong></div>
                ${i.meetingLink ? `<div class="info info-full"><span>Meeting link</span><strong><a href="${esc(H.safeUrl(i.meetingLink))}" target="_blank" rel="noopener">${esc(i.meetingLink)}</a></strong></div>` : ""}
                ${i.location ? `<div class="info info-full"><span>Location</span><strong>${esc(i.location)}</strong></div>` : ""}
            </div>`;
        $("details-actions").innerHTML = `
            ${canCancel(i) ? `<button class="btn btn-danger-soft" type="button" data-cancel="${esc(i.interviewId)}"><i class="fa-solid fa-ban"></i> Cancel interview</button>` : ""}
            <span class="foot-spacer"></span>
            <button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.list.find(i => String(i.interviewId) === String(id));
        state.current = local || null;
        if (local) renderDetails(local);
        else { $("details-identity").innerHTML = `<div><span class="kicker">Interview</span><h2 id="details-title">Loading…</h2></div>`; $("details-body").innerHTML = H.skeleton(2); $("details-actions").innerHTML = ""; }
        H.openLayer("details-modal");
        H.setParam("view", id);
        try {
            const fresh = await H.api(`/admin/interviews/${encodeURIComponent(id)}`);
            if (fresh && typeof fresh === "object") {
                state.current = { ...(local || {}), ...fresh };
                if ($("details-modal").classList.contains("is-open")) renderDetails(state.current);
            }
        } catch (error) {
            if (!local) { H.showError(error, "Couldn't load interview."); H.closeLayer("details-modal"); }
        }
    }
    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });

    async function cancel(id, button) {
        const i = state.list.find(x => String(x.interviewId) === String(id)) || state.current;
        if (!i) return;
        const ok = await H.confirmDialog({
            title: "Cancel this interview?",
            message: `${i.candidateName || "Candidate"} with ${i.interviewerName || "the interviewer"} on ${H.formatDateTime(i.interviewDateTime)}. This can't be undone.`,
            confirmText: "Cancel interview", tone: "danger", icon: "fa-calendar-xmark"
        });
        if (!ok) return;
        H.setLoading(button, true, "Cancelling…");
        try {
            const res = await H.api(`/admin/interviews/${encodeURIComponent(id)}/cancel`, { method: "PUT" });
            const merged = { ...i, ...(res && typeof res === "object" ? res : {}), status: "CANCELLED" };
            state.list = state.list.map(x => String(x.interviewId) === String(id) ? merged : x);
            if (state.current && String(state.current.interviewId) === String(id)) { state.current = merged; renderDetails(merged); }
            renderAll();
            H.toast("Interview cancelled.");
        } catch (error) {
            H.showError(error, "Unable to cancel interview.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    async function load(force = false) {
        try { state.list = await H.data.interviews(force); state.error = ""; }
        catch (error) { state.error = error.message || "Please try again."; H.showError(error, "Couldn't load interviews."); }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]"); if (!b) return;
        state.tab = b.dataset.tab; H.setParam("status", state.tab === "ALL" ? null : state.tab);
        renderTabs(); renderList();
    });
    $("type-select").addEventListener("change", e => { state.type = e.target.value; renderList(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const v = e.target.closest("[data-view]");
        if (v) { openDetails(v.dataset.view); return; }
        const c = e.target.closest("[data-cancel]");
        if (c) cancel(c.dataset.cancel, c);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => { await load(); if (H.param("view")) openDetails(H.param("view")); })();
})();