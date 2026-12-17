/* =====================================================
   HIRENOVA — PREMIUM CHECKOUT (card payment)
   Endpoints:
     GET  /api/employers/payments/{reference}          -> payment summary
     POST /api/employers/payments/{reference}/pay      -> { cardHolder, cardNumber, expiry, cvv }
     POST /api/employers/payments/{reference}/cancel
   The price always comes from the server (never from this page).
   The full card number and CVV are sent once and are NOT saved by the backend.
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;
    H.loadDashboard();

    const $ = (id) => document.getElementById(id);
    const { api, esc, formatDateTime } = H;
    const HNV = window.HNV;

    const ref = new URLSearchParams(window.location.search).get("ref") || "";
    const form = $("card-form");
    const BRAND_ICONS = {
        VISA: "fa-brands fa-cc-visa",
        MASTERCARD: "fa-brands fa-cc-mastercard",
        AMEX: "fa-brands fa-cc-amex"
    };
    let payment = null;

    // ---------- helpers ----------

    const money = (amount, currency = "LKR") =>
        `${currency} ${Number(amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const days = (n) => `${n} day${Number(n) === 1 ? "" : "s"}`;

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    function show(view) {
        ["checkout-loading", "checkout-problem", "checkout-view", "receipt-view"]
            .forEach(id => { $(id).hidden = id !== view; });
    }

    function showProblem(icon, title, text) {
        $("checkout-problem").innerHTML = H.emptyState(icon, title, text,
            `<a class="btn btn-primary" href="recruitment-requests.html" style="margin-top:14px">
                <i class="fa-solid fa-arrow-left"></i> Back to my requests</a>`);
        show("checkout-problem");
    }

    function setPayError(message) {
        $("pay-error-text").textContent = message || "";
        $("pay-error").hidden = !message;
    }

    // ---------- load ----------

    async function load() {
        if (!ref) {
            showProblem("fa-solid fa-link-slash", "No payment selected",
                "Open this page from “Go premium” on one of your recruitment requests.");
            return;
        }
        try {
            payment = await api(`/employers/payments/${encodeURIComponent(ref)}`);
        } catch (error) {
            if (H.sessionExpired) return;
            showProblem("fa-solid fa-triangle-exclamation", "Payment not found", error.message || "This payment could not be loaded.");
            return;
        }

        if (payment.status === "PAID") { renderReceipt(payment, false); return; }
        if (payment.status === "CANCELLED") {
            showProblem("fa-solid fa-ban", "This payment was cancelled",
                "Start again from your recruitment requests to choose a Premium plan.");
            return;
        }
        renderSummary(payment);
        show("checkout-view");
    }

    function renderSummary(p) {
        $("sum-job").textContent = p.jobTitle || "—";
        $("sum-company").textContent = p.companyName || "";
        $("sum-package").textContent = p.packageName || "—";
        $("sum-duration").textContent = days(p.durationDays);
        // estimate only — the real end date is set by the server when the payment succeeds
        const until = new Date(Date.now() + Number(p.durationDays || 0) * 86400000);
        $("sum-until").textContent = formatDateTime(until.toISOString());
        $("sum-price").textContent = money(p.amount, p.currency);
        $("sum-total").textContent = money(p.amount, p.currency);
        $("sum-ref").textContent = p.reference;
        $("pay-btn-text").textContent = `Pay ${money(p.amount, p.currency)}`;

        $("test-banner").hidden = !p.testMode;
        $("test-cards").hidden = !p.testMode;

        if (p.status === "FAILED" && p.failureReason) {
            setPayError(attemptsText(p));
        }
        if (!p.canPay) lockForm(p);
    }

    function attemptsText(p) {
        const left = Number(p.attemptsLeft);
        let msg = p.failureReason || "The payment failed.";
        if (p.canPay && left > 0) msg += ` (${left} attempt${left === 1 ? "" : "s"} left)`;
        return msg;
    }

    /** No more attempts on this checkout -> the employer must start a new one. */
    function lockForm(p) {
        form.querySelectorAll("input, button[type=submit]").forEach(el => { el.disabled = true; });
        setPayError((p.failureReason ? p.failureReason + " " : "") +
            "Too many failed attempts for this checkout. Go back and choose the plan again to start a new payment.");
    }

    // ---------- card input formatting + live preview ----------

    function formatNumber(raw) {
        const d = HNV.digitsOnly(raw).replace(/\D/g, "").slice(0, 19);
        if (HNV.cardBrand(d) === "AMEX") {
            return [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(" ");
        }
        return d.replace(/(\d{4})(?=\d)/g, "$1 ");
    }

    function updatePreview() {
        const number = $("card-number").value;
        const brand = HNV.cardBrand(number);
        const icon = BRAND_ICONS[brand];

        $("card-brand-icon").className = `brand-icon ${icon || "fa-regular fa-credit-card"}`;
        $("cp-brand").className = `cp-brand ${icon || "fa-solid fa-credit-card"}`;

        const digits = HNV.digitsOnly(number);
        const masked = (digits + "•".repeat(Math.max(0, 16 - digits.length))).slice(0, Math.max(16, digits.length));
        $("cp-number").textContent = masked.replace(/(.{4})(?=.)/g, "$1 ");
        $("cp-holder").textContent = ($("card-holder").value.trim() || "YOUR NAME").toUpperCase();
        $("cp-expiry").textContent = $("card-expiry").value || "MM/YY";
        $("card-cvv").maxLength = brand === "AMEX" ? 4 : 3;
    }

    $("card-number").addEventListener("input", (e) => {
        e.target.value = formatNumber(e.target.value);
        updatePreview();
    });

    $("card-expiry").addEventListener("input", (e) => {
        let d = e.target.value.replace(/\D/g, "").slice(0, 4);
        if (d.length === 1 && Number(d) > 1) d = "0" + d;          // "4" -> "04"
        e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
        updatePreview();
    });

    $("card-cvv").addEventListener("input", (e) => {
        e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
    });

    $("card-holder").addEventListener("input", updatePreview);

    // shared rules (validators.js) — same checks as CardPaymentDTO on the backend
    HNV.attach(form, {
        "card-holder": HNV.cardHolder(),
        "card-number": HNV.cardNumber(),
        "card-expiry": HNV.cardExpiry(),
        "card-cvv": HNV.cvv("card-number")
    }, { cardHolder: "card-holder", cardNumber: "card-number", expiry: "card-expiry", cvv: "card-cvv" });

    // ---------- test cards (test mode only) ----------

    document.querySelectorAll(".test-card-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const next = new Date();
            next.setFullYear(next.getFullYear() + 2);
            $("card-number").value = formatNumber(btn.dataset.card);
            if (!$("card-holder").value.trim()) $("card-holder").value = "Test User";
            $("card-expiry").value = `${String(next.getMonth() + 1).padStart(2, "0")}/${String(next.getFullYear()).slice(2)}`;
            $("card-cvv").value = HNV.cardBrand(btn.dataset.card) === "AMEX" ? "1234" : "123";
            form.querySelectorAll("input").forEach(i => HNV.clearError(i));
            setPayError("");
            updatePreview();
            $("pay-btn").focus();
        });
    });

    // ---------- pay ----------

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!payment || !payment.canPay) return;
        setPayError("");
        if (!H.validateForm(form)) return;

        const btn = $("pay-btn");
        btn.disabled = true;
        $("processing").hidden = false;
        const started = Date.now();

        try {
            const result = await api(`/employers/payments/${encodeURIComponent(ref)}/pay`, {
                method: "POST",
                body: {
                    cardHolder: $("card-holder").value.trim(),
                    cardNumber: HNV.digitsOnly($("card-number").value),
                    expiry: $("card-expiry").value.trim(),
                    cvv: $("card-cvv").value.trim()
                }
            });
            await sleep(Math.max(0, 1200 - (Date.now() - started)));   // let the user see "Processing…"
            payment = result;

            if (result.status === "PAID") {
                form.reset();
                renderReceipt(result, true);
                H.toast("Payment successful — your job is now Premium!");
                H.loadDashboard();
                return;
            }
            // FAILED (declined, no funds, …)
            $("card-cvv").value = "";
            if (!result.canPay) lockForm(result);
            else setPayError(attemptsText(result));
        } catch (error) {
            await sleep(Math.max(0, 600 - (Date.now() - started)));
            if (!HNV.showServerErrors(form, error)) {
                setPayError(error.message || "Payment could not be completed. Please try again.");
                H.showError(error, "Payment could not be completed.");
            }
        } finally {
            $("processing").hidden = true;
            if (payment && payment.canPay) btn.disabled = false;
        }
    });

    // ---------- cancel ----------

    $("cancel-btn").addEventListener("click", async () => {
        const ok = await H.confirmDialog({
            title: "Cancel this payment?",
            message: "Nothing will be charged. You can choose a Premium plan again later.",
            confirmText: "Yes, cancel",
            tone: "danger"
        });
        if (!ok) return;
        try {
            await api(`/employers/payments/${encodeURIComponent(ref)}/cancel`, { method: "POST" });
            H.toast("Payment cancelled.", "info");
        } catch (error) {
            H.showError(error, "Could not cancel the payment.");
        }
        setTimeout(() => { window.location.href = "recruitment-requests.html"; }, 700);
    });

    $("print-btn").addEventListener("click", () => window.print());

    // ---------- receipt ----------

    function renderReceipt(p, justPaid) {
        $("checkout-heading").textContent = "Payment receipt";
        $("success-title").textContent = justPaid ? "Payment successful" : "Payment completed";
        $("success-text").textContent = `“${p.jobTitle}” is Premium until ${formatDateTime(p.premiumEnd)}.`;

        const brand = p.cardBrand ? p.cardBrand.charAt(0) + p.cardBrand.slice(1).toLowerCase() : "Card";
        const icon = BRAND_ICONS[p.cardBrand] || "fa-solid fa-credit-card";

        $("receipt").innerHTML = `
            <div class="receipt-top">
                <div class="receipt-brand">
                    <span class="brand-mark">H</span>
                    <strong>Hire<span>Nova</span></strong>
                </div>
                <div class="receipt-title">
                    <h3>Receipt</h3>
                    <small>${esc(p.reference)}</small>
                </div>
            </div>

            <div class="receipt-meta">
                <div><span>Billed to</span><strong>${esc(p.companyName || "—")}</strong></div>
                <div><span>Date paid</span><strong>${esc(formatDateTime(p.paidAt))}</strong></div>
                <div><span>Paid with</span><strong><i class="${icon}"></i> ${esc(brand)} •••• ${esc(p.cardLast4 || "")}</strong></div>
                <div><span>Status</span><strong><span class="pay-status paid"><i class="fa-solid fa-circle-check"></i> Paid</span></strong></div>
            </div>

            <table class="receipt-table">
                <thead><tr><th>Item</th><th class="num">Amount</th></tr></thead>
                <tbody>
                    <tr>
                        <td>
                            <strong>${esc(p.packageName)}</strong>
                            <small>Job: ${esc(p.jobTitle)}</small>
                            <small>${esc(days(p.durationDays))} — ${esc(formatDateTime(p.premiumStart))} to ${esc(formatDateTime(p.premiumEnd))}</small>
                        </td>
                        <td class="num">${esc(money(p.amount, p.currency))}</td>
                    </tr>
                    <tr class="receipt-total"><td>Total paid</td><td class="num">${esc(money(p.amount, p.currency))}</td></tr>
                </tbody>
            </table>

            <div class="receipt-foot">
                ${p.testMode ? "<p><strong>Test mode:</strong> no real money was charged.</p>" : ""}
                <p>Thank you for using HireNova. A copy of this receipt was sent to your email.</p>
            </div>`;
        show("receipt-view");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    updatePreview();
    load();
});