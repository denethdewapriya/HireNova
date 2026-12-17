/* =====================================================
   HIRENOVA — INDUSTRIES (Main Admin)
   GET  /api/industries
   POST /api/industries                 { industryName, description, active: true }
   PUT  /api/industries/{id}            { industryName, description, active: <unchanged> }
   PUT  /api/industries/{id}/activate | /deactivate
   DELETE /api/industries/{id}          (only when nothing uses the industry)
   (+ sub admins / staff / requests only to show counts)

   Deep links: ?new=1  ?view={industryId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["MAIN_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const state = {
        industries: [], subAdmins: [], officers: [], interviewers: [], requests: [],
        loading: true, error: "", tab: "ALL", search: "", editing: null
    };

    const byIndustry = (list, id, getter = H.industryIdOf) => list.filter(x => String(getter(x)) === String(id));
    const adminsOf = (id) => byIndustry(state.subAdmins, id);


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const list = state.industries;
        const active = list.filter(i => i.active !== false);
        H.animateCount($("stat-total"), list.length);
        H.animateCount($("stat-active"), active.length);
        H.animateCount($("stat-inactive"), list.length - active.length);
        H.animateCount($("stat-unassigned"), active.filter(i => !adminsOf(i.industryId).some(H.isActive)).length);
    }

    function renderTabs() {
        const list = state.industries;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: list.length },
            { key: "ACTIVE", label: "Active", count: list.filter(i => i.active !== false).length },
            { key: "INACTIVE", label: "Inactive", count: list.filter(i => i.active === false).length },
            { key: "UNASSIGNED", label: "No sub admin", count: list.filter(i => !adminsOf(i.industryId).length).length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.industries.filter(i => {
            if (state.tab === "ACTIVE" && i.active === false) return false;
            if (state.tab === "INACTIVE" && i.active !== false) return false;
            if (state.tab === "UNASSIGNED" && adminsOf(i.industryId).length) return false;
            return !q || `${i.industryName} ${i.description || ""}`.toLowerCase().includes(q);
        }).sort((a, b) => String(a.industryName || "").localeCompare(String(b.industryName || "")));
    }

    function card(i) {
        const id = i.industryId;
        const admins = adminsOf(id);
        const off = i.active === false;
        return `
            <article class="ind-card ${off ? "is-off" : ""}">
                <div class="ind-top">
                    <span class="ind-icon"><i class="fa-solid fa-layer-group"></i></span>
                    <div class="ind-title">
                        <h3>${esc(i.industryName || "Industry")}</h3>
                        <span>#${esc(id)}</span>
                    </div>
                    ${H.statusPill(off ? "INACTIVE" : "ACTIVE")}
                </div>
                <p class="ind-desc">${esc(i.description || "No description yet.")}</p>

                <div class="ind-stats">
                    <div><strong>${byIndustry(state.officers, id).length}</strong><span>Recruitment officers</span></div>
                    <div><strong>${byIndustry(state.interviewers, id).length}</strong><span>Interviewers</span></div>
                    <div><strong>${byIndustry(state.requests, id, H.req.industryId).length}</strong><span>Requests</span></div>
                </div>

                <div class="ind-admins">
                    ${admins.length
                        ? admins.map(a => `<span class="admin-chip ${a.active === false ? "is-off" : ""}" title="${esc(a.email || "")}">
                                <span class="avatar avatar-xs ${H.avatarVariant(a.email)}">${esc(H.initialsFrom(H.fullName(a), "SA"))}</span>${esc(H.fullName(a))}</span>`).join("")
                        : `<span class="warn-text"><i class="fa-solid fa-user-slash"></i> No sub admin assigned</span>`}
                </div>

                <div class="ind-foot">
                    ${off ? `<button class="btn btn-success btn-sm" type="button" data-toggle="${esc(id)}"><i class="fa-solid fa-power-off"></i> Activate</button>`
                          : `<button class="btn btn-danger-soft btn-sm" type="button" data-toggle="${esc(id)}"><i class="fa-solid fa-power-off"></i> Deactivate</button>`}
                    <span class="foot-spacer"></span>
                    ${!off ? `<a class="icon-act" href="admin-manage-sub-admins.html?new=1&industry=${encodeURIComponent(id)}" title="Assign a sub admin" aria-label="Assign a sub admin to ${esc(i.industryName)}"><i class="fa-solid fa-user-plus"></i></a>` : ""}
                    <button class="icon-act" type="button" data-edit="${esc(id)}" title="Edit" aria-label="Edit ${esc(i.industryName)}"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-act act-danger" type="button" data-delete="${esc(id)}" title="Delete" aria-label="Delete ${esc(i.industryName)}"><i class="fa-solid fa-trash"></i></button>
                    <button class="icon-act" type="button" data-view="${esc(id)}" title="View" aria-label="View ${esc(i.industryName)}"><i class="fa-regular fa-eye"></i></button>
                </div>
            </article>`;
    }

    function renderList() {
        const box = $("list");
        if (state.loading) { box.innerHTML = H.skeleton(3); return; }
        if (state.error && !state.industries.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load industries", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }
        const list = filtered();
        box.innerHTML = list.length ? list.map(card).join("")
            : H.emptyState("fa-solid fa-layer-group", state.industries.length ? "No industries match" : "No industries yet",
                state.industries.length ? "Try another filter." : "Create the first industry.",
                state.industries.length ? "" : `<button class="btn btn-primary btn-sm" type="button" data-new><i class="fa-solid fa-plus"></i> New industry</button>`);
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }


    // =====================================================
    // DETAILS
    // =====================================================

    function openDetails(id) {
        const i = state.industries.find(x => String(x.industryId) === String(id));
        if (!i) return;
        const admins = adminsOf(id);
        const officers = byIndustry(state.officers, id);
        const interviewers = byIndustry(state.interviewers, id);
        const person = (p, extra = "") => `
            <div class="mini-row">
                <span class="avatar avatar-sm ${H.avatarVariant(p.email)}">${esc(H.initialsFrom(H.fullName(p), "?"))}</span>
                <div class="mini-main"><strong>${esc(H.fullName(p))}</strong><span>${esc(p.email || "")}${extra}</span></div>
                ${H.activePill(p)}
            </div>`;

        $("details-identity").innerHTML = `
            <span class="ind-icon ind-icon-lg"><i class="fa-solid fa-layer-group"></i></span>
            <div>
                <span class="kicker">Industry #${esc(id)}</span>
                <h2 id="details-title">${esc(i.industryName)}</h2>
                <div class="badge-row">${H.statusPill(i.active === false ? "INACTIVE" : "ACTIVE")}</div>
            </div>`;
        $("details-body").innerHTML = `
            <div class="text-block ${i.description ? "" : "is-empty"}">${esc(i.description || "No description.")}</div>
            <div class="section-label mt">Sub admins (${admins.length})</div>
            <div class="mini-list">${admins.length ? admins.map(a => person(a)).join("") : `<p class="cell-sub">No sub admin assigned yet.</p>`}</div>
            <div class="section-label mt">Recruitment officers (${officers.length})</div>
            <div class="mini-list">${officers.length ? officers.map(o => person(o)).join("") : `<p class="cell-sub">None yet — the sub admin creates them.</p>`}</div>
            <div class="section-label mt">Interviewers (${interviewers.length})</div>
            <div class="mini-list">${interviewers.length ? interviewers.map(o => person(o)).join("") : `<p class="cell-sub">None yet — the sub admin creates them.</p>`}</div>`;
        $("details-actions").innerHTML = `
            <button class="btn btn-danger-soft" type="button" data-delete="${esc(id)}"><i class="fa-solid fa-trash"></i> Delete</button>
            <button class="btn btn-light" type="button" data-edit="${esc(id)}"><i class="fa-solid fa-pen"></i> Edit</button>
            <span class="foot-spacer"></span>
            <button class="btn btn-light" type="button" data-close-details>Close</button>`;
        H.openLayer("details-modal");
        H.setParam("view", id);
    }
    $("details-modal").addEventListener("layer:close", () => H.setParam("view", null));


    // =====================================================
    // CREATE / EDIT / ACTIVATE / DEACTIVATE
    // =====================================================

    const form = $("entity-form");

    function openForm(industry = null) {
        state.editing = industry;
        form.reset();
        H.clearFieldErrors(form);
        $("form-kicker").textContent = industry ? `Industry #${industry.industryId}` : "New industry";
        $("form-title").textContent = industry ? "Edit industry" : "Create industry";
        $("form-submit").innerHTML = industry ? `<i class="fa-solid fa-floppy-disk"></i> Save changes` : `<i class="fa-solid fa-check"></i> Create industry`;
        if (industry) {
            $("f-name").value = industry.industryName || "";
            $("f-description").value = industry.description || "";
        }
        H.closeLayer("details-modal");
        H.openLayer("form-modal");
    }

    // ---- Validation rules (same as the backend: IndustryRequestDTO) ----
    HNV.attach(form, {
        "f-name": HNV.length(2, 60, "Industry name"),
        "f-description": HNV.length(0, 500, "Description")
    }, { industryName: "f-name", description: "f-description" });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        const name = $("f-name").value.trim();
        const ok = H.validateForm(form, input => {
            if (input.id !== "f-name") return "";
            const dup = state.industries.find(i => String(i.industryName || "").trim().toLowerCase() === name.toLowerCase()
                && String(i.industryId) !== String(state.editing?.industryId));
            return dup ? "An industry with this name already exists." : "";
        });
        if (!ok) return;

        const editing = state.editing;
        const payload = {
            industryName: name,
            description: $("f-description").value.trim(),
            // keep the current status on edit (PUT replaces the whole object)
            active: editing ? editing.active !== false : true
        };
        const btn = $("form-submit");
        H.setLoading(btn, true, "Saving…");
        try {
            await H.api(editing ? `/industries/${encodeURIComponent(editing.industryId)}` : "/industries",
                { method: editing ? "PUT" : "POST", body: payload });
            H.closeLayer("form-modal");
            H.toast(editing ? "Industry updated." : `Industry "${name}" created. Now assign a sub admin to it.`);
            await load(true);
        } catch (error) {
            HNV.showServerErrors(form, error);
            H.showError(error, "Unable to save industry.");
        } finally {
            H.setLoading(btn, false);
        }
    });

    async function toggle(id, button) {
        const i = state.industries.find(x => String(x.industryId) === String(id));
        if (!i) return;
        const activate = i.active === false;
        const ok = await H.confirmDialog({
            title: activate ? `Activate ${i.industryName}?` : `Deactivate ${i.industryName}?`,
            message: activate ? "It will be available again for employers, candidates and new staff."
                : "Employers and candidates won't be able to pick it, and its sub admin can't create new staff.",
            confirmText: activate ? "Activate" : "Deactivate",
            tone: activate ? "success" : "danger",
            icon: "fa-power-off"
        });
        if (!ok) return;
        H.setLoading(button, true, activate ? "Activating…" : "Deactivating…");
        try {
            await H.api(`/industries/${encodeURIComponent(id)}/${activate ? "activate" : "deactivate"}`, { method: "PUT" });
            i.active = activate;
            renderAll();
            H.toast(activate ? "Industry activated." : "Industry deactivated.");
        } catch (error) {
            H.showError(error, "Unable to update industry.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // What still uses this industry (what the page can see)
    function usage(id) {
        const parts = [];
        const add = (n, label) => { if (n) parts.push(H.plural(n, label)); };
        add(adminsOf(id).length, "sub admin");
        add(byIndustry(state.officers, id).length, "recruitment officer");
        add(byIndustry(state.interviewers, id).length, "interviewer");
        add(byIndustry(state.requests, id, H.req.industryId).length, "recruitment request");
        return parts;
    }

    async function remove(id, button) {
        const i = state.industries.find(x => String(x.industryId) === String(id));
        if (!i) return;
        const used = usage(id);

        if (used.length) {
            // Can't delete — offer to deactivate instead
            if (i.active === false) {
                H.toast(`${i.industryName} is still used by ${used.join(", ")}, so it can't be deleted. It's already inactive.`, "info");
                return;
            }
            const ok = await H.confirmDialog({
                title: `${i.industryName} is in use`,
                message: `It is used by ${used.join(", ")}, so it can't be deleted. You can deactivate it instead — it will be hidden from employers and candidates.`,
                confirmText: "Deactivate instead",
                tone: "danger",
                icon: "fa-power-off"
            });
            if (!ok) return;
            H.setLoading(button, true, "…");
            try {
                await H.api(`/industries/${encodeURIComponent(id)}/deactivate`, { method: "PUT" });
                i.active = false;
                renderAll();
                H.toast("Industry deactivated.");
            } catch (error) {
                H.showError(error, "Unable to deactivate industry.");
            } finally {
                if (document.body.contains(button)) H.setLoading(button, false);
            }
            return;
        }

        const ok = await H.confirmDialog({
            title: `Delete ${i.industryName}?`,
            message: "This permanently removes the industry. This can't be undone.",
            confirmText: "Delete industry",
            tone: "danger",
            icon: "fa-trash"
        });
        if (!ok) return;
        H.setLoading(button, true, "Deleting…");
        try {
            await H.api(`/industries/${encodeURIComponent(id)}`, { method: "DELETE" });
            state.industries = state.industries.filter(x => String(x.industryId) !== String(id));
            H.closeLayer("details-modal");
            renderAll();
            H.toast(`Industry "${i.industryName}" deleted.`);
            H.data.industries(true).catch(() => {});
        } catch (error) {
            // e.g. candidates / employers still linked — the server explains why
            H.showError(error, "Unable to delete industry.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // =====================================================
    // LOAD + EVENTS
    // =====================================================

    async function load(force = false) {
        try {
            state.industries = await H.data.industries(force);
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Couldn't load industries.");
        }
        const safe = (p) => p.catch(() => []);
        [state.subAdmins, state.officers, state.interviewers, state.requests] = await Promise.all([
            safe(H.data.subAdmins(force)), safe(H.data.officers(force)), safe(H.data.interviewers(force)), safe(H.data.requests(force))
        ]);
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        renderTabs(); renderList();
    });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("new-btn").addEventListener("click", () => openForm());
    $("refresh-btn").addEventListener("click", async e => {
        const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false);
    });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-new]")) { openForm(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const edit = e.target.closest("[data-edit]");
        if (edit) { openForm(state.industries.find(x => String(x.industryId) === edit.dataset.edit)); return; }
        const view = e.target.closest("[data-view]");
        if (view) { openDetails(view.dataset.view); return; }
        const del = e.target.closest("[data-delete]");
        if (del) { remove(del.dataset.delete, del); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) toggle(tg.dataset.toggle, tg);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => {
        await load();
        if (H.param("new")) { H.setParam("new", null); openForm(); }
        else if (H.param("view")) openDetails(H.param("view"));
    })();
})();