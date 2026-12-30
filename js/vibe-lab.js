/* ============================================================
   Patch it or plan it (used by _includes/vibe-lab.html)
   The reader patches or plans each request. "x" is a patch and "o" is
   a plan, so a whole game is a string such as "ooooxx".
   ============================================================ */
(() => {
  "use strict";
  const lab = document.getElementById("vibe-lab");
  const data = document.getElementById("vibe-lab-text");
  if (!lab || !data) return;
  const T = JSON.parse(data.textContent);
  const $ = (s, el = lab) => el.querySelector(s);
  const bn = document.documentElement.lang === "bn";
  const digits = (s) => bn ? String(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : String(s);
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => digits(v[k]));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const WORK = 60, PLAN = 12, DRAG = 10, TOTAL = T.asks.length; // minutes
  const ALL_PATCHED = "x".repeat(TOTAL), ALL_PLANNED = "o".repeat(TOTAL);
  const patches = (game) => game.split("x").length - 1;
  const cost = (before, choice) => WORK + (choice === "o" ? PLAN : 0) + DRAG * patches(before);
  const time = (game) => [...game].reduce((sum, c, i) => sum + cost(game.slice(0, i), c), 0);
  const show = (min) => {
    const h = Math.floor(min / 60), m = min % 60;
    return digits([h && h + " " + T.h, (m || !h) && m + " " + T.m].filter(Boolean).join(" "));
  };
  let best = Infinity;
  for (let n = 0; n < 2 ** TOTAL; n++) best = Math.min(best, time(n.toString(2).padStart(TOTAL, "0").replace(/0/g, "o").replace(/1/g, "x")));

  const rows = T.asks.map(([name]) => {
    const row = document.createElement("div");
    row.innerHTML = '<span><span class="v-name"></span><span class="v-tag"></span></span><span class="vibe-bar" aria-hidden="true"><i class="v-work"></i><i class="v-plan"></i><i class="v-drag"></i></span><b></b>';
    $(".v-name", row).textContent = name;
    $(".vibe-list").append(row);
    return row;
  });
  const LONGEST = WORK + DRAG * (TOTAL - 1);

  let game = "", timer = null;
  const said = () => {
    if (!game) return T.start;
    const p = patches(game), v = { d: DRAG * p };
    return fill(game.endsWith("x") ? T.saidPatch : p ? T.saidPlanOld : T.saidPlan, v);
  };
  const verdict = () => {
    const mine = time(game), gap = mine - time(ALL_PLANNED);
    if (game === ALL_PATCHED) return T.endPatch;
    if (game === ALL_PLANNED) return T.endPlan;
    if (mine === best) return T.endBest;
    return gap ? fill(gap < 0 ? T.endWin : T.endLose, { t: show(Math.abs(gap)) }) : T.endSame;
  };
  const race = () => {
    const slowest = time(ALL_PATCHED);
    $(".vibe-race").replaceChildren(...[[T.you, game, "you"], [T.allPatch, ALL_PATCHED, ""], [T.allPlan, ALL_PLANNED, ""]].flatMap(([label, g, cls]) => {
      const parts = ["span", "span", "b"].map((tag) => document.createElement(tag)), bar = document.createElement("i");
      parts[0].textContent = label;
      parts[0].className = bar.className = cls;
      bar.style.setProperty("--w", time(g) / slowest * 100);
      parts[1].append(bar);
      parts[2].textContent = show(time(g));
      return parts;
    }));
  };
  const draw = () => {
    const n = game.length, over = n === TOTAL, left = TOTAL - n - 1;
    $(".vibe-play").hidden = over;
    $(".vibe-end").hidden = !over;
    if (over) {
      $(".vibe-end strong").textContent = fill(T.end, { t: show(time(game)) });
      $(".vibe-end p").textContent = verdict();
      race();
    } else {
      const [name, patch, plan] = T.asks[n];
      $(".vibe-ask small").textContent = fill(T.count, { n: n + 1, all: TOTAL });
      $(".vibe-ask strong").textContent = name;
      const later = left > 1 ? fill(T.later, { left, t: show(left * DRAG) }) : left ? T.laterOne : T.laterNone;
      for (const [id, c, how, then] of [["patch", "x", patch, later], ["plan", "o", plan, T.laterPlan]]) {
        const btn = $(`[data-do="${id}"]`);
        $(".vibe-how", btn).textContent = how;
        $("[data-now]", btn).textContent = show(cost(game, c));
        $("[data-later]", btn).textContent = then;
        $("[data-later]", btn).classList.toggle("bad", id === "patch" && left > 0);
      }
      $(".vibe-say").textContent = said();
    }
    rows.forEach((row, i) => {
      const done = i < n, c = game[i], old = done ? DRAG * patches(game.slice(0, i)) : 0;
      row.className = "vibe-row" + (done ? "" : " todo");
      $(".v-tag", row).className = "v-tag " + (c || "");
      $(".v-tag", row).textContent = done ? (c === "x" ? T.patched : T.planned) : "";
      $("b", row).textContent = done ? show(cost(game.slice(0, i), c)) : "";
      for (const [cls, min] of [["work", done ? WORK : 0], ["plan", c === "o" ? PLAN : 0], ["drag", old]]) {
        const bar = $(".v-" + cls, row);
        bar.style.width = min / LONGEST * 100 + "%";
        if (cls !== "work") bar.textContent = min ? "+" + digits(min) : "";
      }
    });
    $("[data-undo]").disabled = $("[data-reset]").disabled = !n;
  };
  // plays a finished game one request at a time
  const watch = (whole) => {
    if (still) { game = whole; return draw(); }
    game = "";
    draw();
    timer = setInterval(() => {
      game = whole.slice(0, game.length + 1);
      draw();
      if (game.length === TOTAL) clearInterval(timer);
    }, 700);
  };
  lab.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    clearInterval(timer);
    if (btn.dataset.watch) return watch(btn.dataset.watch);
    if (btn.dataset.do) game += btn.dataset.do === "patch" ? "x" : "o";
    else if ("undo" in btn.dataset) game = game.slice(0, -1);
    else game = "";
    draw();
    if (btn.dataset.do && game.length === TOTAL) $(".vibe-end").focus({ preventScroll: true }); // the button just pressed is gone
  });
  draw();
})();
