/* =====================================================
   HIRENOVA — MY PAYMENTS (history + receipts)
   Endpoint:
     GET /api/employers/payments   -> list of this employer's payments (newest first)
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;
    H.loadDashboard();

    const $ = (id) => document.getElementById(id);
    const { api, toList, esc, formatDateTime, parseDate } = H;

    const money = (amount, currency = "LKR") =>
        `${currency} ${Number(amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const STATUS = {
        PAID:      { cls: "paid",      icon: "fa-circle-check",       label: "Paid" },
        FAILED:    { cls: "failed",    icon: "fa-circle-xmark",       label: "Failed" },
        PENDING:   { cls: "pending",   icon: "fa-clock",              label: "Pending" },
        CANCELLED: { cls: "cancelled", icon: "fa-ban",                label: "Cancelled" }
    };

    async function load() {
        let list;
        try {
            list = toList(await api("/employers/payments"));
        } catch (error) {
            if (H.sessionExpired) return;
            $("pay-list").innerHTML = H.emptyState("fa-solid fa-triangle-exclamation",
                "Couldn't load payments", error.message || "Please try again.");
            return;
        }
        renderStats(list);
        renderTable(list);
    }

    function renderStats(list) {
        const paid = list.filter(p => p.status === "PAID");
        const total = paid.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const now = Date.now();
        const active = paid.filter(p => (parseDate(p.premiumEnd)?.getTime() || 0) > now);

        $("stat-total").textContent = money(total);
        $("stat-total-foot").textContent = `across ${paid.length} payment${paid.length === 1 ? "" : "s"}`;
        $("stat-paid").textContent = String(paid.length);
        const failed = list.filter(p => p.status === "FAILED").length;
        $("stat-paid-foot").textContent = failed ? `${failed} failed` : "no failed payments";
        $("stat-active").textContent = String(new Set(active.map(p => p.requestId)).size);
    }

    function renderTable(list) {
        if (!list.length) {
            $("pay-list").innerHTML = H.emptyState("fa-solid fa-receipt", "No payments yet",
                "Upgrade an approved recruitment request to Premium to see your payments here.",
                `<a class="btn btn-primary" href="recruitment-requests.html" style="margin-top:14px">
                    <i class="fa-solid fa-crown"></i> Go to my requests</a>`);
            return;
        }

        const rows = list.map(p => {
            const st = STATUS[p.status] || STATUS.PENDING;
            const link = `employer-checkout.html?ref=${encodeURIComponent(p.reference)}`;
            let action = `<span class="muted">—</span>`;
            if (p.status === "PAID") {
                action = `<a class="btn btn-light btn-sm" href="${link}"><i class="fa-solid fa-receipt"></i> Receipt</a>`;
            } else if (p.canPay) {
                action = `<a class="btn btn-primary btn-sm" href="${link}"><i class="fa-solid fa-credit-card"></i> Continue payment</a>`;
            }
            const card = p.cardLast4 ? `<small>${esc(p.cardBrand || "Card")} •••• ${esc(p.cardLast4)}</small>` : "";
            const reason = p.status === "FAILED" && p.failureReason ? `<small>${esc(p.failureReason)}</small>` : "";

            return `
                <tr>
                    <td>${esc(formatDateTime(p.paidAt || p.createdAt))}</td>
                    <td><code>${esc(p.reference)}</code></td>
                    <td><strong>${esc(p.jobTitle || "—")}</strong>${card}</td>
                    <td>${esc(p.packageName || "—")}<small>${esc(p.durationDays)} day${Number(p.durationDays) === 1 ? "" : "s"}</small></td>
                    <td class="num">${esc(money(p.amount, p.currency))}</td>
                    <td><span class="pay-status ${st.cls}"><i class="fa-solid ${st.icon}"></i> ${st.label}</span>${reason}</td>
                    <td>${action}</td>
                </tr>`;
        }).join("");

        $("pay-list").innerHTML = `
            <table class="pay-table">
                <thead>
                    <tr><th>Date</th><th>Reference</th><th>Job</th><th>Package</th><th class="num">Amount</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>`;
    }

    load();
});