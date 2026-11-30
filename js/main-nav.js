/* js/main-nav.js
 *
 * Behaviour of the main site's navbar (markup and styles: css/main-nav.css):
 *   - desktop menus open on click (and on hover with a mouse); a click outside or Esc closes them;
 *   - the hamburger opens the side drawer; the close button, the backdrop or Esc close it;
 *   - drawer sections (Features, Get a Quote, Career) open as an accordion.
 */
(() => {
  'use strict';

  const dropdowns = [...document.querySelectorAll('.mn-dd')];
  const hover = window.matchMedia('(hover: hover) and (min-width: 1025px)');

  function setOpen(dd, on) {
    dd.classList.toggle('open', on);
    dd.querySelector('.mn-trigger')?.setAttribute('aria-expanded', String(on));
  }
  const closeAll = (except) => dropdowns.forEach((dd) => dd !== except && setOpen(dd, false));

  dropdowns.forEach((dd) => {
    const trigger = dd.querySelector('.mn-trigger');
    let timer;
    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = !dd.classList.contains('open');
      closeAll(dd);
      setOpen(dd, on);
    });
    dd.addEventListener('mouseenter', () => {
      if (!hover.matches) return;
      clearTimeout(timer);
      closeAll(dd);
      setOpen(dd, true);
    });
    dd.addEventListener('mouseleave', () => {
      if (!hover.matches) return;
      timer = setTimeout(() => setOpen(dd, false), 150);
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.mn-dd')) closeAll();
  });

  // Drawer (tablets and phones)
  const burger = document.querySelector('.mn-burger');
  const drawer = document.querySelector('.mn-drawer');
  const backdrop = document.querySelector('.mn-backdrop');
  const closeBtn = document.querySelector('.mn-drawer-close');

  function setDrawer(on) {
    if (!drawer) return;
    drawer.classList.toggle('open', on);
    backdrop?.classList.toggle('open', on);
    burger?.classList.toggle('open', on);
    drawer.setAttribute('aria-hidden', String(!on));
    burger?.setAttribute('aria-expanded', String(on));
    document.documentElement.style.overflow = on ? 'hidden' : '';
    if (on) closeBtn?.focus();
    else burger?.focus();
  }

  burger?.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
  closeBtn?.addEventListener('click', () => setDrawer(false));
  backdrop?.addEventListener('click', () => setDrawer(false));
  drawer?.querySelectorAll('a[href^="#"], a[href*="index.html#"]').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  document.querySelectorAll('.mn-acc').forEach((acc) => {
    const t = acc.querySelector('.mn-acc-trigger');
    t?.addEventListener('click', () => {
      const on = !acc.classList.contains('open');
      acc.classList.toggle('open', on);
      t.setAttribute('aria-expanded', String(on));
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (drawer?.classList.contains('open')) setDrawer(false);
    closeAll();
  });
})();
