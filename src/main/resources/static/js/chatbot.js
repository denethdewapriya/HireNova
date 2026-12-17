/* =====================================================
   HIRENOVA — CHAT ASSISTANT (floating widget, 24/7 FAQ bot)
   Add ONE line before </body> on any page:
       <script src="js/chatbot.js"></script>
   It loads its own stylesheet (css/chatbot.css) and needs no other file.

   Endpoints (public - no login needed):
     GET  /api/chatbot/suggestions   -> ["How do I join HireNova?", ...]
     POST /api/chatbot/chat          -> { reply, matched, faqId, suggestions[], linkLabel, linkUrl }
   If the visitor is logged in, the token is sent so the answers fit their role
   (candidate / employer). The chat is kept in sessionStorage only (cleared when the tab
   closes, or when a different user logs in).
   ===================================================== */

(function () {
    "use strict";

    if (window.__hnbotLoaded) return;
    window.__hnbotLoaded = true;

    const API = window.location.origin + "/api";
    const STORE = "hnbot_v1";
    const MAX_KEPT = 40;

    // ---------- load the stylesheet that sits next to this script ----------
    (function loadCss() {
        const me = document.currentScript;
        const src = me && me.src ? me.src : "";
        const href = src ? src.replace(/js\/chatbot\.js(\?.*)?$/, "css/chatbot.css") : "css/chatbot.css";
        if (document.querySelector('link[data-hnbot]')) return;
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        link.setAttribute("data-hnbot", "1");
        document.head.appendChild(link);
    })();

    // ---------- small helpers ----------
    const safeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
    const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } };

    const token = () => safeGet("hirenova_token") || "";
    // who is using this tab - when it changes, the old chat is dropped (it may hold private notification lines)
    const identity = () => (token() ? `${safeGet("hirenova_role") || ""}|${safeGet("hirenova_email") || ""}` : "visitor");

    // only pages of this site (page.html) or normal web links may become a button
    const safeLink = (url) => typeof url === "string" && (/^[A-Za-z0-9_-]+\.html(\?[\w=&%.\-]*)?$/.test(url) || /^https?:\/\/\S+$/.test(url));

    const FALLBACK_CHIPS = ["How do I join HireNova?", "Do I need to pay to use HireNova?", "How do interviews work?"];

    const ICON = {
        chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
        send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-11 11M22 2l-7 20-4-9-9-4z"/></svg>'
    };

    // ---------- state ----------
    let history = [];          // [{ who: "bot"|"user", text, link, error, chips }]
    let open = false;
    let busy = false;
    let root, panel, log, input, sendBtn, launcher;

    function load() {
        try {
            const saved = JSON.parse(ssGet(STORE) || "null");
            if (saved && saved.identity === identity() && Array.isArray(saved.history)) {
                history = saved.history.slice(-MAX_KEPT);
                open = !!saved.open;
            }
        } catch { /* start fresh */ }
    }
    function save() {
        ssSet(STORE, JSON.stringify({ identity: identity(), open, history: history.slice(-MAX_KEPT) }));
    }

    // ---------- build the widget ----------
    function build() {
        root = document.createElement("div");
        root.className = "hnbot";
        root.innerHTML = `
            <section class="hnbot-panel" id="hnbot-panel" role="dialog" aria-label="HireNova assistant">
                <header class="hnbot-head">
                    <span class="hnbot-avatar" aria-hidden="true">H</span>
                    <div class="hnbot-title"><strong>HireNova Assistant</strong><span>Online 24/7</span></div>
                    <button class="hnbot-x" type="button" aria-label="Close chat">${ICON.close}</button>
                </header>
                <div class="hnbot-log" role="log" aria-live="polite" aria-relevant="additions"></div>
                <form class="hnbot-form" autocomplete="off">
                    <input class="hnbot-input" type="text" maxlength="300" placeholder="Type your question…" aria-label="Your question">
                    <button class="hnbot-send" type="submit" aria-label="Send">${ICON.send}</button>
                </form>
                <div class="hnbot-foot">Automated answers. For anything else, contact the HireNova admin team.</div>
            </section>
            <button class="hnbot-launcher" type="button" aria-label="Open chat assistant" aria-expanded="false" aria-controls="hnbot-panel">
                <span class="hnbot-ico-chat">${ICON.chat}</span>
                <span class="hnbot-ico-close">${ICON.close}</span>
                <span class="hnbot-dot"></span>
            </button>`;
        document.body.appendChild(root);

        panel = root.querySelector(".hnbot-panel");
        log = root.querySelector(".hnbot-log");
        input = root.querySelector(".hnbot-input");
        sendBtn = root.querySelector(".hnbot-send");
        launcher = root.querySelector(".hnbot-launcher");

        launcher.addEventListener("click", () => setOpen(!open));
        root.querySelector(".hnbot-x").addEventListener("click", () => { setOpen(false); launcher.focus(); });
        root.querySelector(".hnbot-form").addEventListener("submit", (e) => {
            e.preventDefault();
            const text = input.value.trim();
            if (text) { input.value = ""; ask(text); }
        });
        log.addEventListener("click", (e) => {
            const chip = e.target.closest(".hnbot-chip");
            if (chip) ask(chip.textContent);
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && open) { setOpen(false); launcher.focus(); }
        });
    }

    function setOpen(value, focus = true) {
        open = value;
        root.classList.toggle("is-open", open);
        launcher.setAttribute("aria-expanded", String(open));
        launcher.setAttribute("aria-label", open ? "Close chat assistant" : "Open chat assistant");
        save();
        if (open) {
            if (!history.length) welcome();
            scrollDown();
            if (focus) setTimeout(() => input.focus(), 60);
        }
    }

    // ---------- messages ----------
    function scrollDown() { log.scrollTop = log.scrollHeight; }

    function render(item) {
        const wrap = document.createElement("div");
        wrap.className = `hnbot-msg ${item.who}${item.error ? " error" : ""}`;

        const bubble = document.createElement("div");
        bubble.className = "hnbot-bubble";
        bubble.textContent = item.text;               // textContent: never HTML, so nothing can be injected
        wrap.appendChild(bubble);

        if (item.link && safeLink(item.link.url)) {
            const a = document.createElement("a");
            a.className = "hnbot-link";
            a.href = item.link.url;
            a.textContent = item.link.label || "Open";
            if (/^https?:/.test(item.link.url)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
            wrap.appendChild(a);
        }

        if (item.chips && item.chips.length) {
            const chips = document.createElement("div");
            chips.className = "hnbot-chips";
            item.chips.forEach(text => {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "hnbot-chip";
                b.textContent = text;
                chips.appendChild(b);
            });
            wrap.appendChild(chips);
        }
        return wrap;
    }

    function add(item) {
        // only the newest bot message keeps its quick-reply chips
        history.forEach(h => { h.chips = []; });
        log.querySelectorAll(".hnbot-chips").forEach(c => c.remove());
        history.push(item);
        log.appendChild(render(item));
        save();
        scrollDown();
    }

    function showTyping() {
        const wrap = document.createElement("div");
        wrap.className = "hnbot-msg bot";
        wrap.id = "hnbot-typing";
        wrap.innerHTML = '<div class="hnbot-bubble hnbot-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></div>';
        log.appendChild(wrap);
        scrollDown();
    }
    const hideTyping = () => document.getElementById("hnbot-typing")?.remove();

    // ---------- talking to the server ----------
    async function welcome() {
        let chips = FALLBACK_CHIPS;
        try {
            const res = await fetch(`${API}/chatbot/suggestions`, { headers: authHeaders() });
            if (res.ok) {
                const list = await res.json();
                if (Array.isArray(list) && list.length) chips = list.slice(0, 5);
            }
        } catch { /* use the built-in chips */ }
        if (history.length) return;                    // the user already typed something meanwhile
        add({ who: "bot", text: "Hi! I'm the HireNova assistant and I'm here 24/7. Ask me a question or tap one below.", chips });
    }

    function authHeaders() {
        const h = {};
        if (token()) h["Authorization"] = `Bearer ${token()}`;
        return h;
    }

    async function ask(text) {
        if (busy) return;
        busy = true;
        sendBtn.disabled = true;

        add({ who: "user", text });
        showTyping();
        const started = Date.now();

        let item;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
            const res = await fetch(`${API}/chatbot/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders() },
                body: JSON.stringify({ message: text }),
                signal: controller.signal
            });
            const data = await res.json().catch(() => ({}));

            if (res.ok && data && typeof data.reply === "string") {
                item = {
                    who: "bot",
                    text: data.reply,
                    link: data.linkUrl ? { label: data.linkLabel, url: data.linkUrl } : null,
                    chips: Array.isArray(data.suggestions) ? data.suggestions.slice(0, 5) : []
                };
            } else {
                const msg = (data && (data.message || (data.errors && Object.values(data.errors)[0]))) || "";
                item = { who: "bot", error: true, text: msg || "Sorry, something went wrong. Please try again." };
            }
        } catch {
            item = { who: "bot", error: true, text: "Sorry, I can't reach the server right now. Please try again in a moment." };
        } finally {
            clearTimeout(timer);
        }

        const wait = 500 - (Date.now() - started);       // a short "typing…" pause feels natural
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        hideTyping();
        add(item);

        busy = false;
        sendBtn.disabled = false;
        input.focus();
    }

    // ---------- start ----------
    function start() {
        load();
        build();
        history.forEach((item, i) => log.appendChild(render(i === history.length - 1 ? item : { ...item, chips: [] })));
        if (open) setOpen(true, false);   // restored after a page change: don't steal the keyboard focus
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
})();