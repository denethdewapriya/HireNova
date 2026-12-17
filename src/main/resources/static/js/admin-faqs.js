/* =====================================================
   HIRENOVA — ADMIN · CHATBOT FAQs (MAIN ADMIN only)
   GET    /api/admin/faqs                         list
   POST   /api/admin/faqs                         create
   PUT    /api/admin/faqs/{id}                    edit
   PUT    /api/admin/faqs/{id}/active?value=      switch on / off
   DELETE /api/admin/faqs/{id}
   GET    /api/admin/chatbot/unanswered           questions the bot could not answer
   PUT    /api/admin/chatbot/unanswered/{id}/handled?value=
   DELETE /api/admin/chatbot/unanswered/{id}
   Sub Admins are sent to their own home page by H.start({ allow }) and refused (403) by the backend.
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["MAIN_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const state = {
        faqs: [], unanswered: [],
        loading: true, error: "",
        view: "FAQS",              // FAQS | UNANSWERED
        search: "",
        editing: null,             // the FAQ being edited (null = new)
        fromUnanswered: null       // id of the unanswered question a new FAQ is created from
    };

    const AUDIENCE = {
        ALL: ["st-other", "fa-users", "Everyone"],
        CANDIDATE: ["st-active", "fa-user-graduate", "Candidates"],
        EMPLOYER: ["st-done", "fa-building", "Employers"],
        VISITOR: ["st-cancelled", "fa-user", "Visitor"],
        STAFF: ["st-cancelled", "fa-user-tie", "Staff"]
    };
    const audiencePill = (a) => {
        const [cls, icon, label] = AUDIENCE[a] || AUDIENCE.ALL;
        return `<span class="status-pill ${cls}"><i class="fa-solid ${icon}"></i>${esc(label)}</span>`;
    };
    const statePill = (on) => on
        ? `<span class="status-pill st-approved"><i class="fa-solid fa-circle-check"></i>Active</span>`
        : `<span class="status-pill st-cancelled"><i class="fa-solid fa-circle-pause"></i>Off</span>`;

    const openCount = () => state.unanswered.filter(q => !q.handled).length;

    // =====================================================
    // STATS + TABS
    // =====================================================

    function renderStats() {
        const f = state.faqs;
        const active = f.filter(x => x.active).length;
        const answers = f.reduce((t, x) => t + Number(x.timesAnswered || 0), 0);
        const top = [...f].sort((a, b) => (b.timesAnswered || 0) - (a.timesAnswered || 0))[0];

        H.animateCount($("stat-total"), f.length);
        H.animateCount($("stat-active"), active);
        $("stat-active-foot").textContent = f.length - active ? `${f.length - active} switched off` : "All switched on";
        H.animateCount($("stat-answers"), answers);
        $("stat-answers-foot").textContent = top && top.timesAnswered ? `Most asked: ${top.question}`.slice(0, 48) : "No answers given yet";
        H.animateCount($("stat-open"), openCount());
    }

    function renderTabs() {
        H.renderTabs($("tabs"), [
            { key: "FAQS", label: "FAQs", count: state.faqs.length },
            { key: "UNANSWERED", label: "Not answered", count: openCount() }
        ], state.view);
    }

    // =====================================================
    // LISTS
    // =====================================================

    function filteredFaqs() {
        const q = state.search.toLowerCase();
        return state.faqs.filter(f => !q || `${f.question} ${f.answer} ${f.keywords || ""} ${f.category || ""}`.toLowerCase().includes(q));
    }

    function filteredUnanswered() {
        const q = state.search.toLowerCase();
        return state.unanswered.filter(x => !q || x.question.toLowerCase().includes(q));
    }

    function renderList() {
        const head = $("list-head");
        const body = $("list");
        const cols = state.view === "FAQS" ? 6 : 5;
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="${cols}">${html}</td></tr>`; };

        head.innerHTML = state.view === "FAQS"
            ? `<tr><th>Question</th><th>For</th><th>Answered</th><th>Order</th><th>Status</th><th class="th-actions">Actions</th></tr>`
            : `<tr><th>Question</th><th>Asked by</th><th>Times</th><th>Last asked</th><th class="th-actions">Actions</th></tr>`;

        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.faqs.length && !state.unanswered.length) {
            return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load the chatbot data", state.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        }
        return state.view === "FAQS" ? renderFaqs(empty) : renderUnanswered(empty);
    }

    function renderFaqs(empty) {
        const list = filteredFaqs();
        if (!list.length) {
            return empty(H.emptyState("fa-solid fa-robot", state.faqs.length ? "No FAQs match" : "No FAQs yet",
                state.faqs.length ? "Try another search." : "Add the first question the assistant should answer."));
        }
        $("list").innerHTML = list.map(f => `
            <tr class="${f.active ? "" : "is-inactive"}">
                <td data-main>
                    <div class="person-text">
                        <strong>${esc(f.question)}</strong>
                        <span>${esc(f.category || "No category")}${f.linkUrl ? " · button: " + esc(f.linkLabel || "") : ""}</span>
                    </div>
                </td>
                <td data-extra data-label="For">${audiencePill(f.audience)}</td>
                <td data-extra data-label="Answered">${esc(f.timesAnswered || 0)}</td>
                <td data-extra data-label="Order">${esc(f.sortOrder)}</td>
                <td data-status>${statePill(f.active)}</td>
                <td data-actions><div class="row-actions">
                    <button class="icon-act" type="button" data-toggle="${esc(f.faqId)}" title="${f.active ? "Switch off" : "Switch on"}" aria-label="${f.active ? "Switch off" : "Switch on"} ${esc(f.question)}"><i class="fa-solid fa-power-off"></i></button>
                    <button class="icon-act" type="button" data-edit="${esc(f.faqId)}" title="Edit" aria-label="Edit ${esc(f.question)}"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-act act-danger" type="button" data-delete="${esc(f.faqId)}" title="Delete" aria-label="Delete ${esc(f.question)}"><i class="fa-solid fa-trash"></i></button>
                    <button class="icon-act" type="button" data-view="${esc(f.faqId)}" title="View" aria-label="View ${esc(f.question)}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderUnanswered(empty) {
        const list = filteredUnanswered();
        if (!list.length) {
            return empty(H.emptyState("fa-regular fa-face-smile", state.unanswered.length ? "Nothing matches" : "Nothing to review",
                state.unanswered.length ? "Try another search." : "When the assistant can't answer a question, it shows up here so you can add an answer."));
        }
        $("list").innerHTML = list.map(q => `
            <tr class="${q.handled ? "is-inactive" : ""}">
                <td data-main>
                    <div class="person-text">
                        <strong>${esc(q.question)}</strong>
                        <span>${q.handled ? "Handled" : "Needs an answer"}</span>
                    </div>
                </td>
                <td data-extra data-label="Asked by">${audiencePill(q.audience)}</td>
                <td data-extra data-label="Times">${esc(q.timesAsked)}</td>
                <td data-extra data-label="Last asked">${esc(H.formatDateTime(q.lastAskedAt))}</td>
                <td data-actions><div class="row-actions">
                    ${q.handled ? "" : `<button class="icon-act act-ok" type="button" data-create-from="${esc(q.id)}" title="Create FAQ from this" aria-label="Create a FAQ from this question"><i class="fa-solid fa-plus"></i></button>`}
                    <button class="icon-act" type="button" data-handled="${esc(q.id)}" title="${q.handled ? "Reopen" : "Mark as handled"}" aria-label="${q.handled ? "Reopen" : "Mark as handled"}"><i class="fa-solid ${q.handled ? "fa-rotate-left" : "fa-check"}"></i></button>
                    <button class="icon-act act-danger" type="button" data-delete-q="${esc(q.id)}" title="Delete" aria-label="Delete this question"><i class="fa-solid fa-trash"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); fillCategories(); }

    function fillCategories() {
        const cats = [...new Set(state.faqs.map(f => f.category).filter(Boolean))].sort();
        $("category-list").innerHTML = cats.map(c => `<option value="${esc(c)}"></option>`).join("");
    }

    // =====================================================
    // DETAILS
    // =====================================================

    function openDetails(f) {
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg tone-accent"><i class="fa-solid fa-robot"></i></span>
            <div>
                <span class="kicker">FAQ #${esc(f.faqId)}</span>
                <h2 id="details-title">${esc(f.question)}</h2>
                <div class="badge-row">${statePill(f.active)}${audiencePill(f.audience)}</div>
            </div>`;
        const info = (label, value) => `<div class="info"><span>${esc(label)}</span><strong>${value}</strong></div>`;
        $("details-body").innerHTML = `
            <div class="section-label">Answer</div>
            <div class="text-block" style="white-space:pre-wrap">${esc(f.answer)}</div>
            <div class="info-grid" style="margin-top:14px">
                ${info("Keywords", esc(f.keywords || "None"))}
                ${info("Category", esc(f.category || "None"))}
                ${info("Button", f.linkUrl ? `${esc(f.linkLabel)} → ${esc(f.linkUrl)}` : "None")}
                ${info("Order", esc(f.sortOrder))}
                ${info("Times answered", esc(f.timesAnswered || 0))}
                ${info("Last changed", esc(H.formatDateTime(f.updatedAt) || "—"))}
            </div>`;
        $("details-actions").innerHTML = `
            <button class="btn btn-light" type="button" data-edit="${esc(f.faqId)}"><i class="fa-solid fa-pen"></i> Edit</button>
            <span class="foot-spacer"></span>
            <button class="btn btn-light" type="button" data-close-details>Close</button>`;
        H.openLayer("details-modal");
    }

    // =====================================================
    // CREATE / EDIT
    // =====================================================

    const form = $("faq-form");

    function openForm(faq = null, prefill = null) {
        state.editing = faq;
        state.fromUnanswered = prefill ? prefill.id : null;
        form.reset();
        H.clearFieldErrors(form);

        $("form-kicker").textContent = faq ? `FAQ #${faq.faqId}` : (prefill ? "From an unanswered question" : "New FAQ");
        $("form-title").textContent = faq ? "Edit FAQ" : "Add a FAQ";
        $("form-submit").innerHTML = faq
            ? `<i class="fa-solid fa-floppy-disk"></i> Save changes`
            : `<i class="fa-solid fa-check"></i> Add FAQ`;

        if (faq) {
            $("f-question").value = faq.question || "";
            $("f-answer").value = faq.answer || "";
            $("f-keywords").value = faq.keywords || "";
            $("f-audience").value = faq.audience || "ALL";
            $("f-category").value = faq.category || "";
            $("f-linklabel").value = faq.linkLabel || "";
            $("f-linkurl").value = faq.linkUrl || "";
            $("f-order").value = faq.sortOrder ?? 100;
            $("f-active").value = String(faq.active !== false);
        } else {
            // new FAQs go to the end of the list
            const maxOrder = state.faqs.reduce((m, x) => Math.max(m, Number(x.sortOrder) || 0), 0);
            $("f-order").value = Math.min(9999, maxOrder + 10);
            if (prefill) {
                $("f-question").value = prefill.question;
                $("f-keywords").value = prefill.question.replace(/[?!.]/g, "").trim().toLowerCase();
                $("f-audience").value = ["CANDIDATE", "EMPLOYER"].includes(prefill.audience) ? prefill.audience : "ALL";
            }
        }
        updateCount();
        H.closeLayer("details-modal");
        H.openLayer("form-modal");
    }

    function updateCount() { $("f-answer-count").textContent = `${$("f-answer").value.length} / 1500`; }
    $("f-answer").addEventListener("input", updateCount);

    // ---- Validation rules (same as the backend: FaqRequestDTO) ----
    const LINK_RE = /^(https?:\/\/\S+|[A-Za-z0-9_-]+\.html(\?\S*)?)$/;
    HNV.attach(form, {
        "f-question": HNV.length(5, 200, "Question"),
        "f-answer": HNV.length(5, 1500, "Answer"),
        "f-keywords": HNV.length(0, 500, "Keywords"),
        "f-category": HNV.length(0, 40, "Category"),
        "f-linklabel": HNV.length(0, 60, "Button text"),
        "f-linkurl": (v) => (!v || LINK_RE.test(v) ? "" : "Use a page like register.html or a full link starting with https://"),
        "f-order": HNV.integer(0, 9999, "Order")
    }, {
        question: "f-question", answer: "f-answer", keywords: "f-keywords", audience: "f-audience",
        category: "f-category", linkLabel: "f-linklabel", linkUrl: "f-linkurl", sortOrder: "f-order"
    });

    form.addEventListener("submit", async e => {
        e.preventDefault();

        const label = $("f-linklabel").value.trim();
        const url = $("f-linkurl").value.trim();
        const question = $("f-question").value.trim();

        const ok = H.validateForm(form, input => {
            if (input.id === "f-linklabel" && url && !label) return "Button text is required when you add a link.";
            if (input.id === "f-linkurl" && label && !url) return "Add the page or link for the button, or clear the button text.";
            if (input.id === "f-question") {
                const dup = state.faqs.find(f => f.question.trim().toLowerCase() === question.toLowerCase()
                    && f.audience === $("f-audience").value
                    && String(f.faqId) !== String(state.editing?.faqId));
                return dup ? "A FAQ with this question already exists for this audience." : "";
            }
            return "";
        });
        if (!ok) return;

        const payload = {
            question,
            answer: $("f-answer").value.trim(),
            keywords: $("f-keywords").value.trim(),
            audience: $("f-audience").value,
            category: $("f-category").value.trim(),
            linkLabel: label,
            linkUrl: url,
            sortOrder: Number($("f-order").value),
            active: $("f-active").value === "true"
        };

        const editing = state.editing;
        const fromQ = state.fromUnanswered;
        const btn = $("form-submit");
        H.setLoading(btn, true, "Saving…");
        try {
            await H.api(editing ? `/admin/faqs/${encodeURIComponent(editing.faqId)}` : "/admin/faqs",
                { method: editing ? "PUT" : "POST", body: payload });
            if (fromQ) {
                // the question now has an answer, so it leaves the "to review" list
                await H.api(`/admin/chatbot/unanswered/${encodeURIComponent(fromQ)}/handled?value=true`, { method: "PUT" }).catch(() => {});
            }
            H.closeLayer("form-modal");
            H.toast(editing ? "FAQ updated." : "FAQ added. The assistant can use it now.");
            await load();
        } catch (error) {
            HNV.showServerErrors(form, error);
            H.showError(error, "Unable to save the FAQ.");
        } finally {
            H.setLoading(btn, false);
        }
    });

    // =====================================================
    // ACTIONS
    // =====================================================

    async function toggle(id, button) {
        const f = state.faqs.find(x => String(x.faqId) === String(id));
        if (!f) return;
        const on = !f.active;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/faqs/${encodeURIComponent(id)}/active?value=${on}`, { method: "PUT" });
            f.active = on;
            renderAll();
            H.toast(on ? "FAQ switched on." : "FAQ switched off. The assistant will not use it.");
        } catch (error) {
            H.showError(error, "Unable to change the FAQ.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    async function remove(id, button) {
        const f = state.faqs.find(x => String(x.faqId) === String(id));
        if (!f) return;
        const ok = await H.confirmDialog({
            title: "Delete this FAQ?",
            message: `"${f.question}" will be removed. You can switch it off instead if you may need it later.`,
            confirmText: "Delete FAQ", tone: "danger", icon: "fa-trash"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/faqs/${encodeURIComponent(id)}`, { method: "DELETE" });
            state.faqs = state.faqs.filter(x => String(x.faqId) !== String(id));
            H.closeLayer("details-modal");
            renderAll();
            H.toast("FAQ deleted.");
        } catch (error) {
            H.showError(error, "Unable to delete the FAQ.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    async function markHandled(id, button) {
        const q = state.unanswered.find(x => String(x.id) === String(id));
        if (!q) return;
        const handled = !q.handled;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/chatbot/unanswered/${encodeURIComponent(id)}/handled?value=${handled}`, { method: "PUT" });
            q.handled = handled;
            state.unanswered.sort((a, b) => Number(a.handled) - Number(b.handled));
            renderAll();
            H.toast(handled ? "Marked as handled." : "Moved back to the review list.");
        } catch (error) {
            H.showError(error, "Unable to update the question.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    async function removeQuestion(id, button) {
        const ok = await H.confirmDialog({
            title: "Delete this question?",
            message: "It will be removed from the review list.",
            confirmText: "Delete", tone: "danger", icon: "fa-trash"
        });
        if (!ok) return;
        H.setLoading(button, true, "…");
        try {
            await H.api(`/admin/chatbot/unanswered/${encodeURIComponent(id)}`, { method: "DELETE" });
            state.unanswered = state.unanswered.filter(x => String(x.id) !== String(id));
            renderAll();
            H.toast("Question deleted.");
        } catch (error) {
            H.showError(error, "Unable to delete the question.");
        } finally {
            if (document.body.contains(button)) H.setLoading(button, false);
        }
    }

    // =====================================================
    // LOAD + EVENTS
    // =====================================================

    async function load() {
        const [faqs, unanswered] = await Promise.allSettled([
            H.api("/admin/faqs"),
            H.api("/admin/chatbot/unanswered")
        ]);
        if (faqs.status === "fulfilled") state.faqs = H.toList(faqs.value);
        if (unanswered.status === "fulfilled") state.unanswered = H.toList(unanswered.value);
        const failed = [faqs, unanswered].find(r => r.status === "rejected");
        if (failed) {
            state.error = failed.reason?.message || "Please try again.";
            H.showError(failed.reason, "Couldn't load the chatbot data.");
        } else {
            state.error = "";
        }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => {
        const b = e.target.closest("[data-tab]");
        if (!b) return;
        state.view = b.dataset.tab;
        renderTabs();
        renderList();
    });
    let t;
    $("search-input").addEventListener("input", e => {
        clearTimeout(t);
        t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });
    $("refresh-btn").addEventListener("click", async e => {
        const b = e.currentTarget;
        H.setLoading(b, true, "Refreshing…");
        await load();
        H.setLoading(b, false);
    });
    $("new-btn").addEventListener("click", () => openForm());

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }

        const find = (id) => state.faqs.find(x => String(x.faqId) === String(id));
        let el;
        if ((el = e.target.closest("[data-edit]"))) { const f = find(el.dataset.edit); if (f) openForm(f); return; }
        if ((el = e.target.closest("[data-view]"))) { const f = find(el.dataset.view); if (f) openDetails(f); return; }
        if ((el = e.target.closest("[data-toggle]"))) { toggle(el.dataset.toggle, el); return; }
        if ((el = e.target.closest("[data-delete]"))) { remove(el.dataset.delete, el); return; }
        if ((el = e.target.closest("[data-create-from]"))) {
            const q = state.unanswered.find(x => String(x.id) === String(el.dataset.createFrom));
            if (q) openForm(null, q);
            return;
        }
        if ((el = e.target.closest("[data-handled]"))) { markHandled(el.dataset.handled, el); return; }
        if ((el = e.target.closest("[data-delete-q]"))) { removeQuestion(el.dataset.deleteQ, el); }
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    load();
})();