/* js/main-nav.js
 *
 * Behaviour of the navbar (NidusLab-website design), on the landing pages (index.html, industries.html:
 * .nl-site-nav, styles in css/nidus.css) and on the reference pages (NidusLab-website/pages: .site-nav, styles in
 * their own CSS plus assets/css/landing-nav.css), after NidusLab-website/assets/js/nav.js:
 *   - the Products menu and the mobile drawer open and close on click;
 *     a click outside or Esc closes them (Esc returns focus to the button), and following a link closes them;
 *   - menus fade out before they hide;
 *   - the bar gets its scrolled look (.is-scrolled) after 24px, and the reading-progress line follows the scroll;
 *   - leaving the drawer's breakpoint closes it.
 */
(() => {
  'use strict';

  const nav = document.querySelector('.nl-site-nav, .site-nav');
  if (!nav) return;

  const triggers = [...nav.querySelectorAll('[data-disclosure]')];
  const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CLOSE_MS = 180; // matches the fade-out in css/nidus.css (nl-menu-out)

  function setOpen(trigger, panel, open) {
    trigger.setAttribute('aria-expanded', String(open));
    if (panel.classList.contains('drawer')) {
      panel.classList.toggle('is-open', open);
      panel.setAttribute('aria-hidden', String(!open));
      panel.inert = !open;
      return;
    }
    clearTimeout(panel.closeTimer);
    panel.classList.remove('is-closing');
    if (open) {
      panel.hidden = false;
    } else if (!panel.hidden && !reduce) {
      // Fade out, then hide.
      panel.classList.add('is-closing');
      panel.closeTimer = setTimeout(() => {
        panel.hidden = true;
        panel.classList.remove('is-closing');
      }, CLOSE_MS);
    } else {
      panel.hidden = true;
    }
  }

  function closeAll(keep) {
    triggers.forEach((t) => {
      const p = panelOf(t);
      if (t !== keep && p && t.getAttribute('aria-expanded') === 'true') setOpen(t, p, false);
    });
  }

  triggers.forEach((t) => {
    const panel = panelOf(t);
    if (!panel) return;
    setOpen(t, panel, false);
    t.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = t.getAttribute('aria-expanded') !== 'true';
      closeAll(t);
      setOpen(t, panel, open);
    });
  });

  document.addEventListener('click', (e) => {
    // Only the white panels count as inside: the .mega strip around its panel is empty space.
    if (!e.target.closest('.mega__panel, .menu__panel, .drawer, [data-disclosure]')) closeAll(null);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = triggers.find((t) => t.getAttribute('aria-expanded') === 'true');
    if (open) {
      closeAll(null);
      open.focus();
    }
  });
  nav.querySelectorAll('.drawer a, .mega a, .menu__panel a').forEach((a) => a.addEventListener('click', () => closeAll(null)));
  window.matchMedia('(min-width: 1180px)').addEventListener('change', () => closeAll(null));

  // Scrolled look and reading progress: one rAF per frame at most; the progress line moves by transform only.
  const bar = nav.querySelector('.site-nav__progress');
  let queued = false;
  const update = () => {
    queued = false;
    nav.classList.toggle('is-scrolled', window.scrollY > 24);
    if (bar && !reduce) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    }
  };
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
})();
