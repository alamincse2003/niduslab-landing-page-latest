/* assets/js/nav.js
 *
 * ROLE: the header's behaviour, after NidusERP's landing-nav.tsx — glass that intensifies after 24px of
 * scroll, the teal→marigold reading-progress bar, the mobile drawer, the Products mega menu and the
 * Sign-in menu (keyboard: Esc closes, focus returns to the trigger; clicks outside close).
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  /* Open/close one disclosure (mega menu, sign-in menu or drawer). */
  function setOpen(trigger, panel, open) {
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (panel.classList.contains('drawer')) {
      panel.classList.toggle('is-open', open);
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
      panel.inert = !open;
    } else {
      panel.hidden = !open;
    }
  }

  /* Close every open disclosure except `keep`. */
  function closeAll(keep) {
    N.$$('[data-disclosure]').forEach(function (t) {
      if (t === keep) return;
      var p = document.getElementById(t.getAttribute('aria-controls'));
      if (p && t.getAttribute('aria-expanded') === 'true') setOpen(t, p, false);
    });
  }

  N.nav = {
    init: function () {
      var nav = N.$('.site-nav');
      if (!nav) return;
      var bar = N.$('.site-nav__progress', nav);
      var ticking = false;

      /* Scroll feedback: one rAF per frame at most; transforms only. */
      function onScroll() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          var y = window.scrollY || window.pageYOffset;
          nav.classList.toggle('is-scrolled', y > 24);
          if (bar && !N.reduceMotion()) {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
          }
          ticking = false;
        });
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();

      /* Disclosures: every trigger names its panel with aria-controls. */
      var triggers = N.$$('[data-disclosure]');
      triggers.forEach(function (t) {
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (!panel) return;
        setOpen(t, panel, false);
        t.addEventListener('click', function (e) {
          e.stopPropagation();
          var open = t.getAttribute('aria-expanded') !== 'true';
          closeAll(t);
          setOpen(t, panel, open);
          if (open && t.hasAttribute('data-focus-first')) {
            var first = panel.querySelector('a, button');
            if (first) first.focus();
          }
        });
      });

      /* Click outside or Esc closes; Esc returns focus to the trigger that opened the panel. */
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.mega, .menu__panel, .drawer, [data-disclosure]')) closeAll(null);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        var open = triggers.filter(function (t) {
          return t.getAttribute('aria-expanded') === 'true';
        })[0];
        if (open) {
          closeAll(null);
          open.focus();
        }
      });

      /* Following a link inside the drawer or a menu closes it. */
      N.$$('.drawer a, .mega a, .menu__panel a').forEach(function (a) {
        a.addEventListener('click', function () {
          closeAll(null);
        });
      });

      /* Leaving the drawer breakpoint closes it so it never stays open behind the desktop bar. */
      window.matchMedia('(min-width: 1180px)').addEventListener('change', function () {
        closeAll(null);
      });
    }
  };
})();
