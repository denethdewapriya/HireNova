/* =====================================================
   HIRENOVA — SUB ADMINS (Main Admin)
   GET  /api/admin/sub-admins
   POST /api/admin/sub-admins                 { firstName, lastName, email, password, industryId }
   PUT  /api/admin/sub-admins/{id}            { firstName, lastName, industryId }   (backend update)
   PUT  /api/admin/sub-admins/{id}/activate | /deactivate                         (backend update)
   DELETE /api/admin/sub-admins/{id}          delete for good (Main Admin)
   GET  /api/industries

   Deep links: ?new=1  ?new=1&industry={industryId}
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["MAIN_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const state = { admins: [], industries: [], loading: true, error: "", tab: "ALL", search: "", industry: "", editing: null };

    const industryName = (a) => H.industryNameOf(a)
        || state.industries.find(i => String(i.industryId) === String(H.industryIdOf(a)))?.industryName || "";


    // =====================================================
    // RENDER
    // =====================================================

    function renderStats() {
        const list = state.admins;
        const active = list.filter(H.isActive).length;
        H.animateCount($("stat-total"), list.length);
        H.animateCount($("stat-active"), active);
        H.animateCount($("stat-inactive"), list.length - active);
        const activeInd = state.industries.filter(i => i.active !== false);
        const covered = activeInd.filter(i => list.some(a => H.isActive(a) && String(H.industryIdOf(a)) === String(i.industryId)));
        H.animateCount($("stat-covered"), covered.length);
        $("stat-covered-foot").textContent = `of ${H.plural(activeInd.length, "active industry")}`;

        const missing = activeInd.filter(i => !covered.includes(i));
        const note = $("unassigned-note");
        note.hidden = !missing.length;
        note.innerHTML = missing.length ? `<i class="fa-solid fa-triangle-exclamation"></i>
            <span><strong>${esc(missing.map(i => i.industryName).join(", "))}</strong> ${missing.length === 1 ? "has" : "have"} no active sub admin.
            <button class="link-btn" type="button" data-new-for="${esc(missing[0].industryId)}">Assign one <i class="fa-solid fa-arrow-right"></i></button></span>` : "";
    }

    function renderIndustryOptions() {
        const sel = $("industry-select");
        sel.innerHTML = `<option value="">All industries</option>` + state.industries
            .map(i => `<option value="${esc(i.industryId)}">${esc(i.industryName)}${i.active === false ? " (inactive)" : ""}</option>`).join("");
        sel.value = state.industry;
    }

    function renderTabs() {
        const l = state.admins;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "ACTIVE", label: "Active", count: l.filter(H.isActive).length },
            { key: "INACTIVE", label: "Inactive", count: l.filter(a => !H.isActive(a)).length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.admins.filter(a => {
            if (state.tab === "ACTIVE" && !H.isActive(a)) return false;
            if (state.tab === "INACTIVE" && H.isActive(a)) return false;
            if (state.industry && String(H.industryIdOf(a)) !== state.industry) return false;
            return !q || `${H.fullName(a)} ${a.email} ${industryName(a)}`.toLowerCase().includes(q);
        }).sort((a, b) => H.fullName(a).localeCompare(H.fullName(b)));
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="4">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(3));
        if (state.error && !state.admins.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load sub admins", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-solid fa-user-shield", state.admins.length ? "No sub admins match" : "No sub admins yet",
            state.admins.length ? "Try another filter." : "Create one for each industry.",
            state.admins.length ? "" : `<button class="btn btn-primary btn-sm" type="button" data-new><i class="fa-solid fa-user-plus"></i> Add sub admin</button>`));

        body.innerHTML = list.map(a => {
            const id = esc(a.adminId);
            return `
                <tr>
                    <td data-main>
                        <div class="person">
                            <span class="avatar ${H.avatarVariant(a.email)}">${esc(H.initialsFrom(H.fullName(a), "SA"))}</span>
                            <div class="person-text"><strong>${esc(H.fullName(a))}</strong><span>${esc(a.email || "—")}</span></div>
                        </div>
                    </td>
                    <td data-extra data-label="Industry">${H.industryChip(industryName(a))}</td>
                    <td data-status>${H.activePill(a)}</td>
                    <td data-actions>
                        <div class="row-actions">
                            ${H.isActive(a)
                                ? `<button class="icon-act act-danger" type="button" data-toggle="${id}" title="Deactivate" aria-label="Deactivate ${esc(H.fullName(a))}"><i class="fa-solid fa-user-lock"></i></button>`
                                : `<button class="icon-act act-ok" type="button" data-toggle="${id}" title="Activate" aria-label="Activate ${esc(H.fullName(a))}"><i class="fa-solid fa-user-check"></i></button>`}
                            <button class="icon-act" type="button" data-edit="${id}" title="Edit" aria-label="Edit ${esc(H.fullName(a))}"><i class="fa-solid fa-pen"></i></button>
                            <button class="icon-act act-danger" type="button" data-remove="${id}" title="Delete" aria-label="Delete ${esc(H.fullName(a))}"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </td>
                </tr>`;
        }).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }


    // =====================================================
    // FORM (create + edit)
    // =====================================================

    const form = $("entity-form");

    function fillIndustrySelect(selected) {
        const active = state.industries.filter(i => i.active !== false);
        $("f-industry").innerHTML = `<option value="">Select industry</option>` + active.map(i => {
            const taken = state.admins.filter(a => H.isActive(a) && String(H.industryIdOf(a)) === String(i.industryId)
                && String(a.adminId) !== String(state.editing?.adminId)).length;
            return `<option value="${esc(i.industryId)}">${esc(i.industryName)}${taken ? ` — already has ${taken} sub admin${taken > 1 ? "s" : ""}` : ""}</option>`;
        }).join("");
        if (selected != null) $("f-industry").value = String(selected);
    }

    function openForm(admin = null, industryId = null) {
        if (!state.industries.some(i => i.active !== false)) {
            H.toast("Create or activate an industry first.", "info");
            return;
        }
        state.editing = admin;
        form.reset();
        H.clearFieldErrors(form);
        const creating = !admin;
        form.querySelectorAll("[data-create-only]").forEach(el => {
            el.hidden = !creating;
            el.querySelectorAll("input").forEach(i => { i.disabled = !creating; });
        });
        $("form-kicker").textContent = creating ? "New sub admin" : `Sub admin #${admin.adminId}`;
        $("form-title").textContent = creating ? "Add sub admin" : "Edit sub admin";
        $("form-subtitle").textContent = creating ? "They will manage one industry." : admin.email || "";
        $("form-submit").innerHTML = creating ? `<i class="fa-solid fa-check"></i> Create sub admin` : `<i class="fa-solid fa-floppy-disk"></i> Save changes`;
        fillIndustrySelect(admin ? H.industryIdOf(admin) : industryId);
        if (admin) {
            $("f-first").value = admin.firstName || "";
            $("f-last").value = admin.lastName || "";
        }
        H.openLayer("form-modal");
    }

    // ---- Validation rules (same as the backend: AdminCreateSubAdminDTO / AdminUpdateSubAdminDTO) ----
    HNV.attach(form, {
        "f-first": "name",
        "f-last": "name",
        "f-email": "email",
        "f-password": "password"
    }, { firstName: "f-first", lastName: "f-last", email: "f-email", password: "f-password", industryId: "f-industry" });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        const creating = !state.editing;
        const ok = H.validateForm(form, input => {
            if (input.id === "f-email" && !H.EMAIL_RE.test(input.value.trim())) return "Enter a valid email address.";
            if (input.id === "f-email" && state.admins.some(a => String(a.email || "").toLowerCase() === input.value.trim().toLowerCase())) return "A sub admin with this email already exists.";
            if (input.id === "f-password2" && input.value !== $("f-password").value) return "Passwords don't match.";
            return "";
        });
        if (!ok) return;

        const btn = $("form-submit");
        H.setLoading(btn, true, "Saving…");
        try {
            if (creating) {
                await H.api("/admin/sub-admins", { method: "POST", body: {
                    firstName: $("f-first").value.trim(),
                    lastName: $("f-last").value.trim(),
                    email: $("f-email").value.trim(),
                    password: $("f-password").value,
                    industryId: Number($("f-industry").value)
                } });
                H.toast("Sub admin created. Share the email and password with them.");
            } else {
                await H.api(`/admin/sub-admins/${encodeURIComponent(state.editing.adminId)}`, { method: "PUT", body: {
                    firstName: $("f-first").value.trim(),
                    lastName: $("f-last").value.trim(),
                    industryId: Number($("f-industry").value)
                } });
                H.toast("Sub admin updated.");
            }
            H.closeLayer("form-modal");
            await load(true);
        } catch (error) {
            HNV.showServerErrors(form, error);
            H.showError(error, "Unable to save sub admin.");
        } finally {
            H.setLoading(btn, false);
        }
    });

    async function toggle(id, button) {
        const a = state.admins.find(x => String(x.adminId) === String(id));
        if (!a) return;
        const activate = !H.isActive(a);
        const ok = await H.confirmDialog({
            title: activate ? "Activate this sub admin?" : "Deactivate this sub admin?",
            message: `${H.fullName(a)} (${industryName(a) || "no industry"}). ` + (activate ? "They will be able to sign in again." : "They won't be able to sign in until you activate them."),
            confirmText: activate ? "Activate" : "Deactivate",
            tone: activate ? "success" : "danger",
            icon: activate ? "fa-user-check" : "fa-user-lock"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/sub-admins/${encodeURIComponent(id)}/${activate ? "activate" : "deactivate"}`, { method: "PUT" });
            a.active = activate;
            renderAll();
            H.toast(activate ? "Sub admin activated." : "Sub admin deactivated.");
        } catch (error) {
            H.showError(error, "Unable to update sub admin.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    async function remove(id, button) {
        const a = state.admins.find(x => String(x.adminId) === String(id));
        if (!a) return;
        const ok = await H.confirmDialog({
            title: "Delete this sub admin?",
            message: `${H.fullName(a)} (${industryName(a) || "no industry"}) will be permanently deleted and can't be undone. Until you assign a new sub admin, nobody will manage that industry's staff. If you only want to stop them signing in, use Deactivate instead.`,
            confirmText: "Delete",
            tone: "danger",
            icon: "fa-trash"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/sub-admins/${encodeURIComponent(id)}`, { method: "DELETE" });
            state.admins = state.admins.filter(x => String(x.adminId) !== String(id));
            renderAll();
            H.toast("Sub admin deleted.");
        } catch (error) {
            H.showError(error, "Unable to delete sub admin.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // =====================================================
    // LOAD + EVENTS
    // =====================================================

    async function load(force = false) {
        try {
            [state.admins, state.industries] = await Promise.all([H.data.subAdmins(force), H.data.industries(force)]);
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Couldn't load sub admins.");
        }
        state.loading = false;
        renderIndustryOptions();
        renderAll();
    }

    $("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (!b) return; state.tab = b.dataset.tab; renderTabs(); renderList(); });
    $("industry-select").addEventListener("change", e => { state.industry = e.target.value; renderList(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("new-btn").addEventListener("click", () => openForm());
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    document.querySelector(".content").addEventListener("click", e => {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-new]")) { openForm(); return; }
        const nf = e.target.closest("[data-new-for]");
        if (nf) { openForm(null, nf.dataset.newFor); return; }
        const ed = e.target.closest("[data-edit]");
        if (ed) { openForm(state.admins.find(a => String(a.adminId) === ed.dataset.edit)); return; }
        const rmv = e.target.closest("[data-remove]");
        if (rmv) { remove(rmv.dataset.remove, rmv); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) toggle(tg.dataset.toggle, tg);
    });

    renderList();
    (async () => {
        await load();
        if (H.param("new")) {
            const ind = H.param("industry");
            H.setParam("new", null); H.setParam("industry", null);
            openForm(null, ind);
        }
    })();
})();