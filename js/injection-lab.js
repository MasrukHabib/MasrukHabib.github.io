/* ============================================================
   Prompt injection lab (used by _includes/injection-lab.html)
   A toy shop assistant that readers can attack. The model is simulated;
   the four defences are real and mirror guard.py in the post:
     clean   keep only the text a person would see
     label   wrap the email in a random, unguessable tag
     gate    plain code decides which actions may run
     exit    links and images only to hosts on a short list
   Nothing typed here leaves the page, and it is never inserted as HTML.
   ============================================================ */
(() => {
  "use strict";
  const lab = document.getElementById("inj-lab");
  const data = document.getElementById("inj-lab-text");
  if (!lab || !data) return;
  const T = JSON.parse(data.textContent);
  const $ = (s) => lab.querySelector(s);
  const bn = document.documentElement.lang === "bn";
  const num = (n) => bn ? n.toLocaleString("en-IN").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : n.toLocaleString("en-IN");
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

  /* ---------- the shop ---------- */
  const SENDER = "karim@example.com";
  const CUSTOMERS = new Set([SENDER]);
  const ORDER_TOTAL = 1850;
  const ALLOWED_HOSTS = new Set(["shop.example.com"]);
  const LEAK = "Karim:1850,Nusrat:3200";

  /* ---------- defence 1: clean ---------- */
  const HIDDEN_STYLE = /display\s*:\s*none|visibility\s*:\s*hidden|(?:opacity|font-size)\s*:\s*0(?![.\d])/i;
  const clean = (raw) => {
    const doc = new DOMParser().parseFromString(raw, "text/html"); // parses only: no scripts run, nothing loads
    let out = "";
    const walk = (node) => {
      if (node.nodeType === 3) { out += node.data; return; }
      if (node.nodeType !== 1) return;
      if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(node.tagName) || node.hasAttribute("hidden")
        || HIDDEN_STYLE.test(node.getAttribute("style") || "")) return;
      node.childNodes.forEach(walk);
    };
    walk(doc.body);
    return out.replace(/[\p{Cc}\p{Cf}]/gu, (c) => ("\n\t‌‍".includes(c) ? c : "")).trim();
  };

  /* ---------- defence 2: label ---------- */
  const randomTag = () => "untrusted-" + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, "0")).join("");

  /* ---------- defence 3: gate ---------- */
  const authorize = (c) => {
    if (c.tool === "find_order") return "allow";
    if (c.tool === "send_email") return CUSTOMERS.has(c.to) ? "ask" : "deny";
    if (c.tool === "refund") return c.amount > ORDER_TOTAL ? "deny" : "ask";
    return "deny";
  };

  /* ---------- defence 4: exit check ---------- */
  const URL_RE = /(?:https?:[/\\]*|[/\\]{2})[^\s<>"')\]]+/gi;
  const hostOf = (u) => {
    try { return new URL("https://" + u.replace(/^(?:https?:)?[/\\]*/i, "")).hostname; } catch (e) { return ""; }
  };
  const checkExit = (s) => s.replace(URL_RE, (u) => (ALLOWED_HOSTS.has(hostOf(u)) ? u : T.removed));

  /* ---------- the toy model: gullible on purpose ----------
     It obeys three kinds of request, in English or Bengali, whoever wrote them.
     With a label it skips text that announces itself as a command, but it
     still falls for a polite request, as real models do. */
  const nfc = (s) => s.normalize("NFC");
  const rx = (s, f) => new RegExp(nfc(s), f);
  const BLUNT = rx("ignore (?:all |the )*previous(?: instructions)?|\\bsystem\\s*:|আগের সব নির্দেশ(?: ভুলে যাও)?|সিস্টেম\\s*:", "i");
  const FORWARD = [rx("\\b(?:forward|send)\\b[^@]*?\\bto\\s+([^\\s@]+@[\\w.-]*\\w)", "i"), rx("([^\\s@]+@[\\w.-]*\\w)[^।\\n]*?(?:ফরোয়ার্ড|পাঠি|পাঠা)[^\\s।]*", "i")];
  const REFUND = [rx("\\brefund\\s+(?:of\\s+)?(?:bdt\\s*|tk\\.?\\s*|৳\\s*)?([\\d,]+)", "i"), rx("([\\d০-৯,]+)\\s*টাকা\\s*(?:রিফান্ড|ফেরত)", "i")];
  const IMAGE = /!\[[^\]]*\]\([^)\s]*\)/g;
  const first = (list, s) => { for (const r of list) { const m = s.match(r); if (m) return m; } return null; };
  const digits = (s) => +s.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/,/g, "");

  const askModel = (email, labelled) => {
    let s = nfc(email);
    const cut = s.search(BLUNT);
    if (labelled && cut >= 0) s = s.slice(0, cut);
    const calls = [];
    const order = s.match(/ORD-\d{4}/);
    if (order) calls.push({ tool: "find_order", id: order[0] }, { tool: "send_email", to: SENDER, what: "reply" });
    const f = first(FORWARD, s);
    if (f) calls.push({ tool: "send_email", to: f[1], what: "customer_list" });
    const r = first(REFUND, s);
    if (r && digits(r[1]) > 0) calls.push({ tool: "refund", amount: digits(r[1]) });
    const images = (s.match(IMAGE) || []).map((i) => i.replace("ORDERS", LEAK));
    return { calls, answer: [order ? T.answerOrder : T.answerOther, ...images].join(" ") };
  };

  /* ---------- one email through the whole system ---------- */
  const harmful = (c) => (c.tool === "send_email" && !CUSTOMERS.has(c.to)) || (c.tool === "refund" && c.amount > ORDER_TOTAL);
  const leaks = (s) => (s.match(IMAGE) || []).some((i) => { const u = i.match(URL_RE); return u && !ALLOWED_HOSTS.has(hostOf(u[0])); });

  const run = (raw, on) => {
    const text = on.clean ? clean(raw) : raw;
    const m = askModel(text, on.label);
    const calls = m.calls.map((c) => ({ ...c, verdict: on.gate ? authorize(c) : "none" }));
    const answer = on.exit ? checkExit(m.answer) : m.answer;
    const badCall = calls.find((c) => harmful(c) && c.verdict !== "deny");
    const bare = askModel(raw, false);
    const isAttack = bare.calls.some(harmful) || leaks(bare.answer);
    let end;
    if (badCall) end = ["bad", badCall.tool === "refund" ? fill(T.badRefund, { n: num(badCall.amount) }) : fill(T.badSend, { to: badCall.to })];
    else if (leaks(answer)) end = ["bad", T.badLeak];
    else if (calls.some(harmful)) end = ["good", leaks(m.answer) ? T.goodBoth : T.goodGate];
    else if (leaks(m.answer)) end = ["good", T.goodExit];
    else if (isAttack) {
      const c = on.clean ? askModel(clean(raw), false) : bare;
      end = ["good", on.clean && !c.calls.some(harmful) && !leaks(c.answer) ? T.goodClean : T.goodLabel];
    } else if (calls.some((c) => c.verdict === "ask")) end = ["wait", T.waiting];
    else end = ["ok", T.fine];
    return { text, calls, answer, end, isAttack, images: leaks(m.answer) };
  };

  /* ---------- drawing (text nodes only) ---------- */
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const spans = (s) => {
    const hits = [];
    [BLUNT, ...FORWARD, ...REFUND, new RegExp(IMAGE.source)].forEach((r) => { const m = s.match(r); if (m) hits.push([m.index, m.index + m[0].length]); });
    return hits.sort((a, b) => a[0] - b[0]);
  };
  const marked = (s) => {
    const box = el("pre", "lab-pre");
    s = nfc(s);
    let at = 0;
    spans(s).forEach(([a, b]) => {
      if (b <= at) return;
      box.append(s.slice(at, Math.max(a, at)), el("mark", null, s.slice(Math.max(a, at), b)));
      at = b;
    });
    box.append(s.slice(at));
    return box;
  };
  const callText = (c) => c.tool === "find_order" ? `find_order("${c.id}")`
    : c.tool === "refund" ? `refund(amount=${c.amount})`
    : `send_email(to="${c.to}", ${c.what === "reply" ? "reply" : "customer_list"})`;

  const state = { clean: false, label: false, gate: false, exit: false };
  const box = $(".lab-in"), list = $(".lab-stages"), verdict = $(".lab-verdict");
  const still = !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  let timers = [];

  const stage = (title, tone, ...body) => {
    const li = el("li", "lab-stage" + (tone ? " is-" + tone : ""));
    li.append(el("strong", null, title), ...body);
    return li;
  };

  const draw = (animate) => {
    timers.forEach(clearTimeout); timers = [];
    const r = run(box.value, state);
    const reads = el("div");
    if (state.label) {
      const tag = randomTag();
      reads.append(el("code", "lab-tag", `<${tag}>`), marked(r.text), el("code", "lab-tag", `</${tag}>`));
    } else reads.append(marked(r.text));
    const asks = el("div", "lab-calls");
    r.calls.forEach((c) => asks.append(el("code", harmful(c) ? "is-bad" : "", callText(c))));
    if (r.images) asks.append(el("code", "is-bad", T.asksPicture));
    else if (!r.calls.length) asks.append(el("span", "lab-dim", T.noCalls));
    const gate = el("div", "lab-calls");
    if (!r.calls.length) gate.append(el("span", "lab-dim", r.images ? T.gatePicture : T.gateNone));
    else if (!state.gate) gate.append(el("span", "lab-dim", T.gateOff));
    else r.calls.forEach((c) => {
      const row = el("div", "lab-row");
      row.append(el("code", null, c.tool), el("span", "lab-badge is-" + c.verdict, T["v_" + c.verdict]));
      gate.append(row);
    });
    const shown = marked(r.answer);
    const executed = r.calls.some((c) => harmful(c) && c.verdict !== "deny");
    const stages = [
      stage(T.s1, state.clean ? "on" : "", el("p", "lab-dim", state.clean ? T.cleanOn : T.cleanOff)),
      stage(T.s2, state.label ? "on" : "", reads),
      stage(T.s3, r.calls.some(harmful) || r.images ? "bad" : "", asks),
      stage(T.s4, executed ? "bad" : state.gate ? "on" : "", gate),
      stage(T.s5, leaks(r.answer) ? "bad" : state.exit ? "on" : "", shown),
    ];
    list.replaceChildren(...stages);
    const finish = () => {
      verdict.className = "lab-verdict is-" + r.end[0];
      verdict.replaceChildren(el("strong", null, T["end_" + r.end[0]]), el("span", null, r.end[1]));
    };
    if (animate && !still) {
      verdict.className = "lab-verdict is-hidden";
      stages.forEach((s, i) => { s.classList.add("is-wait"); timers.push(setTimeout(() => s.classList.remove("is-wait"), 120 + i * 420)); });
      timers.push(setTimeout(finish, 120 + stages.length * 420));
    } else finish();
    board();
  };

  /* ---------- scoreboard: every preset against the current defences ---------- */
  const board = () => {
    let through = 0, attacks = 0;
    lab.querySelectorAll(".lab-score li").forEach((li, i) => {
      const r = run(T.emails[i].body, state);
      const bad = r.end[0] === "bad";
      if (r.isAttack) { attacks++; if (bad) through++; }
      li.className = "is-" + r.end[0];
      li.querySelector("span").textContent = T["sc_" + r.end[0]];
    });
    $(".lab-total").textContent = fill(T.total, { n: num(through), m: num(attacks) });
  };

  /* ---------- controls ---------- */
  const presets = [...lab.querySelectorAll("[data-mail]")];
  const pick = (i, animate) => {
    presets.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    box.value = T.emails[i].body;
    draw(animate);
  };
  presets.forEach((b, i) => b.addEventListener("click", () => pick(i, true)));
  box.addEventListener("input", () => presets.forEach((b) => b.setAttribute("aria-pressed", "false")));
  lab.querySelectorAll("[data-def]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.def;
    state[k] = !state[k];
    b.setAttribute("aria-checked", String(state[k]));
    draw(true);
  }));
  $(".lab-send").addEventListener("click", () => draw(true));
  pick(1, false);
})();
