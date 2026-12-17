/* =====================================================
   HIRENOVA — ADMIN · PAYMENTS (read-only, MAIN ADMIN only)
   GET /api/admin/payments   -> every Premium payment, newest first
   Sub Admins are sent back to their own home page by H.start({ allow }),
   and the backend (SecurityConfig) refuses them with 403 as well.
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start({ allow: ["MAIN_ADMIN"] })) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;

    const state = { list: [], loading: true, error: "", tab: "ALL", search: "" };

    const money = (amount, currency = "LKR") =>
        `${currency} ${Number(amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const moneyShort = (amount) =>
        `LKR ${Number(amount || 0).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

    const PILL = {
        PAID:      ["st-approved",  "fa-circle-check", "Paid"],
        FAILED:    ["st-rejected",  "fa-circle-xmark", "Failed"],
        PENDING:   ["st-pending",   "fa-hourglass-half", "Pending"],
        CANCELLED: ["st-cancelled", "fa-ban",          "Cancelled"]
    };
    const status = (p) => H.upper(p.status);
    const pill = (p) => {
        const [cls, icon, label] = PILL[status(p)] || ["st-other", "fa-circle", H.prettify(p.status) || "Unknown"];
        return `<span class="status-pill ${cls}"><i class="fa-solid ${icon}"></i>${esc(label)}</span>`;
    };
    const when = (p) => p.paidAt || p.createdAt;
    const cardText = (p) => p.cardLast4 ? `${H.prettify(p.cardBrand) || "Card"} •••• ${p.cardLast4}` : "—";

    // ---------- stats ----------

    function renderStats() {
        const l = state.list;
        const paid = l.filter(p => status(p) === "PAID");
        const sum = (arr) => arr.reduce((t, p) => t + Number(p.amount || 0), 0);

        const now = new Date();
        const thisMonth = paid.filter(p => {
            const d = H.parseDate(p.paidAt);
            return d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
        });
        const active = new Set(paid.filter(p => (H.parseDate(p.premiumEnd)?.getTime() || 0) > Date.now()).map(p => p.requestId));
        const failed = l.filter(p => status(p) === "FAILED").length;

        $("stat-revenue").textContent = moneyShort(sum(paid));
        $("stat-revenue-foot").textContent = `From ${paid.length} paid payment${paid.length === 1 ? "" : "s"}`;
        $("stat-month").textContent = moneyShort(sum(thisMonth));
        $("stat-month-foot").textContent = `${thisMonth.length} payment${thisMonth.length === 1 ? "" : "s"} in ${now.toLocaleString("en-GB", { month: "long" })}`;
        H.animateCount($("stat-paid"), paid.length);
        $("stat-paid-foot").textContent = failed ? `${failed} failed attempt${failed === 1 ? "" : "s"}` : "No failed payments";
        H.animateCount($("stat-active"), active.size);
        $("test-chip").hidden = !l.some(p => p.testMode);
    }

    // ---------- list ----------

    function renderTabs() {
        const l = state.list;
        const n = (s) => l.filter(p => status(p) === s).length;
        H.renderTabs($("tabs"), [
            { key: "ALL", label: "All", count: l.length },
            { key: "PAID", label: "Paid", count: n("PAID") },
            { key: "FAILED", label: "Failed", count: n("FAILED") },
            { key: "PENDING", label: "Pending", count: n("PENDING") },
            { key: "CANCELLED", label: "Cancelled", count: n("CANCELLED") }
        ], state.tab);
    }

    function filtered() {
        const q = state.search.toLowerCase();
        return state.list.filter(p => {
            if (state.tab !== "ALL" && status(p) !== state.tab) return false;
            return !q || `${p.companyName || ""} ${p.jobTitle || ""} ${p.reference || ""} ${p.packageName || ""}`.toLowerCase().includes(q);
        }).sort((a, b) => (H.parseDate(when(b))?.getTime() || 0) - (H.parseDate(when(a))?.getTime() || 0));
    }

    function renderList() {
        const body = $("list");
        const empty = (html) => { body.innerHTML = `<tr class="is-empty"><td colspan="6">${html}</td></tr>`; };
        if (state.loading) return empty(H.skeleton(4));
        if (state.error && !state.list.length) return empty(H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load payments", state.error,
            `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`));
        const list = filtered();
        if (!list.length) return empty(H.emptyState("fa-solid fa-money-check-dollar", state.list.length ? "No payments match" : "No payments yet",
            state.list.length ? "Try another filter or search." : "Payments appear here when employers buy Premium."));

        body.innerHTML = list.map(p => `
            <tr>
                <td data-main>
                    <div class="person">
                        <span class="avatar ${H.avatarVariant(p.companyName)}">${esc(H.initialsFrom(p.companyName, "E"))}</span>
                        <div class="person-text"><strong>${esc(p.companyName || "Employer")}</strong><span>${esc(p.jobTitle || "—")}</span></div>
                    </div>
                </td>
                <td data-extra data-label="Package"><strong>${esc(p.packageName || "—")}</strong>
                    <span class="cell-sub" style="display:block">${esc(p.durationDays)} day${Number(p.durationDays) === 1 ? "" : "s"}</span></td>
                <td data-extra data-label="Amount"><strong>${esc(money(p.amount, p.currency))}</strong></td>
                <td data-extra data-label="Date">${esc(H.formatDateTime(when(p)))}
                    <span class="cell-sub" style="display:block;white-space:nowrap">${esc(p.reference)}</span></td>
                <td data-status>${pill(p)}</td>
                <td data-actions><div class="row-actions">
                    <button class="icon-act" type="button" data-view="${esc(p.reference)}" title="View" aria-label="View payment ${esc(p.reference)}"><i class="fa-regular fa-eye"></i></button>
                </div></td>
            </tr>`).join("");
    }

    function renderAll() { renderStats(); renderTabs(); renderList(); }

    // ---------- details ----------

    function renderDetails(p) {
        $("details-identity").innerHTML = `
            <span class="avatar avatar-lg ${H.avatarVariant(p.companyName)}">${esc(H.initialsFrom(p.companyName, "E"))}</span>
            <div>
                <span class="kicker">Payment · ${esc(p.reference)}</span>
                <h2 id="details-title">${esc(money(p.amount, p.currency))}</h2>
                <div class="badge-row">${pill(p)}${p.testMode ? `<span class="status-pill st-other"><i class="fa-solid fa-flask"></i>Test mode</span>` : ""}</div>
            </div>`;
        const info = (label, value) => `<div class="info"><span>${esc(label)}</span><strong>${value}</strong></div>`;
        $("details-body").innerHTML = `
            <div class="info-grid">
                ${info("Employer", esc(p.companyName || "—"))}
                ${info("Job", esc(p.jobTitle || "—"))}
                ${info("Package", esc(p.packageName || "—"))}
                ${info("Duration", `${esc(p.durationDays)} day${Number(p.durationDays) === 1 ? "" : "s"}`)}
                ${info("Paid with", esc(cardText(p)))}
                ${info("Name on card", esc(p.cardHolder || "—"))}
                ${info("Started", esc(H.formatDateTime(p.createdAt) || "—"))}
                ${info("Paid at", esc(H.formatDateTime(p.paidAt) || "—"))}
                ${info("Premium from", esc(H.formatDateTime(p.premiumStart) || "—"))}
                ${info("Premium until", esc(H.formatDateTime(p.premiumEnd) || "—"))}
                ${info("Attempts", esc(p.attempts ?? 0))}
                ${info("Request", `#${esc(p.requestId ?? "—")}`)}
            </div>
            ${p.failureReason ? `<div class="section-label mt">Failure reason</div><div class="text-block">${esc(p.failureReason)}</div>` : ""}`;
        $("details-actions").innerHTML = `<span class="foot-spacer"></span><button class="btn btn-light" type="button" data-close-details>Close</button>`;
    }

    // ---------- export ----------

    function exportCsv() {
        const list = filtered();
        if (!list.length) { H.toast("There are no payments to export.", "info"); return; }
        const cell = (v) => {
            let s = String(v ?? "");
            if (/^[=+\-@]/.test(s)) s = "'" + s;                 // stop spreadsheet formula injection
            return `"${s.replace(/"/g, '""')}"`;
        };
        const rows = [["Reference", "Date", "Employer", "Job", "Package", "Days", "Amount", "Currency", "Status", "Card", "Premium from", "Premium until"]]
            .concat(list.map(p => [p.reference, when(p), p.companyName, p.jobTitle, p.packageName, p.durationDays,
                p.amount, p.currency, p.status, cardText(p), p.premiumStart, p.premiumEnd]));
        const csv = "﻿" + rows.map(r => r.map(cell).join(",")).join("\r\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        a.download = `hirenova-payments-${H.todayISO()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        H.toast(`Exported ${list.length} payment${list.length === 1 ? "" : "s"}.`);
    }

    // ---------- load + events ----------

    async function load() {
        try {
            state.list = H.toList(await H.api("/admin/payments"));
            state.error = "";
        } catch (error) {
            state.error = error.message || "Please try again.";
            H.showError(error, "Couldn't load payments.");
        }
        state.loading = false;
        renderAll();
    }

    $("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (!b) return; state.tab = b.dataset.tab; renderTabs(); renderList(); });
    let t;
    $("search-input").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150); });
    $("refresh-btn").addEventListener("click", async e => { const b = e.currentTarget; H.setLoading(b, true, "Refreshing…"); await load(); H.setLoading(b, false); });
    $("export-btn").addEventListener("click", exportCsv);

    function onClick(e) {
        if (e.target.closest("[data-retry]")) { load(); return; }
        if (e.target.closest("[data-close-details]")) { H.closeLayer("details-modal"); return; }
        const v = e.target.closest("[data-view]");
        if (v) {
            const p = state.list.find(x => x.reference === v.dataset.view);
            if (p) { renderDetails(p); H.openLayer("details-modal"); }
        }
    }
    $("list").addEventListener("click", onClick);
    $("details-actions").addEventListener("click", onClick);

    renderList();
    load();
})();