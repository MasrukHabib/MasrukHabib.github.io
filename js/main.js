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
