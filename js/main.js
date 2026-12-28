/* ============================================================
   Masruk Habib | Site scripts
   ============================================================ */
(() => {
  "use strict";

  /* ---------- Nav: small-screen menu ---------- */
  const nav = document.getElementById("nav");
  const toggle = document.getElementById("nav-toggle");
  const setMenu = (open) => {
    nav.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("menu-open")));
  nav?.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav?.classList.contains("menu-open")) { setMenu(false); toggle.focus(); }
  });

  /* ---------- Nav: highlight the section in view ---------- */
  const links = [...document.querySelectorAll(".nav-links a")].filter((a) => a.hash && a.pathname === location.pathname);
  if (links.length && "IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.hash === "#" + e.target.id));
      }),
      { rootMargin: "-30% 0px -65% 0px" }
    );
    document.querySelectorAll("main section[id]").forEach((s) => spy.observe(s));
  }

  /* ---------- Hero speech bubble: 1s of typing dots, then 14s of message, on every load ---------- */
  const say = document.getElementById("hero-say");
  if (say && "IntersectionObserver" in window) {
    const hour = new Date().getHours();
    document.getElementById("say-hello").textContent =
      hour < 5 || hour >= 22 ? "Up late too?" : hour < 12 ? "Good morning!" : hour < 17 ? "Good afternoon!" : "Good evening!";
    // one span per word, so the title arrives as if it is being said
    const title = document.getElementById("say-title");
    title.replaceChildren(...title.textContent.trim().split(/\s+/).flatMap((word, i) => {
      const span = document.createElement("span");
      span.textContent = word;
      span.style.setProperty("--i", i);
      return i ? [" ", span] : [span];
    }));
    const hide = () => {
      if (say.matches(":hover, :focus-visible")) setTimeout(hide, 500); // someone is about to click it
      else say.classList.remove("is-on");
    };
    // start once the portrait is on screen, which on phones is after a scroll
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      setTimeout(() => {
        say.classList.add("is-typing");
        setTimeout(() => say.classList.replace("is-typing", "is-on"), 1000);
        setTimeout(hide, 15000);
      }, 500);
    }, { threshold: 0.4 });
    seen.observe(say.parentElement);
  }

  /* ---------- Contact form -> mailto ---------- */
  document.getElementById("contact-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = (id) => document.getElementById(id).value.trim();
    const name = value("cf-name");
    const subject = encodeURIComponent("Portfolio inquiry from " + name);
    const body = encodeURIComponent(value("cf-msg") + "\n\n" + name + "\n" + value("cf-email"));
    window.location.href = "mailto:masrukjim@gmail.com?subject=" + subject + "&body=" + body;
  });

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
