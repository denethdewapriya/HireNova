/* =====================================================
   HIRENOVA — RO NOTIFICATIONS
   GET /api/notifications/my?recipientType=RECRUITMENT_OFFICER&recipientId={id}
   PUT /api/notifications/{id}/read
   PUT /api/notifications/read-all?recipientType=RECRUITMENT_OFFICER&recipientId={id}

   The data + API calls live in ro-common.js (shared with the
   bell popover), this page only renders the full list.
   ===================================================== */

(function () {
    "use strict";

    const H = window.HireNova;
    if (!H || !H.start()) return;

    const $ = (id) => document.getElementById(id);
    const { esc } = H;
    const N = H.notifications;

    const state = {
        filter: "all",
        search: ""
    };

    const TABS = [["all", "All"], ["unread", "Unread"], ["read", "Read"]];

    function counts() {
        const list = N.list;
        const unread = list.filter(N.isUnread).length;
        return { all: list.length, unread, read: list.length - unread };
    }

    function renderStats() {
        const c = counts();
        H.animateCount($("stat-total"), c.all);
        H.animateCount($("stat-unread"), c.unread);
        H.animateCount($("stat-read"), c.read);
        $("page-mark-all").disabled = c.unread === 0;
    }

    function renderTabs() {
        const c = counts();
        $("status-filters").innerHTML = TABS.map(([key, label]) => {
            const active = state.filter === key;
            return `<button type="button" role="tab" aria-selected="${active}" class="${active ? "is-active" : ""}" data-filter="${key}">
                ${esc(label)} <span class="count">${c[key]}</span></button>`;
        }).join("");
    }

    function groupLabel(value) {
        const d = H.parseDate(value);
        if (!d) return "Earlier";
        const diff = -H.daysUntil(value);
        if (diff <= 0) return "Today";
        if (diff === 1) return "Yesterday";
        if (diff < 7) return "This week";
        return "Earlier";
    }

    function renderList() {
        const box = $("notification-list");
        if (!N.loaded) { box.innerHTML = H.skeleton(5); return; }
        if (N.error && !N.list.length) {
            box.innerHTML = H.emptyState("fa-solid fa-triangle-exclamation", "Couldn't load notifications", N.error,
                `<button class="btn btn-soft btn-sm" type="button" data-retry><i class="fa-solid fa-rotate"></i> Try again</button>`);
            return;
        }

        const q = state.search.toLowerCase();
        let list = N.list;
        if (state.filter === "unread") list = list.filter(N.isUnread);
        if (state.filter === "read") list = list.filter(n => !N.isUnread(n));
        if (q) list = list.filter(n => `${N.title(n)} ${N.message(n)} ${N.type(n)}`.toLowerCase().includes(q));

        if (!list.length) {
            const text = state.filter === "unread" ? ["You're all caught up", "There are no unread notifications."]
                : state.filter === "read" ? ["Nothing here yet", "Notifications you've read will appear here."]
                : q ? ["No notifications match", "Try a different search term."]
                : ["No notifications", "Updates about requests, interviews and feedback will show up here."];
            box.innerHTML = H.emptyState("fa-regular fa-bell-slash", text[0], text[1]);
            return;
        }

        const groups = new Map();
        list.forEach(n => {
            const label = groupLabel(N.date(n));
            if (!groups.has(label)) groups.set(label, []);
            groups.get(label).push(n);
        });

        box.innerHTML = [...groups.entries()].map(([label, items]) => `
            <div class="notif-group">
                <div class="section-label">${esc(label)}</div>
                ${items.map(n => {
                    const [tone, icon] = N.icon(N.type(n));
                    const unread = N.isUnread(n);
                    const id = N.id(n);
                    return `
                        <div class="notif-row ${unread ? "is-unread" : ""}">
                            <span class="feed-icon ${tone}"><i class="fa-solid ${icon}"></i></span>
                            <div class="feed-text">
                                <strong>${esc(N.title(n))} ${unread ? `<span class="unread-dot" aria-label="Unread"></span>` : ""}</strong>
                                <span>${esc(N.message(n))}</span>
                                <small title="${esc(H.formatDateTime(N.date(n)))}">${esc(H.timeAgo(N.date(n)))} · ${esc(H.prettify(N.type(n)))}</small>
                            </div>
                            <div class="notif-actions">
                                ${unread
                                    ? `<button class="mini-btn read" type="button" data-read="${esc(id ?? "")}"><i class="fa-solid fa-check"></i> Mark read</button>`
                                    : `<span class="read-badge"><i class="fa-solid fa-check-double"></i> Read</span>`}
                            </div>
                        </div>`;
                }).join("")}
            </div>`).join("");
    }

    function renderAll() {
        renderStats();
        renderTabs();
        renderList();
    }

    N.onChange(renderAll);
    renderAll();


    // =====================================================
    // EVENTS
    // =====================================================

    $("status-filters").addEventListener("click", e => {
        const btn = e.target.closest("[data-filter]");
        if (!btn) return;
        state.filter = btn.dataset.filter;
        renderTabs();
        renderList();
    });

    let searchTimer;
    $("search-input").addEventListener("input", e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = e.target.value.trim(); renderList(); }, 150);
    });

    $("notification-list").addEventListener("click", async e => {
        if (e.target.closest("[data-retry]")) { N.reload(); return; }
        const btn = e.target.closest("[data-read]");
        if (!btn) return;
        H.setLoading(btn, true, "…");
        await N.markRead(btn.dataset.read);
    });

    $("page-mark-all").addEventListener("click", e => N.markAllRead(e));

    $("refresh-btn").addEventListener("click", async e => {
        const btn = e.currentTarget;
        H.setLoading(btn, true, "Refreshing…");
        await N.reload();
        H.setLoading(btn, false);
    });
})();