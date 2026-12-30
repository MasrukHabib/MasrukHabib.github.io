/* ============================================================
   Masruk Habib | Blog Scripts
   ============================================================ */
(() => {
  "use strict";

  const LANG = document.documentElement.lang === "bn" ? "bn" : "en";
  const T = {
    en: { copy: "copy", copied: "copied", replay: "↻ replay", replayLabel: "Replay this animation", play: "▶ play", playLabel: "Play every step from the start", swipe: "Swipe sideways to see the whole figure →" },
    bn: { copy: "কপি", copied: "কপি হয়েছে", replay: "↻ আবার দেখুন", replayLabel: "অ্যানিমেশনটি আবার দেখুন", play: "▶ চালান", playLabel: "শুরু থেকে প্রতিটি ধাপ দেখুন", swipe: "পুরো চিত্রটি দেখতে পাশে সোয়াইপ করুন →" },
  }[LANG];

  /* ---------- Language switch: remember the choice, keep the reader's section ---------- */
  // The listing pages read "blog-lang" in <head> and jump to the reader's language.
  document.querySelectorAll(".lang-switch a[data-lang]").forEach((a) =>
    a.addEventListener("click", () => {
      try { localStorage.setItem("blog-lang", a.dataset.lang); } catch (e) { /* storage blocked */ }
      // headings carry the same ids in both languages, so #section survives the switch
      if (location.hash && document.querySelector(".article-wrap")) a.hash = location.hash;
    })
  );

  /* ---------- Listing: category filter + search ---------- */
  const grid = document.getElementById("post-grid");
  if (grid) {
    const cards = [...grid.querySelectorAll(".post-card")];
    const buttons = [...document.querySelectorAll("#filters button")];
    const search = document.getElementById("post-search");
    const featured = document.getElementById("featured");
    const noMatch = document.getElementById("no-match");
    let filter = "all";

    const apply = () => {
      const q = search.value.trim().toLowerCase();
      const filtering = filter !== "all" || q !== "";
      grid.classList.toggle("filtering", filtering);
      featured?.classList.toggle("is-hidden", filtering);
      let shown = 0;
      cards.forEach((c) => {
        const ok = (filter === "all" || c.dataset.cat === filter) && c.textContent.toLowerCase().includes(q);
        c.hidden = !ok;
        if (ok && (filtering || !c.classList.contains("is-featured"))) shown++;
      });
      if (noMatch) noMatch.hidden = shown > 0 || !filtering;
    };

    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        buttons.forEach((x) => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        filter = b.dataset.f;
        apply();
      })
    );
    search?.addEventListener("input", apply);
  }

  /* ---------- Article: code block header + copy ---------- */
  document.querySelectorAll(".prose div.highlighter-rouge").forEach((block) => {
    const lang = [...block.classList].find((c) => c.startsWith("language-"))?.slice(9) || "code";
    const head = document.createElement("div");
    head.className = "code-head";
    head.innerHTML = '<div class="dots"><span></span><span></span><span></span></div><button type="button" class="code-copy"></button>';
    const btn = head.querySelector("button");
    btn.textContent = lang === "plaintext" ? T.copy : lang + " · " + T.copy;
    btn.addEventListener("click", () => {
      navigator.clipboard?.writeText(block.querySelector("code").innerText).then(() => {
        const prev = btn.textContent;
        btn.textContent = T.copied;
        setTimeout(() => (btn.textContent = prev), 1500);
      });
    });
    block.prepend(head);
  });

  /* ---------- Article: copy link ---------- */
  document.querySelector(".copy-link")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    navigator.clipboard?.writeText(location.href).then(() => {
      btn.classList.add("copied");
      setTimeout(() => btn.classList.remove("copied"), 1500);
    });
  });

  /* ---------- View count (GoatCounter). Stays hidden if the count can't be loaded. ---------- */
  const views = document.getElementById("views");
  if (views) {
    fetch(views.dataset.src)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        const n = Number(String(data.count).replace(/\D/g, "")); // the count arrives as text, like "1 240"
        if (n < Math.max(1, Number(views.dataset.from))) return;
        views.textContent = " · " + n.toLocaleString(LANG === "bn" ? "bn-BD" : "en-US") + " " + (n === 1 ? views.dataset.one : views.dataset.many);
        views.hidden = false;
      })
      .catch(() => {});
  }

  /* ---------- Article: table of contents ---------- */
  const toc = document.getElementById("toc");
  const headings = [...document.querySelectorAll(".prose h2[id]")];
  if (toc && headings.length >= 2) {
    const links = headings.map((h) => {
      const a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.textContent;
      toc.appendChild(a);
      return a;
    });
    toc.hidden = false;
    const wide = window.matchMedia("(min-width: 1201px)");
    const fit = () => { toc.open = wide.matches; };
    fit();
    wide.addEventListener("change", fit);
    toc.addEventListener("click", (e) => {
      if (wide.matches) { if (e.target.closest("summary")) e.preventDefault(); } // always open beside the article
      else if (e.target.closest("a")) toc.open = false;
    });
    const spy = () => {
      let i = 0;
      headings.forEach((h, n) => { if (h.getBoundingClientRect().top < 140) i = n; });
      links.forEach((a, n) => a.classList.toggle("on", n === i));
    };
    window.addEventListener("scroll", spy, { passive: true });
    spy();
  }

  /* ---------- Article: animated figures (play on scroll, replay, tooltips) ---------- */
  const figs = [...document.querySelectorAll(".prose .viz")];
  if (figs.length) {
    const motionOK = window.matchMedia("(prefers-reduced-motion: no-preference)").matches && "IntersectionObserver" in window;
    const play = (f) => {
      f.classList.remove("is-playing");
      void f.getBoundingClientRect(); // restart the CSS animations
      f.classList.add("is-playing");
    };
    const io = motionOK
      ? new IntersectionObserver((entries) => entries.forEach((en) => {
          if (en.isIntersecting) { en.target.classList.add("is-playing"); io.unobserve(en.target); }
        }), { threshold: 0.3 })
      : null;

    figs.forEach((f) => {
      if (io && !f.classList.contains("viz-steps") && f.querySelector(".a-in, .a-draw, .a-grow, .a-pop, .a-travel")) {
        f.classList.add("armed");
        io.observe(f);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "viz-replay";
        btn.textContent = T.replay;
        btn.setAttribute("aria-label", T.replayLabel);
        btn.addEventListener("click", () => play(f));
        f.querySelector(".viz-head")?.appendChild(btn);
      }

      // on narrow screens the figure scrolls sideways inside its card; say so
      const sc = f.querySelector(".viz-scroll");
      if (sc) {
        const hint = document.createElement("p");
        hint.className = "viz-hint";
        hint.textContent = T.swipe;
        sc.before(hint);
        const check = () => f.classList.toggle("is-scrollable", sc.scrollWidth > sc.clientWidth + 4);
        check();
        window.addEventListener("resize", check, { passive: true });
      }

      const marks = f.querySelectorAll("[data-tip]");
      if (!marks.length) return;
      const tip = document.createElement("div");
      tip.className = "viz-tip";
      tip.setAttribute("aria-hidden", "true"); // marks carry their own aria-label
      f.appendChild(tip);
      const show = (m, cx, cy) => {
        const strong = document.createElement("strong");
        strong.textContent = m.dataset.tip;
        const sub = document.createElement("span");
        sub.textContent = m.dataset.tipSub || "";
        tip.replaceChildren(strong, sub);
        const fr = f.getBoundingClientRect();
        const r = m.getBoundingClientRect();
        const x = (cx ?? r.left + r.width / 2) - fr.left;
        const y = (cy ?? r.top) - fr.top;
        let left = x + 14;
        if (left + tip.offsetWidth > fr.width - 8) left = x - tip.offsetWidth - 14;
        let top = y - tip.offsetHeight - 12;
        if (top < 8) top = y + 18;
        tip.style.left = Math.max(8, left) + "px";
        tip.style.top = top + "px";
        tip.classList.add("on");
      };
      const hide = () => tip.classList.remove("on");
      marks.forEach((m) => {
        m.addEventListener("pointermove", (ev) => show(m, ev.clientX, ev.clientY));
        m.addEventListener("pointerleave", hide);
        m.addEventListener("focus", () => show(m));
        m.addEventListener("blur", hide);
      });
    });

    /* ---------- Step-through figures (.viz-steps) ----------
       Buttons in .viz-ctl carry data-go="n" and data-note. Marks inside the figure react to the step:
         data-on="0 2", "1-3" or "2+"   visible only on those steps
         data-text / data-fill / data-sw / data-tx = JSON array, one value per step
           (text content, fill colour, stroke width, translateX in px)
       The markup itself shows the last step, so the figure reads correctly without JS. */
    document.querySelectorAll(".prose .viz-steps").forEach((f) => {
      const btns = [...f.querySelectorAll(".viz-ctl button[data-go]")];
      const n = btns.length;
      if (!n) return;
      const note = f.querySelector(".viz-note");
      const steps = (spec) => {
        const s = new Set();
        spec.trim().split(/\s+/).forEach((tok) => {
          let m;
          if ((m = tok.match(/^(\d+)\+$/))) for (let i = +m[1]; i < n; i++) s.add(i);
          else if ((m = tok.match(/^(\d+)-(\d+)$/))) for (let i = +m[1]; i <= +m[2]; i++) s.add(i);
          else if (tok) s.add(+tok);
        });
        return s;
      };
      const list = (v) => { try { return JSON.parse(v); } catch (e) { return null; } };
      const marks = [...f.querySelectorAll("[data-on], [data-text], [data-fill], [data-sw], [data-tx]")].map((el) => ({
        el,
        on: el.dataset.on != null ? steps(el.dataset.on) : null,
        text: list(el.dataset.text), fill: list(el.dataset.fill), sw: list(el.dataset.sw), tx: list(el.dataset.tx),
      }));
      let step = n - 1, timer = null, touched = false;
      const go = (s) => {
        step = s;
        btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === s)));
        marks.forEach((m) => {
          if (m.on) m.el.classList.toggle("is-off", !m.on.has(s));
          if (m.text) m.el.textContent = m.text[s];
          if (m.fill) m.el.style.fill = m.fill[s];
          if (m.sw) m.el.style.strokeWidth = m.sw[s];
          if (m.tx) m.el.style.transform = "translateX(" + m.tx[s] + "px)";
        });
        if (note) note.textContent = btns[s].dataset.note || "";
      };
      const stop = () => { clearTimeout(timer); timer = null; };
      const play = () => {
        stop();
        go(0);
        const wait = +f.dataset.dur || 3200;
        const next = () => { if (step < n - 1) timer = setTimeout(() => { go(step + 1); next(); }, wait); };
        next();
      };
      btns.forEach((b, i) => b.addEventListener("click", () => { touched = true; stop(); go(i); }));

      if (motionOK) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "viz-replay";
        btn.textContent = T.play;
        btn.setAttribute("aria-label", T.playLabel);
        btn.addEventListener("click", () => { f.classList.add("is-playing"); play(); });
        f.querySelector(".viz-head")?.appendChild(btn);
        go(0);
        // play once when the figure is well into view; stop if the reader takes over first
        const watch = new IntersectionObserver((entries) => entries.forEach((en) => {
          if (!en.isIntersecting) return;
          watch.disconnect();
          f.classList.add("is-playing");
          if (!touched) play();
        }), { threshold: 0.45 });
        watch.observe(f);
      } else {
        go(n - 1);
      }
      requestAnimationFrame(() => f.classList.add("is-ready"));
    });
  }
})();
