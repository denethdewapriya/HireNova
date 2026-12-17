/* =====================================================
   HIRENOVA — RO INTERVIEWS
   GET  /api/recruitment-officer/interviews
   GET  /api/recruitment-officer/interviews/{id}
   PUT  /api/recruitment-officer/interviews/{id}/cancel
   DELETE /api/recruitment-officer/interviews/{id}          (scheduled or cancelled only)
   POST /api/recruitment-officer/interviews/schedule
        { applicationId, interviewerId, interviewDateTime: "YYYY-MM-DDTHH:mm:00",
          interviewType: ONLINE|ONSITE, meetingLink, location }
   GET  /api/recruitment-officers/interviewers   (active, own industry)
   Shortlisted applications: requests → applications (status SHORTLISTED)

   Deep links: ?schedule=new | ?schedule={applicationId}  ?view={interviewId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc, upper } = H;

    const TABS = [
        ["ALL", "All"],
        ["UPCOMING", "Upcoming"],
        ["SCHEDULED", "Scheduled"],
        ["IN_PROGRESS", "In progress"],
        ["COMPLETED", "Completed"],
        ["CANCELLED", "Cancelled"]
    ];

    const state = {
        interviews: [],
        loading: true,
        error: "",
        status: upper(H.param("status")) || "ALL",
        search: "",
        type: "",
        sort: "soonest",
        current: null,
        shortlisted: [],
        interviewers: []
    };
    if (!TABS.some(([k]) => k === state.status)) state.status = "ALL";

    const canDelete = (i) => ["SCHEDULED", "CANCELLED"].includes(upper(i.status));
    const canCancel = (i) => !["COMPLETED", "CANCELLED"].includes(upper(i.status));
    const isOnline = (i) => upper(i.interviewType) === "ONLINE";
    const when = (i) => H.parseDate(i.interviewDateTime)?.getTime() || 0;
    const isUpcoming = (i) => ["SCHEDULED", "IN_PROGRESS"].includes(upper(i.status)) && when(i) >= Date.now() - 3600000;

    function safeUrl(url) {
        const u = String(url || "").trim();
        if (!u) return "";
        return /^https?:\/\//i.test(u) ? u : `https://${u}`;
    }


    // =====================================================
    // STATS / TABS / LIST
    // =====================================================

    function count(status) {
        if (status === "UPCOMING") return state.interviews.filter(isUpcoming).length;
        return state.interviews.filter(i => upper(i.status) === status).length;
    }

    function renderStats() {
        H.animateCount($("stat-total"), state.interviews.length);
        H.animateCount($("stat-scheduled"), count("SCHEDULED"));
        H.animateCount($("stat-completed"), count("COMPLETED"));
        H.animateCount($("stat-cancelled"), count("CANCELLED"));
        const up = count("UPCOMING");
        $("stat-scheduled-foot").textContent = up ? `${up} coming up` : "Nothing coming up";
    }

    function renderTabs() {
        $("status-filters").innerHTML = TABS
            .filter(([key]) => ["ALL", "UPCOMING", "SCHEDULED", "COMPLETED"].includes(key) || count(key) > 0 || state.status === key)
            .map(([key, label]) => {
                const n = key === "ALL" ? state.interviews.length : count(key);
                const active = state.status === key;
                return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-status="${key}">
                    ${esc(label)} <span class="count">${n}</span></button>`;
            }).join("");
    }

    function filtered() {
        const q = state.search.toLowerCase();
        let list = [...state.interviews];
        if (state.status === "UPCOMING") list = list.filter(isUpcoming);
        else if (state.status !== "ALL") list = list.filter(i => upper(i.status) === state.status);
        if (state.type) list = list.filter(i => upper(i.interviewType) === state.type);
        if (q) {
            list = list.filter(i => [i.candidateName, i.candidateEmail, i.jobTitle, i.interviewerName, i.location, i.interviewId]
                .some(v => String(v ?? "").toLowerCase().includes(q)));
        }
        if (state.sort === "name") list.sort((a, b) => String(a.candidateName || "").localeCompare(String(b.candidateName || "")));
        else if (state.sort === "latest") list.sort((a, b) => when(b) - when(a));
        else list.sort((a, b) => when(a) - when(b));
        return list;
    }

    function row(i) {
        const d = H.parseDate(i.interviewDateTime);
        const online = isOnline(i);
        const status = upper(i.status);
        const past = d && d.getTime() < Date.now() && status === "SCHEDULED";
        const where = online
            ? (i.meetingLink ? `<a href="${esc(safeUrl(i.meetingLink))}" target="_blank" rel="noopener">Join meeting <i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : "Online")
            : esc(i.location || "Onsite");
        return `
            <article class="iv-row ${status === "CANCELLED" ? "is-cancelled" : ""}">
                <div class="iv-date ${online ? "" : "is-onsite"}">
                    <small>${d ? esc(d.toLocaleDateString("en-GB", { weekday: "short" })) : "—"}</small>
                    <strong>${d ? d.getDate() : "–"}</strong>
                    <small>${d ? esc(d.toLocaleDateString("en-GB", { month: "short" })) : ""}</small>
                </div>

                <div class="iv-main">
                    <div class="iv-title">
                        <strong>${esc(i.candidateName || "Candidate")}</strong>
                        ${H.statusPill(status)}
                        ${past ? `<span class="status-pill st-pending"><i class="fa-solid fa-clock-rotate-left"></i>Time passed</span>` : ""}
                    </div>
                    <span class="iv-sub">${esc(i.jobTitle || "Interview")} · ${esc(i.candidateEmail || "")}</span>
                    <div class="iv-meta">
                        <span><i class="fa-regular fa-clock"></i>${esc(H.formatTime(i.interviewDateTime) || "—")}</span>
                        <span><i class="fa-solid fa-user-tie"></i>${esc(i.interviewerName || "Interviewer")}</span>
                        <span class="iv-where"><i class="fa-solid ${online ? "fa-video" : "fa-location-dot"}"></i>${where}</span>
                    </div>
                </div>

                <div class="row-actions">
                    ${canCancel(i) ? `<button class="icon-act act-danger" type="button" data-cancel="${esc(i.interviewId)}" title="Cancel interview" aria-label="Cancel interview with ${esc(i.candidateName)}"><i class="fa-solid fa-ban"></i></button>` : ""}
                    ${canDelete(i) ? `<button class="icon-act act-danger" type="button" data-delete="${esc(i.interviewId)}" title="Delete interview" aria-label="Delete interview with ${esc(i.candidateName)}"><i class="fa-solid fa-trash"></i></button>` : ""}
                    <button class="icon-act" type="button" data-view="${esc(i.interviewId)}" title="View details" aria-label="View interview with ${esc(i.candidateName)}"><i class="fa-regular fa-eye"></i></button>
                </div>
            </article>`;
    }

    function renderList() {
        const box = $("interview-list");
        if (state.loading) { box.innerHTML = H.skeleton(4); return; }
        if (state.error && !state.interviews.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load interviews", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        if (!list.length) {
            const any = state.interviews.length > 0;
            box.innerHTML = H.emptyState("fa-regular fa-calendar",
                any ? "No interviews match" : "No interviews yet",
                any ? "Try another status, type or search term." : "Schedule an interview for a shortlisted candidate to get started.",
                any ? "" : `<button class="btn btn-soft btn-sm" type="button" data-schedule><i class="fa-solid fa-plus"></i> Schedule interview</button>`);
            return;
        }
        box.innerHTML = list.map(row).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }


    // =====================================================
    // DETAILS
    // =====================================================

    function renderDetails(i) {
        const status = upper(i.status);
        const online = isOnline(i);
        $("details-kicker").textContent = `Interview #${i.interviewId ?? "—"} · Application #${i.applicationId ?? "—"}`;
        $("details-title").textContent = i.candidateName || "Interview";
        $("details-badges").innerHTML = H.statusPill(status)
            + `<span class="status-pill st-other"><i class="fa-solid ${online ? "fa-video" : "fa-building"}"></i>${online ? "Online" : "Onsite"}</span>`;

        $("details-body").innerHTML = `
            <div class="iv-when">
                <span class="iv-when-icon"><i class="fa-regular fa-calendar-check"></i></span>
                <div>
                    <strong>${esc(H.parseDate(i.interviewDateTime)?.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) || "Date not set")}</strong>
                    <span>${esc(H.formatTime(i.interviewDateTime) || "")}${online ? " · Online interview" : " · Onsite interview"}</span>
                </div>
            </div>

            <div class="section-label mt">Candidate</div>
            <div class="info-grid">
                <div class="info"><span>Name</span><strong>${esc(i.candidateName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${i.candidateEmail ? `<a href="mailto:${esc(i.candidateEmail)}">${esc(i.candidateEmail)}</a>` : "—"}</strong></div>
                <div class="info info-full"><span>Position</span><strong>${esc(i.jobTitle || "—")}</strong></div>
            </div>

            <div class="section-label mt">Interview</div>
            <div class="info-grid">
                <div class="info"><span>Interviewer</span><strong>${esc(i.interviewerName || "—")}</strong></div>
                <div class="info"><span>Type</span><strong>${online ? "Online" : "Onsite"}</strong></div>
                ${online
                    ? `<div class="info info-full"><span>Meeting link</span><strong>${i.meetingLink ? `<a href="${esc(safeUrl(i.meetingLink))}" target="_blank" rel="noopener">${esc(i.meetingLink)}</a>` : "—"}</strong></div>`
                    : `<div class="info info-full"><span>Location</span><strong>${esc(i.location || "—")}</strong></div>`}
            </div>
            ${status === "COMPLETED" ? `<div class="details-note"><i class="fa-solid fa-star"></i>
                <span>This interview is complete. Check <a href="ro-feedback.html"><strong>Interview Feedback</strong></a> to recommend the candidate.</span></div>` : ""}`;

        $("details-actions").innerHTML = `
            ${online && i.meetingLink && canCancel(i) ? `<a class="btn btn-light" href="${esc(safeUrl(i.meetingLink))}" target="_blank" rel="noopener"><i class="fa-solid fa-video"></i> Open meeting</a>` : ""}
            <span class="foot-spacer"></span>
            ${canCancel(i) ? `<button class="btn btn-danger-soft" type="button" data-cancel="${esc(i.interviewId)}"><i class="fa-solid fa-ban"></i> Cancel interview</button>` : ""}
            ${canDelete(i) ? `<button class="btn btn-danger-soft" type="button" data-delete="${esc(i.interviewId)}"><i class="fa-solid fa-trash"></i> Delete</button>` : ""}
            <button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.interviews.find(i => String(i.interviewId) === String(id));
        if (local) renderDetails(local);
        else {
            $("details-title").textContent = "Loading…";
            $("details-badges").innerHTML = "";
            $("details-body").innerHTML = H.skeleton(3);
            $("details-actions").innerHTML = "";
        }
        state.current = local || { interviewId: id };
        H.openLayer("details-modal");
        H.setParam("view", id);

        try {
            const data = await H.api(`/recruitment-officer/interviews/${encodeURIComponent(id)}`);
            if (data && typeof data === "object") {
                state.current = { ...(local || {}), ...data };
                if ($("details-modal").classList.contains("is-open")) renderDetails(state.current);
            }
        } catch (error) {
            if (!local) {
                H.showError(error, "Failed to load interview details.");
                H.closeLayer("details-modal");
            } else {
                console.warn("Interview details endpoint failed, showing list data", error);
            }
        }
    }

    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });


    // =====================================================
    // CANCEL
    // =====================================================

    async function cancelInterview(id, button) {
        const i = state.interviews.find(x => String(x.interviewId) === String(id)) || state.current;
        if (!i) return;
        const ok = await H.confirmDialog({
            title: "Cancel this interview?",
            message: `${i.candidateName || "Candidate"} · ${H.formatDateTime(i.interviewDateTime)}. This can't be undone.`,
            confirmText: "Cancel interview",
            tone: "danger",
            icon: "fa-calendar-xmark"
        });
        if (!ok) return;

        H.setLoading(button, true, "Cancelling…");
        try {
            const updated = await H.api(`/recruitment-officer/interviews/${encodeURIComponent(i.interviewId)}/cancel`, { method: "PUT" });
            const merged = { ...i, ...(updated && typeof updated === "object" ? updated : {}), status: "CANCELLED" };
            const idx = state.interviews.findIndex(x => String(x.interviewId) === String(i.interviewId));
            if (idx > -1) state.interviews[idx] = merged;
            if (state.current && String(state.current.interviewId) === String(i.interviewId)) {
                state.current = merged;
                renderDetails(merged);
            }
            renderAll();
            H.toast("Interview cancelled.");
        } catch (error) {
            H.showError(error, "Failed to cancel interview.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    async function deleteInterview(id, button) {
        const i = state.interviews.find(x => String(x.interviewId) === String(id)) || state.current;
        if (!i) return;
        const live = upper(i.status) === "SCHEDULED";
        const ok = await H.confirmDialog({
            title: "Delete this interview?",
            message: `${i.candidateName || "Candidate"} · ${H.formatDateTime(i.interviewDateTime)}. ` +
                (live ? "The candidate and interviewer will be told it was cancelled. " : "") +
                "It will be removed for good and the candidate returns to the shortlist.",
            confirmText: "Delete interview",
            tone: "danger",
            icon: "fa-trash"
        });
        if (!ok) return;

        H.setLoading(button, true, "Deleting…");
        try {
            await H.api(`/recruitment-officer/interviews/${encodeURIComponent(i.interviewId)}`, { method: "DELETE" });
            state.interviews = state.interviews.filter(x => String(x.interviewId) !== String(i.interviewId));
            H.closeLayer("details-modal");
            renderAll();
            H.toast("Interview deleted.");
        } catch (error) {
            H.showError(error, "Failed to delete interview.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // =====================================================
    // SCHEDULE
    // =====================================================

    const form = $("schedule-form");
    const appSelect = $("application-select");
    const interviewerSelect = $("interviewer-select");
    const meetingInput = $("meeting-link");
    const locationInput = $("interview-location");

    function currentType() {
        return form.querySelector('input[name="interview-type"]:checked')?.value || "ONLINE";
    }

    // Same rule as before: the unused field is disabled + cleared
    function applyType() {
        const online = currentType() === "ONLINE";
        $("meeting-field").hidden = !online;
        $("location-field").hidden = online;
        meetingInput.disabled = !online;
        locationInput.disabled = online;
        meetingInput.required = online;
        locationInput.required = !online;
        if (online) locationInput.value = ""; else meetingInput.value = "";
        H.clearFieldErrors(form);
    }
    form.querySelectorAll('input[name="interview-type"]').forEach(r => r.addEventListener("change", applyType));

    async function loadShortlisted() {
        appSelect.innerHTML = `<option value="">Loading shortlisted applications…</option>`;
        appSelect.disabled = true;
        try {
            const requests = await H.loadRequests();
            const apps = await H.loadApplicationsFor(requests);
            state.shortlisted = apps.filter(a => upper(a.status) === "SHORTLISTED");
            if (!state.shortlisted.length) {
                appSelect.innerHTML = `<option value="">No shortlisted applications available</option>`;
                $("application-hint").innerHTML = `Shortlist candidates on the <a href="ro-applications.html?status=PENDING">Applications</a> page first.`;
            } else {
                appSelect.innerHTML = `<option value="">Select candidate</option>`
                    + state.shortlisted.map(a => `<option value="${esc(a.applicationId)}">${esc(a.candidateName || "Candidate")} — ${esc(a.jobTitle || "Position")}${a.companyName ? ` (${esc(a.companyName)})` : ""} · #${esc(a.applicationId)}</option>`).join("");
                $("application-hint").textContent = `${H.plural(state.shortlisted.length, "shortlisted application")} ready to schedule.`;
            }
        } catch (error) {
            appSelect.innerHTML = `<option value="">Failed to load applications</option>`;
            $("application-hint").textContent = "";
            H.showError(error, "Failed to load shortlisted applications.");
        } finally {
            appSelect.disabled = false;
        }
    }

    async function loadInterviewers() {
        interviewerSelect.innerHTML = `<option value="">Loading interviewers…</option>`;
        interviewerSelect.disabled = true;
        try {
            state.interviewers = H.toList(await H.api("/recruitment-officers/interviewers"));
            if (!state.interviewers.length) {
                interviewerSelect.innerHTML = `<option value="">No active interviewers in your industry</option>`;
            } else {
                interviewerSelect.innerHTML = `<option value="">Select interviewer</option>`
                    + state.interviewers.map(iv => {
                        const name = `${iv.firstName || ""} ${iv.lastName || ""}`.trim() || `Interviewer #${iv.interviewerId}`;
                        return `<option value="${esc(iv.interviewerId)}">${esc(name)}${iv.email ? ` · ${esc(iv.email)}` : ""}</option>`;
                    }).join("");
            }
        } catch (error) {
            interviewerSelect.innerHTML = `<option value="">Failed to load interviewers</option>`;
            H.showError(error, "Failed to load interviewers.");
        } finally {
            interviewerSelect.disabled = false;
        }
    }

    async function openSchedule(preselect) {
        form.reset();
        H.clearFieldErrors(form);
        $("application-hint").textContent = "";
        $("interview-date").min = H.todayISO();
        applyType();
        H.openLayer("schedule-modal");
        await Promise.all([loadShortlisted(), loadInterviewers()]);
        if (preselect && preselect !== "new") {
            if (state.shortlisted.some(a => String(a.applicationId) === String(preselect))) {
                appSelect.value = String(preselect);
            } else {
                H.toast("That application isn't shortlisted, so it can't be scheduled.", "info");
            }
        }
    }

    form.addEventListener("submit", async e => {
        e.preventDefault();
        const type = currentType();
        const date = $("interview-date").value;
        const time = $("interview-time").value;

        const valid = H.validateForm(form, input => {
            if (input === meetingInput && type === "ONLINE") {
                const v = input.value.trim();
                if (!v) return "Meeting link is required for an online interview.";
                if (!HNV.RE.url.test(v)) return HNV.MSG.url;
            }
            if (input === locationInput && type === "ONSITE" && input.value.trim().length < 3) {
                return "Location is required for an onsite interview.";
            }
            if (input.id === "interview-time" && date && time) {
                const dt = new Date(`${date}T${time}:00`);
                if (dt.getTime() < Date.now()) return "Pick a time in the future.";
            }
            return "";
        });
        if (!valid) return;

        const payload = {
            applicationId: Number(appSelect.value),
            interviewerId: Number(interviewerSelect.value),
            interviewDateTime: `${date}T${time}:00`,
            interviewType: type,
            meetingLink: meetingInput.value.trim(),
            location: locationInput.value.trim()
        };

        const button = $("schedule-submit");
        H.setLoading(button, true, "Scheduling…");
        try {
            const created = await H.api("/recruitment-officer/interviews/schedule", { method: "POST", body: payload });
            H.closeLayer("schedule-modal");
            H.setParam("schedule", null);
            const app = state.shortlisted.find(a => String(a.applicationId) === String(payload.applicationId));
            H.toast(`Interview scheduled${app?.candidateName ? ` with ${app.candidateName}` : ""}.`);
            await load(false);
            if (created?.interviewId != null) highlight(created.interviewId);
        } catch (error) {
            HNV.showServerErrors(form, error, {
                interviewDateTime: "interview-time", meetingLink: "meeting-link", location: "interview-location",
                applicationId: "application-select", interviewerId: "interviewer-select"
            });
            H.showError(error, "Failed to schedule interview.");
        } finally {
            H.setLoading(button, false);
        }
    });

    $("schedule-modal").addEventListener("layer:close", () => H.setParam("schedule", null));

    function highlight(id) {
        const btn = $("interview-list").querySelector(`[data-view="${CSS.escape(String(id))}"]`);
        const rowEl = btn?.closest(".iv-row");
        if (!rowEl) return;
        rowEl.classList.add("is-new");
        rowEl.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => rowEl.classList.remove("is-new"), 2400);
    }


    // =====================================================
    // LOAD
    // =====================================================

    async function load(showSkeleton = true) {
        if (showSkeleton) { state.loading = true; renderList(); }
        try {
            state.interviews = await H.loadInterviews();
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Failed to load interviews.");
        }
        state.loading = false;
        renderAll();
    }


    // =====================================================
    // EVENTS
    // =====================================================

    $("status-filters").addEventListener("click", e => {
        const btn = e.target.closest("[data-status]");
        if (!btn) return;
        state.status = btn.dataset.status;
        H.setParam("status", state.status === "ALL" ? null : state.status);
        renderTabs();
        renderList();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });
    $("type-select").addEventListener("change", e => { state.type = e.target.value; renderList(); });
    $("sort-select").addEventListener("change", e => { state.sort = e.target.value; renderList(); });

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await load(false);
        H.setLoading(btn, false);
    });

    $("schedule-btn").addEventListener("click", () => openSchedule());

    function handleClick(e) {
        if (e.target.closest("[data-retry]")) { load(); return; }
        if (e.target.closest("[data-schedule]")) { openSchedule(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const view = e.target.closest("[data-view]");
        if (view) { openDetails(view.dataset.view); return; }
        const del = e.target.closest("[data-delete]");
        if (del) { deleteInterview(del.dataset.delete, del); return; }
        const cancel = e.target.closest("[data-cancel]");
        if (cancel) cancelInterview(cancel.dataset.cancel, cancel);
    }
    $("interview-list").addEventListener("click", handleClick);
    $("details-actions").addEventListener("click", handleClick);


    // =====================================================
    // START
    // =====================================================

    (async () => {
        await load();
        const view = H.param("view");
        const schedule = H.param("schedule");
        if (schedule) openSchedule(schedule);
        else if (view) openDetails(view);
    })();
})();