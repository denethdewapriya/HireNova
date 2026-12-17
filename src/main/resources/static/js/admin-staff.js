/* =====================================================
   HIRENOVA — ADMIN · STAFF PAGE (shared)
   Used by admin-recruitment-officers.js and admin-interviewers.js

   MAIN ADMIN : view all (read-only), filter by industry
   SUB ADMIN  : create / edit / deactivate / reactivate — own industry only

   GET    {endpoint}                 list
   GET    {endpoint}/{id}            details
   POST   {endpoint}                 { firstName, lastName, email, password, contactNumber }  (backend update)
   PUT    {endpoint}/{id}            { firstName, lastName, contactNumber }                   (backend update)
   DELETE {endpoint}/{id}            deactivate (existing)
   DELETE {endpoint}/{id}/permanent  delete for good (sub admin, own industry)
   PUT    {endpoint}/{id}/reactivate                                                          (backend update)

   Deep links: ?new=1  ?view={id}
   ===================================================== */

window.HireNovaStaffPage = function (config) {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;
    const canManage = H.isSub;

    const state = { list: [], industries: [], loading: true, error: "", tab: "ALL", search: "", industry: "", editing: null };

    const industryName = (x) => H.industryNameOf(x)
        || state.industries.find(i => String(i.industryId) === String(H.industryIdOf(x)))?.industryName || "";


    // =====================================================
    // RENDER
    // =====================================================

    function scoped() {
        return state.industry ? state.list.filter(x => String(H.industryIdOf(x)) === state.industry) : state.list;
    }

    function renderStats() {
        const l = scoped();
        const active = l.filter(H.isActive).length;
        H.animateCount($("stat-total"), l.length);
        H.animateCount($("stat-active"), active);
        H.animateCount($("stat-inactive"), l.length - active);
        const inds = new Set(state.list.map(x => H.industryIdOf(x)).filter(v => v != null));
        H.animateCount($("stat-industries"), inds.size);
        $("stat-industries-foot").textContent = H.isMain ? "Industries with staff" : "Your industry";
        $("stat-total-foot").textContent = state.industry ? `In ${state.industries.find(i => String(i.industryId) === state.industry)?.industryName || "industry"}` : (H.isMain ? "All industries" : "In your industry");
    }

    function renderTabs() {
        const l = scoped();
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "ACTIVE", label: "Active", count: l.filter(H.isActive).length },
            { key: "INACTIVE", label: "Inactive", count: l.filter(x => !H.isActive(x)).length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return scoped().filter(x => {
            if (state.tab === "ACTIVE" && !H.isActive(x)) return false;
            if (state.tab === "INACTIVE" && H.isActive(x)) return false;
            return !q || `${H.fullName(x)} ${x.email || ""} ${x.contactNumber || ""} ${industryName(x)}`.toLowerCase().includes(q);
        }).sort((a, b) => (H.isActive(b) - H.isActive(a)) || H.fullName(a).localeCompare(H.fullName(b)));
    }

    function actions(x) {
        const id = esc(H.staffId(x));
        const name = esc(H.fullName(x));
        let html = "";
        if (canManage) {
            html += `<button class="icon-act" type="button" data-edit="${id}" title="Edit" aria-label="Edit ${name}"><i class="fa-solid fa-pen"></i></button>`;
            html += H.isActive(x)
                ? `<button class="icon-act act-danger" type="button" data-toggle="${id}" title="Deactivate" aria-label="Deactivate ${name}"><i class="fa-solid fa-user-lock"></i></button>`
                : `<button class="icon-act act-ok" type="button" data-toggle="${id}" title="Reactivate" aria-label="Reactivate ${name}"><i class="fa-solid fa-user-check"></i></button>`;
            html += `<button class="icon-act act-danger" type="button" data-remove="${id}" title="Delete" aria-label="Delete ${name}"><i class="fa-solid fa-trash"></i></button>`;
        }
        html += `<button class="icon-act" type="button" data-view="${id}" title="View" aria-label="View ${name}"><i class="fa-regular fa-eye"></i></button>`;
        return html;
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="5">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", `Couldn't load ${config.title.toLowerCase()}`, state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-solid fa-users", state.list.length ? "No matches" : `No ${config.title.toLowerCase()} yet`,
            state.list.length ? "Try another filter or search." : (canManage ? `Add the first ${config.singular.toLowerCase()} for your industry.` : "Sub admins create them for their industries."),
            !state.list.length && canManage ? `<button class="btn btn-primary btn-sm" type="button" data-new><i class="fa-solid fa-user-plus"></i> Add ${config.singular.toLowerCase()}</button>` : ""));

        body.innerHTML = list.map(x => `
            <tr class="${H.isActive(x) ? "" : "is-inactive"}">
                <td data-main>
                    <div class="person">
                        <span class="avatar ${H.avatarVariant(x.email)}">${esc(H.initialsFrom(H.fullName(x), "?"))}</span>
                        <div class="person-text"><strong>${esc(H.fullName(x))}</strong><span>${esc(x.email || "—")}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Phone">${x.contactNumber ? esc(x.contactNumber) : `<span class="cell-sub">Not provided</span>`}</td>
                <td data-extra data-label="Industry">${H.industryChip(industryName(x))}</td>
                <td data-status>${H.activePill(x)}</td>
                <td data-actions><div class="row-actions">${actions(x)}</div></td>
            </tr>`).join("");
    }

    function renderIndustryOptions() {
        const sel = $("industry-select");
        if (!sel) return;
        sel.innerHTML = `<option value="">All industries</option>` + state.industries
            .map(i => `<option value="${esc(i.industryId)}">${esc(i.industryName)}</option>`).join("");
        sel.value = state.industry;
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }


    // =====================================================
    // DETAILS
    // =====================================================

    let current = null;

    function renderDetails(x) {
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(x.email)}">${esc(H.initialsFrom(H.fullName(x), "?"))}</span>
            <div>
                <span class="kicker">${esc(config.singular)} #${esc(H.staffId(x))}</span>
                <h2 id="details-title">${esc(H.fullName(x))}</h2>
                <div class="badge-row">${H.activePill(x)}${industryName(x) ? H.industryChip(industryName(x)) : ""}</div>
            </div>`;
        $("details-body").innerHTML = `
            <div class="info-grid">
                <div class="info"><span>First name</span><strong>${esc(x.firstName || "—")}</strong></div>
                <div class="info"><span>Last name</span><strong>${esc(x.lastName || "—")}</strong></div>
                <div class="info"><span>Email</span><strong>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : "—"}</strong></div>
                <div class="info"><span>Contact number</span><strong>${esc(x.contactNumber || "—")}</strong></div>
                <div class="info"><span>Industry</span><strong>${esc(industryName(x) || "—")}</strong></div>
                <div class="info"><span>Account</span><strong>${!H.hasActiveFlag(x) ? "Unknown" : H.isActive(x) ? "Active — can sign in" : "Inactive — can't sign in"}</strong></div>
            </div>
            ${!canManage ? `<div class="details-note"><i class="fa-solid fa-circle-info"></i><span>Only the sub admin of this industry can edit or deactivate this account.</span></div>` : ""}`;
        $("details-actions").innerHTML = canManage ? `
            ${H.isActive(x)
                ? `<button class="btn btn-danger-soft" type="button" data-toggle="${esc(H.staffId(x))}"><i class="fa-solid fa-user-lock"></i> Deactivate</button>`
                : `<button class="btn btn-success" type="button" data-toggle="${esc(H.staffId(x))}"><i class="fa-solid fa-user-check"></i> Reactivate</button>`}
            <button class="btn btn-danger-soft" type="button" data-remove="${esc(H.staffId(x))}"><i class="fa-solid fa-trash"></i> Delete</button>
            <span class="foot-spacer"></span>
            <button class="btn btn-light" type="button" data-close-details>Close</button>
            <button class="btn btn-primary" type="button" data-edit="${esc(H.staffId(x))}"><i class="fa-solid fa-pen"></i> Edit</button>`
            : `<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.list.find(x => String(H.staffId(x)) === String(id));
        current = local || null;
        if (local) renderDetails(local);
        else {
            $("details-identity").innerHTML = `<div><span class="kicker">${esc(config.singular)}</span><h2 id="details-title">Loading…</h2></div>`;
            $("details-body").innerHTML = H.skeleton(2);
            $("details-actions").innerHTML = "";
        }
        H.openLayer("details-modal");
        H.setParam("view", id);
        try {
            const fresh = await H.api(`${config.endpoint}/${encodeURIComponent(id)}`);
            if (fresh && typeof fresh === "object") {
                current = { ...(local || {}), ...fresh };
                if ($("details-modal").classList.contains("is-open")) renderDetails(current);
            }
        } catch (error) {
            if (!local) { H.showError(error, "Couldn't load details."); H.closeLayer("details-modal"); }
        }
    }
    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); current = null; });


    // =====================================================
    // CREATE / EDIT / DEACTIVATE / REACTIVATE  (Sub Admin)
    // =====================================================

    const form = $("entity-form");

    function openForm(x = null) {
        if (!canManage) return;
        state.editing = x;
        form.reset();
        H.clearFieldErrors(form);
        const creating = !x;
        form.querySelectorAll("[data-create-only]").forEach(el => {
            el.hidden = !creating;
            el.querySelectorAll("input").forEach(i => { i.disabled = !creating; });
        });
        $("f-email").disabled = !creating;
        $("email-hint").textContent = creating ? "Used to sign in. Can't be changed later." : "Email can't be changed.";
        $("form-kicker").textContent = creating ? `New ${config.singular.toLowerCase()}` : `${config.singular} #${H.staffId(x)}`;
        $("form-title").textContent = creating ? `Add ${config.singular.toLowerCase()}` : `Edit ${config.singular.toLowerCase()}`;
        $("form-submit").innerHTML = creating ? `<i class="fa-solid fa-check"></i> Create account` : `<i class="fa-solid fa-floppy-disk"></i> Save changes`;
        if (x) {
            $("f-first").value = x.firstName || "";
            $("f-last").value = x.lastName || "";
            $("f-email").value = x.email || "";
            $("f-contact").value = x.contactNumber || "";
        }
        H.closeLayer("details-modal");
        H.openLayer("form-modal");
    }

    // ---- Validation rules (same as the backend: AdminCreateStaffDTO / AdminUpdateStaffDTO) ----
    HNV.attach(form, {
        "f-first": "name",
        "f-last": "name",
        "f-email": "email",
        "f-contact": "phoneOptional",
        "f-password": "password"
    }, { firstName: "f-first", lastName: "f-last", email: "f-email", password: "f-password", contactNumber: "f-contact" });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        const creating = !state.editing;
        const ok = H.validateForm(form, input => {
            const v = input.value.trim();
            if (input.id === "f-email") {
                if (!H.EMAIL_RE.test(v)) return "Enter a valid email address.";
                if (state.list.some(x => String(x.email || "").toLowerCase() === v.toLowerCase())) return `This email is already used by another ${config.singular.toLowerCase()}.`;
            }
            if (input.id === "f-password2" && input.value !== $("f-password").value) return "Passwords don't match.";
            return "";
        });
        if (!ok) return;

        const btn = $("form-submit");
        H.setLoading(btn, true, "Saving…");
        try {
            if (creating) {
                await H.api(config.endpoint, { method: "POST", body: {
                    firstName: $("f-first").value.trim(),
                    lastName: $("f-last").value.trim(),
                    email: $("f-email").value.trim(),
                    password: $("f-password").value,
                    contactNumber: $("f-contact").value.trim()
                } });
                H.toast(`${config.singular} created. Share the email and password with them.`);
            } else {
                await H.api(`${config.endpoint}/${encodeURIComponent(H.staffId(state.editing))}`, { method: "PUT", body: {
                    firstName: $("f-first").value.trim(),
                    lastName: $("f-last").value.trim(),
                    contactNumber: $("f-contact").value.trim()
                } });
                H.toast(`${config.singular} updated.`);
            }
            H.closeLayer("form-modal");
            await load(true);
        } catch (error) {
            HNV.showServerErrors(form, error);
            H.showError(error, `Unable to save ${config.singular.toLowerCase()}.`);
        } finally {
            H.setLoading(btn, false);
        }
    });

    async function toggle(id, button) {
        const x = state.list.find(s => String(H.staffId(s)) === String(id)) || current;
        if (!x || !canManage) return;
        const activate = !H.isActive(x);
        const ok = await H.confirmDialog({
            title: activate ? `Reactivate ${H.fullName(x)}?` : `Deactivate ${H.fullName(x)}?`,
            message: activate ? "They will be able to sign in again."
                : "They won't be able to sign in. Their past interviews and records are kept.",
            confirmText: activate ? "Reactivate" : "Deactivate",
            tone: activate ? "success" : "danger",
            icon: activate ? "fa-user-check" : "fa-user-lock"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            if (activate) await H.api(`${config.endpoint}/${encodeURIComponent(id)}/reactivate`, { method: "PUT" });
            else await H.api(`${config.endpoint}/${encodeURIComponent(id)}`, { method: "DELETE" });
            state.list.forEach(s => { if (String(H.staffId(s)) === String(id)) s.active = activate; });
            if (current && String(H.staffId(current)) === String(id)) { current.active = activate; renderDetails(current); }
            renderAll();
            H.toast(activate ? `${config.singular} reactivated.` : `${config.singular} deactivated.`);
        } catch (error) {
            H.showError(error, "Unable to update account.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    async function remove(id, button) {
        const x = state.list.find(s => String(H.staffId(s)) === String(id)) || current;
        if (!x || !canManage) return;
        const ok = await H.confirmDialog({
            title: `Delete ${H.fullName(x)}?`,
            message: `This permanently deletes the ${config.singular.toLowerCase()} account and can't be undone. If you only want to stop them signing in, use Deactivate instead.`,
            confirmText: "Delete",
            tone: "danger",
            icon: "fa-trash"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`${config.endpoint}/${encodeURIComponent(id)}/permanent`, { method: "DELETE" });
            state.list = state.list.filter(s => String(H.staffId(s)) !== String(id));
            H.closeLayer("details-modal");
            renderAll();
            H.toast(`${config.singular} deleted.`);
        } catch (error) {
            H.showError(error, "Unable to delete account.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    // =====================================================
    // LOAD + EVENTS
    // =====================================================

    async function load(force = false) {
        try {
            state.list = await H.data[config.dataKey](force);
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, `Couldn't load ${config.title.toLowerCase()}.`);
        }
        if (H.isMain) state.industries = await H.data.industries(force).catch(() => []);
        state.loading = false;
        renderIndustryOptions();
        renderAll();
    }

    $("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (!b) return; state.tab = b.dataset.tab; renderTabs(); renderList(); });
    $("industry-select")?.addEventListener("change", e => { state.industry = e.target.value; renderAll(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("new-btn")?.addEventListener("click", () => openForm());
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-new]")) { openForm(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const ed = e.target.closest("[data-edit]");
        if (ed) { openForm(state.list.find(x => String(H.staffId(x)) === ed.dataset.edit) || current); return; }
        const vw = e.target.closest("[data-view]");
        if (vw) { openDetails(vw.dataset.view); return; }
        const rmv = e.target.closest("[data-remove]");
        if (rmv) { remove(rmv.dataset.remove, rmv); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) toggle(tg.dataset.toggle, tg);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => {
        await load();
        if (H.param("new") && canManage) { H.setParam("new", null); openForm(); }
        else if (H.param("view")) openDetails(H.param("view"));
    })();
};