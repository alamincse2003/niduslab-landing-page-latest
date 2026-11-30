/* ==========================================================================
   NidusLab — UI behaviour (plain JavaScript, no animation libraries)
   --------------------------------------------------------------------------
   1. Footer year
   2. Navbar: scrolled state, mobile menu, active link, back-to-top
   2b. Nav menus: hover to open on desktop
   4. Testimonial slider
   6. Footer brand wordmark (soft fade-in on scroll)
   7. Hero map hint placement
   8. iALab workstation demo (illustrative, plays while on screen)
   9. Rail and nav highlight end at the closing section
   12. Ecosystem journey dot stops (mobile)
   ========================================================================== */
(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. FOOTER YEAR
     ------------------------------------------------------------------------ */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     2. NAVBAR
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const navCollapseEl = document.getElementById('primaryNav');
  const toTop = document.getElementById('toTop');

  let scrollQueued = false;
  const onScroll = () => {
    scrollQueued = false;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    if (toTop) toTop.classList.toggle('is-visible', y > window.innerHeight);
  };
  onScroll();
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }, { passive: true });

  /* ------------------------------------------------------------------------
     4. TESTIMONIAL SLIDER
     Buttons, dots, arrow keys, swipe; slow autoplay that pauses on hover /
     focus, only runs while visible, and is off for reduced motion.
     ------------------------------------------------------------------------ */
  const slider = document.getElementById('tSlider');

  if (slider) {
    const track = slider.querySelector('.t-track');
    const slides = [...slider.querySelectorAll('.t-slide')];
    const dotsWrap = slider.querySelector('.t-dots');
    const AUTOPLAY_MS = 7000;
    let index = 0;
    let timer = null;

    const dots = slides.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 't-dot';
      dot.setAttribute('aria-label', `Show testimonial ${i + 1}`);
      dot.addEventListener('click', () => { goTo(i); restart(); });
      dotsWrap.appendChild(dot);
      return dot;
    });

    function goTo(i) {
      index = (i + slides.length) % slides.length;
      track.style.transform = `translateX(${-index * 100}%)`;
      slides.forEach((s, n) => {
        s.setAttribute('aria-hidden', String(n !== index));
        s.inert = n !== index;
      });
      dots.forEach((d, n) => d.setAttribute('aria-current', String(n === index)));
    }

    const next = () => goTo(index + 1);
    const prev = () => goTo(index - 1);
    function stop() { clearInterval(timer); timer = null; }
    function start() { if (!prefersReducedMotion && !timer) timer = setInterval(next, AUTOPLAY_MS); }
    function restart() { stop(); start(); }

    slider.querySelector('[data-t="next"]').addEventListener('click', () => { next(); restart(); });
    slider.querySelector('[data-t="prev"]').addEventListener('click', () => { prev(); restart(); });
    slider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { next(); restart(); }
      if (e.key === 'ArrowLeft') { prev(); restart(); }
    });
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', start);

    let startX = null;
    const viewport = slider.querySelector('.t-viewport');
    viewport.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    viewport.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 50) { (dx < 0 ? next : prev)(); restart(); }
      startX = null;
    });
    viewport.addEventListener('pointercancel', () => { startX = null; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(slider);
    }
    goTo(0);
  }

  /* ------------------------------------------------------------------------
     2b. NAV MENUS — on desktop with a mouse, menus also open on hover
         (click and keyboard still work through Bootstrap's dropdown).
     ------------------------------------------------------------------------ */
  const hoverNav = window.matchMedia('(min-width: 1200px) and (hover: hover)');
  document.querySelectorAll('.site-nav .nav-dd').forEach((item) => {
    const btn = item.querySelector('[data-bs-toggle="dropdown"]');
    if (!btn) return;
    let closeTimer;
    const dd = () => (window.bootstrap ? window.bootstrap.Dropdown.getOrCreateInstance(btn) : null);
    item.addEventListener('mouseenter', () => {
      if (!hoverNav.matches) return;
      clearTimeout(closeTimer);
      dd()?.show();
    });
    item.addEventListener('mouseleave', () => {
      if (!hoverNav.matches) return;
      closeTimer = setTimeout(() => dd()?.hide(), 150);
    });
  });
  // A menu link closes the menu (and the mobile panel, via the collapse code above for # links).
  document.querySelectorAll('.site-nav .nav-menu a').forEach((a) => a.addEventListener('click', () => {
    const btn = a.closest('.nav-dd')?.querySelector('[data-bs-toggle="dropdown"]');
    if (btn && window.bootstrap) window.bootstrap.Dropdown.getOrCreateInstance(btn).hide();
  }));

  /* ------------------------------------------------------------------------
     6. FOOTER BRAND WORDMARK — soft "NidusLab" wordmark that lifts and
     fades in as it scrolls into view (CSS reads --wm, 0…1).
     Reduced motion / no JS: shown in place.
     ------------------------------------------------------------------------ */
  const wordmark = document.getElementById('footerWordmark');
  if (wordmark && !prefersReducedMotion) {
    let wmQueued = false;
    const updateWordmark = () => {
      wmQueued = false;
      const r = wordmark.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when its top touches the bottom of the screen → 1 once it is fully in view
      const p = Math.min(Math.max((vh - r.top) / Math.max(r.height * 1.15, 1), 0), 1);
      wordmark.style.setProperty('--wm', p.toFixed(3));
    };
    updateWordmark();
    window.addEventListener('scroll', () => {
      if (wmQueued) return;
      wmQueued = true;
      requestAnimationFrame(updateWordmark);
    }, { passive: true });
    window.addEventListener('resize', updateWordmark, { passive: true });
  }

  if (navCollapseEl) {
    navCollapseEl.addEventListener('show.bs.collapse', () => header.classList.add('is-open'));
    navCollapseEl.addEventListener('hidden.bs.collapse', () => header.classList.remove('is-open'));

    // Close the mobile menu after a link is chosen
    navCollapseEl.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => {
        if (!navCollapseEl.classList.contains('show') || !window.bootstrap) return;
        window.bootstrap.Collapse.getOrCreateInstance(navCollapseEl, { toggle: false }).hide();
      });
    });
  }

  // Highlight the nav link for the section in view (cleared on other sections)
  // Only links to sections on this page take part (menu toggles are buttons; Tech Summit is a placeholder).
  const navLinks = [...document.querySelectorAll('.site-nav .nav-link')].filter((a) => /^#./.test(a.getAttribute('href') || ''));
  const linkFor = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
  const sections = [...document.querySelectorAll('main section[id]')]; // NidusLab-website sections sit inside .nl wrappers

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.removeAttribute('aria-current'));
        linkFor.get(entry.target.id)?.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));
  }

  // Placeholder links (href="#") should not jump to the top
  document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  /* ------------------------------------------------------------------------
     7. HERO MAP HINT — the NidusLab-website map script adds its info panel
        and legend after the map; the hint goes right under the map, above
        the panel.
     ------------------------------------------------------------------------ */
  function placeMapHint() {
    const wrap = document.querySelector('.nl-hero .map__wrap');
    const hint = document.querySelector('.hero__maphint');
    if (wrap && hint && wrap.nextElementSibling !== hint) wrap.after(hint);
  }
  placeMapHint();
  document.addEventListener('DOMContentLoaded', placeMapHint);
  /* ------------------------------------------------------------------------
     8. iALab WORKSTATION (#aiChat) — four illustrative cases (Chat, Voice,
        Documents, Copilot). Each one: the message is typed, the agent's steps
        light up one by one in "Agent activity", the answer streams in, and
        anything that costs money waits in the approval box until a named
        person approves it. Cases play in turn while on screen; the tabs jump
        to a case. Reduced motion / no JS: the first case stays as written.
        All data is sample data (as on the iALab site).
     ------------------------------------------------------------------------ */
  const ws = document.getElementById('aiChat');

  if (ws) {
    const log = ws.querySelector('.ai-chat-log');
    const input = ws.querySelector('.ai-chat-input');
    const field = input.firstElementChild;
    const placeholder = field.textContent;
    const trace = ws.querySelector('.ws__trace');
    const stepsEl = ws.querySelector('.ws__steps');
    const approval = ws.querySelector('.ws__approval');
    const companyEl = ws.querySelector('.ws__company');
    const channelEl = ws.querySelector('.ws__channel');
    const tabBtns = [...ws.querySelectorAll('.ws-tab')];

    const CASES = [
      {
        company: 'Northwind Supply Co.', channel: 'Chat',
        q: 'Bhai, black panjabi ta L size e ache?',
        steps: [['Catalogue', 'read'], ['Variant stock', 'read'], ['Price', 'read'], ['Delivery charge', 'draft']],
        a: 'Yes, black in L is in stock, six left. Want me to start an order?',
        hold: { text: 'Create the order and hold it for the shop team.', who: 'Support agent' },
      },
      {
        company: 'Meridian Financial', channel: 'Voice',
        q: "I've lost my card. What do I do?",
        steps: [['Verify identity', 'read'], ['Find the card', 'read'], ['Block request', 'draft']],
        a: "You're verified. I've drafted a block on the card ending 4821 and a replacement. A branch officer confirms it now.",
        hold: { text: 'Block the card and order a replacement.', who: 'Branch staff' },
      },
      {
        company: 'Meridian Financial', channel: 'Documents',
        q: 'Uploaded: national ID and utility bill',
        steps: [['Read both documents', 'read'], ['Match the name', 'read'], ['Check the address', 'read'], ['KYC decision', 'draft']],
        a: 'Names match on both documents. The bill is 4 months old, so I asked the customer for a newer one.',
        hold: { text: 'Approve KYC once the new bill arrives.', who: 'Compliance officer' },
      },
      {
        company: 'Your company · NidusERP', channel: 'Copilot',
        q: 'How much did we spend on payroll last month?',
        steps: [['October payroll journal', 'read'], ['Compare with September', 'read']],
        a: 'October payroll was ৳18.4 lakh, 4% more than September, mostly overtime in Operations.',
        hold: null,
      },
    ];

    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const setTab = (i) => tabBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));

    function reset(c) {
      log.textContent = '';
      stepsEl.textContent = '';
      approval.hidden = true;
      approval.classList.remove('is-approved');
      companyEl.textContent = c.company;
      channelEl.textContent = c.channel;
    }

    // A case is a list of [delay ms, action]; the runner can pause between any two steps.
    function timeline(c) {
      const t = [];
      const items = [];
      let answer;
      t.push([200, () => { reset(c); input.classList.add('is-typing'); field.textContent = ''; }]);
      for (let n = 1; n <= c.q.length; n++) t.push([24, () => { field.textContent = c.q.slice(0, n); }]);
      t.push([350, () => {
        input.classList.remove('is-typing');
        field.textContent = placeholder;
        log.appendChild(el('p', 'ai-msg ai-msg--user', c.q));
      }]);
      c.steps.forEach(([name, kind], i) => {
        t.push([i ? 120 : 400, () => {
          const li = el('li', 'is-work');
          li.append(el('span', null, name), el('em', null, kind === 'draft' ? 'drafting' : 'reading'));
          items[i] = stepsEl.appendChild(li);
        }]);
        t.push([650, () => {
          const done = kind !== 'draft' || !c.hold;
          items[i].className = done ? 'is-done' : 'is-held';
          items[i].lastChild.textContent = done ? 'done' : 'held';
        }]);
      });
      t.push([300, () => { answer = log.appendChild(el('p', 'ai-msg ai-msg--agent', '')); }]);
      const words = c.a.split(' ');
      words.forEach((w, n) => t.push([40, () => { answer.textContent = words.slice(0, n + 1).join(' '); }]));
      if (c.hold) {
        t.push([300, () => {
          approval.hidden = false;
          approval.querySelector('.ws__approval-label').textContent = 'Held for a person';
          approval.querySelector('.ws__approval-text').textContent = c.hold.text;
          approval.querySelector('.ws__approval-who').innerHTML = '';
          approval.querySelector('.ws__approval-who').append('Waits for: ', el('strong', null, c.hold.who));
        }]);
        t.push([1600, () => {
          approval.classList.add('is-approved');
          approval.querySelector('.ws__approval-label').textContent = '✓ Approved by a named person';
          items[items.length - 1].className = 'is-done';
          items[items.length - 1].lastChild.textContent = 'done';
        }]);
      }
      t.push([3800, () => { log.classList.add('is-leaving'); trace.classList.add('is-leaving'); }]);
      t.push([350, () => { log.classList.remove('is-leaving'); trace.classList.remove('is-leaving'); }]);
      return t;
    }

    let current = -1;
    let steps = [];
    let at = 0;
    let timer = null;
    let onScreen = false;

    function play(i) {
      clearTimeout(timer);
      timer = null;
      current = i;
      steps = timeline(CASES[i]);
      at = 0;
      setTab(i);
      tick();
    }
    function tick() {
      if (timer || !onScreen || document.hidden) return;
      if (at >= steps.length) {
        play((current + 1) % CASES.length);
        return;
      }
      const [delay, run] = steps[at];
      timer = setTimeout(() => {
        timer = null;
        at++;
        run();
        tick();
      }, prefersReducedMotion ? 0 : delay);
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
    }

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      // No animation: the tabs still switch cases, each shown complete at once.
      tabBtns.forEach((b, i) => b.addEventListener('click', () => {
        const c = CASES[i];
        reset(c);
        setTab(i);
        log.append(el('p', 'ai-msg ai-msg--user', c.q), el('p', 'ai-msg ai-msg--agent', c.a));
        c.steps.forEach(([name, kind]) => {
          const li = el('li', kind === 'draft' && c.hold ? 'is-held' : 'is-done');
          li.append(el('span', null, name), el('em', null, kind === 'draft' && c.hold ? 'held' : 'done'));
          stepsEl.appendChild(li);
        });
        if (c.hold) {
          approval.hidden = false;
          approval.querySelector('.ws__approval-text').textContent = c.hold.text;
          approval.querySelector('.ws__approval-who').innerHTML = '';
          approval.querySelector('.ws__approval-who').append('Waits for: ', el('strong', null, c.hold.who));
        }
      }));
    } else {
      // A click means the demo is in view: play that case straight away.
      tabBtns.forEach((b, i) => b.addEventListener('click', () => { onScreen = true; play(i); }));
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        if (!onScreen) stop();
        else if (current < 0) play(0);
        else tick();
      }, { threshold: 0.35 }).observe(ws);
      document.addEventListener('visibilitychange', () => (document.hidden ? stop() : tick()));
    }
  }

  /* ------------------------------------------------------------------------
     9. LEAVING THE SECTIONS — the section rail and the nav highlight only
        cover the page's sections. At the closing call to action and the
        footer the rail fades out and no link stays highlighted.
     ------------------------------------------------------------------------ */
  const rail = document.querySelector('.rail');
  const endStart = document.getElementById('demo') || document.querySelector('.site-footer');
  if (endStart) {
    const check = () => {
      // From the moment the closing section reaches the middle of the screen until the page ends.
      const out = endStart.getBoundingClientRect().top < window.innerHeight * 0.5;
      if (rail) rail.classList.toggle('is-out', out);
      if (out) {
        document.querySelectorAll('.rail__link[aria-current], .site-nav .nav-link[aria-current]')
          .forEach((a) => a.removeAttribute('aria-current'));
      }
    };
    window.addEventListener('scroll', check, { passive: true }); // one rect read per scroll event: cheap
    check();
  }

  /* ------------------------------------------------------------------------
     11. PRODUCT CARDS — the button reads just "Visit" (owner, 2026-11-30).
         The cards are built by NidusLab-website render.js on DOMContentLoaded,
         so this runs after it. The aria-label keeps the product name.
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#products .product-card__foot .pill').forEach((pill) => {
      const label = [...pill.childNodes].find((n) => n.nodeType === Node.TEXT_NODE);
      if (label) label.textContent = 'Visit ';
    });
  });

  /* ------------------------------------------------------------------------
     12. ECOSYSTEM JOURNEY DOT — on tablets and phones the timeline runs down
         the page and the steps have different heights, so the travelling
         dot's stops (--y1..--y3: logo centres) are measured here.
     ------------------------------------------------------------------------ */
  const journey = document.querySelector('.journey__track');
  if (journey) {
    const measure = () => {
      [...journey.querySelectorAll('.journey__step')].forEach((step, i) => {
        const logo = step.querySelector('.journey__logo');
        if (!logo) return;
        const y = step.offsetTop + logo.offsetTop + logo.offsetHeight / 2;
        journey.style.setProperty(`--y${i + 1}`, `${y}px`);
      });
    };
    measure();
    window.addEventListener('load', measure);
    window.addEventListener('resize', measure);
  }
})();
