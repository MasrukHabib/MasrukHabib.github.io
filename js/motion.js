/* ============================================================
   Homepage motion: marks what should move and plays it once, when it
   comes into view. The movement itself is all in motion.css.
   ============================================================ */
(() => {
  "use strict";
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches || !("IntersectionObserver" in window)) return;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const number = (list) => list.forEach((el, i) => el.style.setProperty("--i", i));

  /* ---------- Play once in view ---------- */
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add("in");
  }), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  const watch = (selector, ...classes) => $$(selector).forEach((el) => { el.classList.add(...classes); seen.observe(el); });

  $$(".job ul, .chips, .pubs").forEach((list) => number([...list.children]));
  $$(".cell").forEach((cell) => number([...cell.children]));
  $$(".post-grid").forEach((grid) => $$(".post-card", grid).forEach((card, i) => card.style.setProperty("--i", i % 3)));
  $$(".tile .ic > *").forEach((shape) => shape.setAttribute("pathLength", 1));
  watch(".section-head, .tile-head, .split > div, .certs-title, .contact > *", "m-up");
  watch(".tile", "m");
  watch(".job, .pubs li, .cell, .post-card, .grid-skills .chips", "m");

  /* ---------- Product previews: the chat types, the task list fills in ---------- */
  $$(".demo").forEach((demo) => {
    number($$(".task", demo));
    const reply = demo.querySelector(".reply");
    if (!reply) return;
    const say = document.createElement("span"), dots = document.createElement("span");
    say.className = "say";
    say.style.display = "block";
    say.append(...reply.childNodes);
    dots.className = "dots";
    dots.append(...[0, 1, 2].map(() => document.createElement("i")));
    number([...dots.children]);
    dots.addEventListener("animationend", (e) => { if (e.target === dots) dots.remove(); });
    reply.append(say, dots);
  });
  watch(".demo", "m");

  /* ---------- Hero numbers count up ---------- */
  $$(".hero-stats dd").forEach((dd) => {
    const [, end, rest] = dd.textContent.trim().match(/^(\d+)(.*)$/) || [];
    if (!end) return;
    const begin = performance.now() + 640;
    dd.textContent = "0" + rest;
    const step = (now) => {
      const t = Math.min(Math.max((now - begin) / 1100, 0), 1);
      dd.textContent = Math.round(end * (1 - (1 - t) ** 3)) + rest;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* ---------- Hero squares: some fade in and out, and the pointer lights the ones it crosses ---------- */
  const art = document.querySelector(".hero-home .hero-art");
  if (art) {
    const layer = document.createElement("span");
    layer.className = "sq";
    layer.setAttribute("aria-hidden", "true");
    // the pattern repeats every 12px from the top right corner
    const place = (sq, col, row) => { sq.style.right = col * 12 + 1 + "px"; sq.style.top = row * 12 + 1 + "px"; };
    const anywhere = (sq) => place(sq, Math.floor(Math.random() * art.clientWidth * 0.7 / 12), Math.floor(Math.random() * art.clientHeight / 12));
    for (let i = 0; i < 28; i++) {
      const sq = document.createElement("i");
      sq.style.animationDelay = (i * -0.41) % 3.6 + "s";
      anywhere(sq);
      sq.addEventListener("animationiteration", () => anywhere(sq));
      layer.append(sq);
    }
    art.prepend(layer);
    let last = "";
    art.addEventListener("pointermove", (e) => {
      const box = art.getBoundingClientRect();
      const col = Math.floor((box.right - e.clientX) / 12), row = Math.floor((e.clientY - box.top) / 12);
      if (last === (last = col + "," + row)) return;
      const sq = document.createElement("i");
      sq.className = "near";
      place(sq, col, row);
      sq.addEventListener("animationend", () => sq.remove());
      layer.append(sq);
    });
  }

  /* ---------- Nav: one highlight that slides between the links ---------- */
  const links = document.querySelector(".nav-links");
  if (links) {
    const pill = document.createElement("li");
    pill.className = "nav-pill";
    pill.setAttribute("aria-hidden", "true");
    links.append(pill);
    links.classList.add("has-pill");
    const move = () => {
      const a = links.querySelector("a.active");
      pill.classList.toggle("on", !!a);
      if (!a) return;
      pill.style.setProperty("--x", a.parentElement.offsetLeft + "px");
      pill.style.setProperty("--w", a.parentElement.offsetWidth + "px");
    };
    const changed = new MutationObserver(move);
    $$("a", links).forEach((a) => changed.observe(a, { attributeFilter: ["class"] }));
    addEventListener("resize", move);
    move();
  }

  /* ---------- Grids: the lines near the pointer turn gold ---------- */
  $$(".grid").forEach((grid) => {
    grid.addEventListener("pointermove", (e) => {
      const box = grid.getBoundingClientRect();
      grid.style.setProperty("--mx", e.clientX - box.left + "px");
      grid.style.setProperty("--my", e.clientY - box.top + "px");
      grid.classList.add("lit");
    });
    grid.addEventListener("pointerleave", () => grid.classList.remove("lit"));
  });
})();
