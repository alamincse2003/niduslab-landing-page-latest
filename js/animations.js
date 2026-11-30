/* ==========================================================================
   NidusLab — Minimal animations (plain JavaScript, ~1 KB)
   --------------------------------------------------------------------------
   Per the CEO brief, motion is limited to:
   1. A gentle fade-up the first time each [data-reveal] element appears
      (items in the same grid follow each other with a small stagger)
   2. Numbers counting up once ([data-count])
   (Continuous section animations — AI agent run, NidusOne board — live in main.js.)
   Reduced motion: everything is shown immediately, no counting.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = [...document.querySelectorAll('[data-reveal]')];
  // NidusLab-website's reveal.js counts every [data-count] on the page; don't count twice when it is loaded.
  const counters = window.Nidus ? [] : [...document.querySelectorAll('[data-count]')];

  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return; // counters keep their final values from the HTML
  }

  root.classList.add('reveal-ready');

  /* ---------- 1. Reveal ---------- */
  // Stagger siblings that share a parent (cards in a grid, list items…)
  const groups = new Map();
  items.forEach((el) => {
    const parent = el.parentElement.closest('ul, ol, .row, .hero-inner, header') || el.parentElement;
    const list = groups.get(parent) || [];
    list.push(el);
    groups.set(parent, list);
  });
  groups.forEach((list) => {
    list.forEach((el, i) => el.style.setProperty('--reveal-delay', `${Math.min(i, 6) * 70}ms`));
  });

  const revealObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      obs.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

  items.forEach((el) => revealObserver.observe(el));

  /* ---------- 2. Count-up numbers ---------- */
  const DURATION = 1600;
  const easeOut = (t) => 1 - (1 - t) ** 3;

  function countUp(el) {
    const end = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    const start = performance.now();

    const tick = (now) => {
      const t = Math.min((now - start) / DURATION, 1);
      el.textContent = `${prefix}${(end * easeOut(t)).toFixed(decimals)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const countObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      countUp(entry.target);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.6 });

  counters.forEach((el) => countObserver.observe(el));
})();
