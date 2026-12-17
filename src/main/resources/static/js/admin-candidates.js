/* =====================================================
   HIRENOVA — ADMIN · CANDIDATES
   MAIN ADMIN : view all + deactivate / reactivate
   SUB ADMIN  : view own industry (read-only)
   (create / edit / delete were removed)

   GET /api/admin/candidates
   GET /api/admin/candidates/{id}
   PUT /api/admin/candidates/{id}/deactivate | /reactivate   (Main Admin)

   Deep links: ?status=ACTIVE|INACTIVE  ?view={candidateId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;
    const canToggle = H.isMain;

    const state = {
        list: [], loading: true, error: "",
        tab: ["ACTIVE", "INACTIVE"].includes(H.upper(H.param("status"))) ? H.upper(H.param("status")) : "ALL",
        search: "", verify: "", current: null
    };


    function renderStats() {
        const l = state.list;
        const active = l.filter(H.isActive).length;
        H.animateCount($("stat-total"), l.length);
        H.animateCount($("stat-active"), active);
        H.animateCount($("stat-inactive"), l.length - active);
        H.animateCount($("stat-verified"), l.filter(c => c.emailVerified === true).length);
    }

    function renderTabs() {
        const l = state.list;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "ACTIVE", label: "Active", count: l.filter(H.isActive).length },
            { key: "INACTIVE", label: "Inactive", count: l.filter(c => !H.isActive(c)).length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.list.filter(c => {
            if (state.tab === "ACTIVE" && !H.isActive(c)) return false;
            if (state.tab === "INACTIVE" && H.isActive(c)) return false;
            if (state.verify === "yes" && c.emailVerified !== true) return false;
            if (state.verify === "no" && c.emailVerified === true) return false;
            return !q || `${H.fullName(c)} ${c.email || ""} ${c.contactNumber || ""} ${c.nic || ""} ${c.candidateId}`.toLowerCase().includes(q);
        }).sort((a, b) => H.toNumber(b.candidateId) - H.toNumber(a.candidateId));
    }

    const verifyPill = (c) => c.emailVerified === true
        ? `<span class="status-pill st-active"><i class="fa-solid fa-envelope-circle-check"></i>Verified</span>`
        : `<span class="status-pill st-pending"><i class="fa-regular fa-envelope"></i>Not verified</span>`;

    function toggleBtn(c, big = false) {
        if (!canToggle) return "";
        const id = esc(c.candidateId);
        if (big) {
            return H.isActive(c)
                ? `<button class="btn btn-danger-soft" type="button" data-toggle="${id}"><i class="fa-solid fa-user-lock"></i> Deactivate</button>`
                : `<button class="btn btn-success" type="button" data-toggle="${id}"><i class="fa-solid fa-user-check"></i> Reactivate</button>`;
        }
        return H.isActive(c)
            ? `<button class="icon-act act-danger" type="button" data-toggle="${id}" title="Deactivate" aria-label="Deactivate ${esc(H.fullName(c))}"><i class="fa-solid fa-user-lock"></i></button>`
            : `<button class="icon-act act-ok" type="button" data-toggle="${id}" title="Reactivate" aria-label="Reactivate ${esc(H.fullName(c))}"><i class="fa-solid fa-user-check"></i></button>`;
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="6">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load candidates", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-solid fa-user-graduate", state.list.length ? "No candidates match" : "No candidates yet",
            state.list.length ? "Try another filter or search." : (H.isSub ? "No candidates are linked to your industry yet." : "Candidates who register will appear here.")));

        body.innerHTML = list.map(c => `
            <tr class="${H.isActive(c) ? "" : "is-inactive"}">
                <td data-main>
                    <div class="person">
                        <span class="avatar ${H.avatarVariant(c.email)}">${esc(H.initialsFrom(H.fullName(c), "C"))}</span>
                        <div class="person-text"><strong>${esc(H.fullName(c))}</strong><span>${esc(c.email || "—")}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Phone">${c.contactNumber ? esc(c.contactNumber) : `<span class="cell-sub">Not provided</span>`}</td>
                <td data-extra data-label="NIC">${c.nic ? esc(c.nic) : `<span class="cell-sub">—</span>`}</td>
                <td data-extra data-label="Email">${verifyPill(c)}</td>
                <td data-status>${H.activePill(c)}</td>
                <td data-actions><div class="row-actions">
                    ${toggleBtn(c)}
                    <button class="icon-act" type="button" data-view="${esc(c.candidateId)}" title="View" aria-label="View ${esc(H.fullName(c))}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }


    function renderDetails(c) {
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(c.email)}">${esc(H.initialsFrom(H.fullName(c), "C"))}</span>
            <div>
                <span class="kicker">Candidate #${esc(c.candidateId)}</span>
                <h2 id="details-title">${esc(H.fullName(c))}</h2>
                <div class="badge-row">${H.activePill(c)}${verifyPill(c)}</div>
            </div>`;
        $("details-body").innerHTML = `
            <div class="info-grid">
                <div class="info"><span>First name</span><strong>${esc(c.firstName || "—")}</strong></div>
                <div class="info"><span>Last name</span><strong>${esc(c.lastName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : "—"}</strong></div>
                <div class="info"><span>Contact number</span><strong>${esc(c.contactNumber || "Not provided")}</strong></div>
                <div class="info"><span>NIC</span><strong>${esc(c.nic || "Not provided")}</strong></div>
                <div class="info"><span>Email verification</span><strong>${c.emailVerified ? "Verified" : "Not verified"}</strong></div>
            </div>
            ${H.isActive(c) ? "" : `<div class="details-note is-bad"><i class="fa-solid fa-user-lock"></i><span>This account is deactivated — the candidate can't sign in.</span></div>`}
            ${!canToggle ? `<div class="details-note"><i class="fa-solid fa-circle-info"></i><span>Only the Main Admin can activate or deactivate candidate accounts.</span></div>` : ""}`;
        $("details-actions").innerHTML = `${toggleBtn(c, true)}<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.list.find(c => String(c.candidateId) === String(id));
        state.current = local || null;
        if (local) renderDetails(local);
        else { $("details-identity").innerHTML = `<div><span class="kicker">Candidate</span><h2 id="details-title">Loading…</h2></div>`; $("details-body").innerHTML = H.skeleton(2); $("details-actions").innerHTML = ""; }
        H.openLayer("details-modal");
        H.setParam("view", id);
        try {
            const fresh = await H.api(`/admin/candidates/${encodeURIComponent(id)}`);
            if (fresh && typeof fresh === "object") {
                state.current = { ...(local || {}), ...fresh };
                if ($("details-modal").classList.contains("is-open")) renderDetails(state.current);
            }
        } catch (error) {
            if (!local) { H.showError(error, "Couldn't load candidate."); H.closeLayer("details-modal"); }
        }
    }
    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });


    async function toggle(id, button) {
        const c = state.list.find(x => String(x.candidateId) === String(id)) || state.current;
        if (!c || !canToggle) return;
        const activate = !H.isActive(c);
        const ok = await H.confirmDialog({
            title: activate ? "Reactivate this candidate?" : "Deactivate this candidate?",
            message: `${H.fullName(c)} (${c.email || "no email"}). ` + (activate ? "They will be able to sign in again." : "They won't be able to sign in or apply for jobs."),
            confirmText: activate ? "Reactivate" : "Deactivate",
            tone: activate ? "success" : "danger",
            icon: activate ? "fa-user-check" : "fa-user-lock"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/candidates/${encodeURIComponent(id)}/${activate ? "reactivate" : "deactivate"}`, { method: "PUT" });
            state.list.forEach(x => { if (String(x.candidateId) === String(id)) x.active = activate; });
            if (state.current && String(state.current.candidateId) === String(id)) { state.current.active = activate; renderDetails(state.current); }
            renderAll();
            H.toast(activate ? "Candidate reactivated." : "Candidate deactivated.");
        } catch (error) {
            H.showError(error, "Unable to update candidate.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    async function load(force = false) {
        try { state.list = await H.data.candidates(force); state.error = ""; }
        catch (error) { state.error = error.message || "Please try again."; H.showError(error, "Couldn't load candidates."); }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]"); if (!b) return;
        state.tab = b.dataset.tab; H.setParam("status", state.tab === "ALL" ? null : state.tab);
        renderTabs(); renderList();
    });
    $("verify-select").addEventListener("change", e => { state.verify = e.target.value; renderList(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const v = e.target.closest("[data-view]");
        if (v) { openDetails(v.dataset.view); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) toggle(tg.dataset.toggle, tg);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => { await load(); if (H.param("view")) openDetails(H.param("view")); })();
})();