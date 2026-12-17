/* =====================================================
   HIRENOVA — ADMIN · EMPLOYERS
   MAIN ADMIN : view all + deactivate / reactivate
   SUB ADMIN  : view own industry (read-only)
   (create / edit / delete were removed)

   GET /api/admin/employers
   GET /api/admin/employers/{id}
   GET /api/admin/employers/{id}/profile      (company profile, read-only)
   GET /api/admin/employers/{id}/documents    (company documents, read-only)
   PUT /api/admin/employers/{id}/deactivate | /reactivate   (Main Admin)

   Deep links: ?status=ACTIVE|INACTIVE  ?view={employerId}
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
        search: "", current: null
    };

    const company = (e) => e.companyName || e.profile?.companyName || "";
    const title = (e) => company(e) || e.email || `Employer #${e.employerId}`;


    function renderStats() {
        const l = state.list;
        const known = l.some(H.hasActiveFlag);
        const active = l.filter(e => H.hasActiveFlag(e) && e.active).length;
        H.animateCount($("stat-total"), l.length);
        if (known) {
            H.animateCount($("stat-active"), active);
            H.animateCount($("stat-inactive"), l.filter(e => e.active === false).length);
        } else {
            $("stat-active").textContent = "—";
            $("stat-inactive").textContent = "—";
        }
        H.animateCount($("stat-profile"), l.filter(e => company(e)).length);
    }

    function renderTabs() {
        const l = state.list;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "ACTIVE", label: "Active", count: l.filter(e => e.active === true).length },
            { key: "INACTIVE", label: "Inactive", count: l.filter(e => e.active === false).length }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.list.filter(e => {
            if (state.tab === "ACTIVE" && e.active !== true) return false;
            if (state.tab === "INACTIVE" && e.active !== false) return false;
            return !q || `${company(e)} ${e.email || ""} ${e.contactNumber || ""} ${e.employerId}`.toLowerCase().includes(q);
        }).sort((a, b) => H.toNumber(b.employerId) - H.toNumber(a.employerId));
    }

    function toggleBtns(e, big = false) {
        if (!canToggle) return "";
        const id = esc(e.employerId);
        const deact = big ? `<button class="btn btn-danger-soft" type="button" data-toggle="${id}" data-to="off"><i class="fa-solid fa-building-lock"></i> Deactivate</button>`
                          : `<button class="icon-act act-danger" type="button" data-toggle="${id}" data-to="off" title="Deactivate" aria-label="Deactivate ${esc(title(e))}"><i class="fa-solid fa-user-lock"></i></button>`;
        const react = big ? `<button class="btn btn-success" type="button" data-toggle="${id}" data-to="on"><i class="fa-solid fa-building-circle-check"></i> Reactivate</button>`
                          : `<button class="icon-act act-ok" type="button" data-toggle="${id}" data-to="on" title="Reactivate" aria-label="Reactivate ${esc(title(e))}"><i class="fa-solid fa-user-check"></i></button>`;
        if (!H.hasActiveFlag(e)) return deact + react;        // status unknown (older backend)
        return e.active ? deact : react;
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="4">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load employers", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-solid fa-building", state.list.length ? "No employers match" : "No employers yet",
            state.list.length ? "Try another filter or search." : (H.isSub ? "No employers are linked to your industry yet." : "Employers who register will appear here.")));

        body.innerHTML = list.map(e => `
            <tr class="${e.active === false ? "is-inactive" : ""}">
                <td data-main>
                    <div class="person">
                        <span class="avatar ${H.avatarVariant(e.email)}">${esc(H.initialsFrom(company(e) || e.email, "E"))}</span>
                        <div class="person-text"><strong>${esc(title(e))}</strong><span>${company(e) ? esc(e.email || "") : `#${esc(e.employerId)} · no company profile yet`}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Phone">${e.contactNumber ? esc(e.contactNumber) : `<span class="cell-sub">Not provided</span>`}</td>
                <td data-status>${H.activePill(e)}</td>
                <td data-actions><div class="row-actions">
                    ${toggleBtns(e)}
                    <button class="icon-act" type="button" data-view="${esc(e.employerId)}" title="View" aria-label="View ${esc(title(e))}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }


    // =====================================================
    // DETAILS (account + company profile + documents)
    // =====================================================

    function renderDetails(e, profile, docs, extraLoading = false) {
        const p = profile || {};
        const ind = p.industry && typeof p.industry === "object" ? p.industry.industryName : (p.industryName || p.industry || "");
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(e.email)}">${esc(H.initialsFrom(p.companyName || company(e) || e.email, "E"))}</span>
            <div>
                <span class="kicker">Employer #${esc(e.employerId)}</span>
                <h2 id="details-title">${esc(p.companyName || title(e))}</h2>
                <div class="badge-row">${H.activePill(e)}${ind ? H.industryChip(ind) : ""}</div>
            </div>`;

        const docList = Array.isArray(docs) ? docs : [];
        $("details-body").innerHTML = `
            <div class="section-label">Account</div>
            <div class="info-grid">
                <div class="info"><span>Email</span><strong>${e.email ? `<a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : "—"}</strong></div>
                <div class="info"><span>Contact number</span><strong>${esc(e.contactNumber || "Not provided")}</strong></div>
            </div>

            <div class="section-label mt">Company profile</div>
            ${extraLoading ? H.skeleton(2) : profile ? `
                <div class="info-grid">
                    <div class="info"><span>Company</span><strong>${esc(p.companyName || "—")}</strong></div>
                    <div class="info"><span>Industry</span><strong>${esc(ind || "—")}</strong></div>
                    <div class="info"><span>Contact person</span><strong>${esc(p.contactPerson || "—")}</strong></div>
                    <div class="info"><span>Website</span><strong>${p.website ? `<a href="${esc(H.safeUrl(p.website))}" target="_blank" rel="noopener">${esc(p.website)}</a>` : "—"}</strong></div>
                    <div class="info info-full"><span>Address</span><strong>${esc(p.address || "—")}</strong></div>
                    ${p.description ? `<div class="info info-full"><span>About</span><strong class="text-long">${esc(p.description)}</strong></div>` : ""}
                </div>` : `<div class="text-block is-empty">This employer hasn't created a company profile yet.</div>`}

            <div class="section-label mt">Documents ${docList.length ? `(${docList.length})` : ""}</div>
            ${extraLoading ? "" : docList.length ? `<div class="document-list">${docList.map(d => `
                <div class="doc-item">
                    <span class="doc-icon tone-accent"><i class="fa-regular fa-file-lines"></i></span>
                    <div class="doc-info">
                        <strong>${esc(d.documentName || H.prettify(d.documentType) || "Document")}</strong>
                        <span>${esc(H.prettify(d.documentType) || "")}${d.status ? ` · ${esc(H.prettify(d.status))}` : ""}</span>
                        ${d.documentUrl ? `<a href="${esc(H.safeUrl(d.documentUrl))}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> Open</a>` : ""}
                    </div>
                </div>`).join("")}</div>` : `<div class="text-block is-empty">No documents uploaded.</div>`}

            ${e.active === false ? `<div class="details-note is-bad"><i class="fa-solid fa-building-lock"></i><span>This employer is deactivated — they can't sign in.</span></div>` : ""}
            ${!canToggle ? `<div class="details-note"><i class="fa-solid fa-circle-info"></i><span>Only the Main Admin can activate or deactivate employer accounts.</span></div>` : ""}`;
        $("details-actions").innerHTML = `${toggleBtns(e, true)}<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    async function openDetails(id) {
        const local = state.list.find(e => String(e.employerId) === String(id));
        state.current = local || { employerId: id };
        renderDetails(state.current, null, null, true);
        H.openLayer("details-modal");
        H.setParam("view", id);

        const [fresh, profile, docs] = await Promise.all([
            H.api(`/admin/employers/${encodeURIComponent(id)}`).catch(err => { if (!local) H.showError(err, "Couldn't load employer."); return null; }),
            H.api(`/admin/employers/${encodeURIComponent(id)}/profile`).catch(() => null),
            H.api(`/admin/employers/${encodeURIComponent(id)}/documents`).catch(() => [])
        ]);
        if (!local && !fresh) { H.closeLayer("details-modal"); return; }
        state.current = { ...(local || {}), ...(fresh && typeof fresh === "object" ? fresh : {}) };
        if ($("details-modal").classList.contains("is-open")) {
            renderDetails(state.current, profile && typeof profile === "object" ? profile : null, H.toList(docs));
        }
        if (profile?.companyName && local && !local.companyName) { local.profile = profile; renderList(); }
    }
    $("details-modal").addEventListener("layer:close", () => { H.setParam("view", null); state.current = null; });


    async function toggle(id, to, button) {
        const e = state.list.find(x => String(x.employerId) === String(id)) || state.current;
        if (!e || !canToggle) return;
        const activate = to === "on";
        const ok = await H.confirmDialog({
            title: activate ? "Reactivate this employer?" : "Deactivate this employer?",
            message: `${title(e)}. ` + (activate ? "They will be able to sign in and post requests again." : "They won't be able to sign in or create recruitment requests."),
            confirmText: activate ? "Reactivate" : "Deactivate",
            tone: activate ? "success" : "danger",
            icon: activate ? "fa-building-circle-check" : "fa-building-lock"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/employers/${encodeURIComponent(id)}/${activate ? "reactivate" : "deactivate"}`, { method: "PUT" });
            state.list.forEach(x => { if (String(x.employerId) === String(id)) x.active = activate; });
            if (state.current && String(state.current.employerId) === String(id)) {
                state.current.active = activate;
                $("details-actions").innerHTML = `${toggleBtns(state.current, true)}<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
            }
            renderAll();
            H.toast(activate ? "Employer reactivated." : "Employer deactivated.");
        } catch (error) {
            H.showError(error, "Unable to update employer.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }


    async function load(force = false) {
        try { state.list = await H.data.employers(force); state.error = ""; }
        catch (error) { state.error = error.message || "Please try again."; H.showError(error, "Couldn't load employers."); }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]"); if (!b) return;
        state.tab = b.dataset.tab; H.setParam("status", state.tab === "ALL" ? null : state.tab);
        renderTabs(); renderList();
    });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(true); H.setLoading(b, false); });

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(true); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const v = e.target.closest("[data-view]");
        if (v) { openDetails(v.dataset.view); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) toggle(tg.dataset.toggle, tg.dataset.to, tg);
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    (async () => { await load(); if (H.param("view")) openDetails(H.param("view")); })();
})();