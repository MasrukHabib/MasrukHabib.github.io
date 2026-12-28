/* ============================================================
   AI bill lab (used by _includes/bill-lab.html)
   Adds up what one chat costs, turn by turn, with the same sums as
   bill.py in the post. Prices are dollars per million tokens.
   ============================================================ */
(() => {
  "use strict";
  const lab = document.getElementById("bill-lab");
  const data = document.getElementById("bill-lab-text");
  if (!lab || !data) return;
  const T = JSON.parse(data.textContent);
  const $ = (s) => lab.querySelector(s);
  const $$ = (s) => [...lab.querySelectorAll(s)];
  const bn = document.documentElement.lang === "bn";
  const digits = (s) => bn ? String(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : String(s);
  const num = (n) => digits(Math.round(n).toLocaleString("en-US"));
  const usd = (n) => "$" + digits(n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2));
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

  const MODELS = {
    big:   { input: 4.00, write: 5.00,  read: 0.20, output: 20.00 },
    mid:   { input: 2.00, write: 2.50,  read: 0.10, output: 10.00 },
    small: { input: 0.10, write: 0.125, read: 0.01, output: 0.50 },
  };
  const QUESTION = 100, KEEP_MINUTES = 5, CHATS = 1000;

  const state = { model: "mid", cache: false, clock: false };
  const val = (k) => +$(`[data-in="${k}"]`).value;

  /* one entry per turn: old = rereading, fresh = new text, again = full reads that caching failed to avoid */
  const run = (o) => {
    const p = MODELS[o.model];
    const works = o.cache && !o.clock && o.gap < KEEP_MINUTES;
    const turns = [];
    let before = 0;
    for (let i = 0; i < o.turns; i++) {
      const prompt = o.front + i * (QUESTION + o.answer) + QUESTION;
      const t = { old: 0, fresh: 0, again: 0, answer: o.answer * p.output };
      if (!o.cache) {
        const isNew = i ? QUESTION : prompt;
        t.fresh = isNew * p.input;
        t.old = (prompt - isNew) * p.input;
      } else if (works) {
        t.old = before * p.read;
        t.fresh = (prompt - before) * p.write;
      } else if (i === 0) {
        t.fresh = prompt * p.write;
      } else {
        t.again = prompt * p.write;
      }
      before = prompt;
      turns.push(t);
    }
    const sum = { old: 0, fresh: 0, again: 0, answer: 0 };
    turns.forEach((t) => Object.keys(sum).forEach((k) => { sum[k] += t[k]; }));
    const toDollars = CHATS / 1e6;
    Object.keys(sum).forEach((k) => { sum[k] *= toDollars; });
    return { turns, sum, total: sum.old + sum.fresh + sum.again + sum.answer };
  };

  const NS = "http://www.w3.org/2000/svg";
  const PARTS = ["old", "again", "fresh", "answer"];
  const svg = $(".bill-steps");
  const W = 700, H = 150;
  const draw = (r) => {
    const n = r.turns.length;
    const top = Math.max(...r.turns.map((t) => PARTS.reduce((a, k) => a + t[k], 0)));
    const slot = W / n, w = Math.min(slot * 0.8, 46);
    const frag = document.createDocumentFragment();
    r.turns.forEach((t, i) => {
      let y = H;
      PARTS.forEach((k) => {
        const h = t[k] / top * (H - 4);
        if (h <= 0) return;
        y -= h;
        const el = document.createElementNS(NS, "rect");
        el.setAttribute("x", (i * slot + (slot - w) / 2).toFixed(1));
        el.setAttribute("y", y.toFixed(1));
        el.setAttribute("width", w.toFixed(1));
        el.setAttribute("height", Math.max(h - 0.6, 0.6).toFixed(1));
        el.setAttribute("class", "b-" + k);
        frag.appendChild(el);
      });
    });
    svg.replaceChildren(frag);
  };

  /* roll the big number instead of jumping */
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const totalEl = $(".bill-total");
  let shown = null, raf = 0;
  const roll = (to) => {
    cancelAnimationFrame(raf);
    if (calm || shown === null) { shown = to; totalEl.textContent = usd(to); return; }
    const from = shown, t0 = performance.now();
    const tick = (now) => {
      const k = Math.min((now - t0) / 450, 1);
      shown = from + (to - from) * (1 - Math.pow(1 - k, 3));
      totalEl.textContent = usd(shown);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const verdict = (o, r, plain) => {
    const v = { save: digits(Math.abs(Math.round((1 - r.total / plain.total) * 100))), plain: usd(plain.total),
                share: digits(Math.round(r.sum.old / r.total * 100)), words: digits(Math.round(r.sum.answer / r.total * 100)) };
    if (!o.cache) return ["", fill(r.sum.old / r.total > 0.5 ? T.offMostlyOld : T.off, v)];
    if (o.turns === 1) return ["is-bad", fill(T.oneTurn, v)];
    if (o.clock) return ["is-bad", fill(T.clock, v)];
    if (o.gap >= KEEP_MINUTES) return ["is-bad", fill(T.late, v)];
    return ["is-good", fill(r.sum.answer / r.total > 0.6 ? T.goodAnswers : T.good, v)];
  };

  const update = () => {
    const o = { ...state, turns: val("turns"), front: val("front"), answer: val("answer"), gap: val("gap") };
    ["turns", "front", "answer", "gap"].forEach((k) => {
      $(`[data-out="${k}"]`).textContent = num(o[k]);
      const el = $(`[data-in="${k}"]`);
      el.style.setProperty("--p", ((o[k] - el.min) / (el.max - el.min) * 100) + "%");
      el.setAttribute("aria-valuetext", num(o[k]) + " " + el.dataset.unit);
    });
    const r = run(o), plain = run({ ...o, cache: false });
    roll(r.total);
    draw(r);
    const max = Math.max(r.total, plain.total);
    PARTS.forEach((k) => {
      $(`.bill-bar .b-${k}`).style.width = (r.sum[k] / max * 100) + "%";
      $(`[data-sum="${k}"]`).textContent = usd(r.sum[k]);
    });
    const [cls, msg] = verdict(o, r, plain);
    const box = $(".bill-verdict");
    box.className = "bill-verdict " + cls;
    box.textContent = msg;
  };

  $$("[data-in]").forEach((el) => el.addEventListener("input", update));
  $$("[data-model]").forEach((b) => b.addEventListener("click", () => {
    state.model = b.dataset.model;
    $$("[data-model]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    update();
  }));
  $$("[data-sw]").forEach((b) => b.addEventListener("click", () => {
    state[b.dataset.sw] = !state[b.dataset.sw];
    b.setAttribute("aria-checked", String(state[b.dataset.sw]));
    update();
  }));
  update();
})();
