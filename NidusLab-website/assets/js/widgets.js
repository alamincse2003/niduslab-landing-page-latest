/* assets/js/widgets.js
 *
 * ROLE: the small interactive pieces, each self-contained:
 *   tabs       — ARIA tabs (vertical or horizontal) with NidusERP's sliding active pill and arrow keys;
 *   accordion  — the FAQ: one panel open at a time, the + rolls to × (CSS), height animates 0fr → 1fr;
 *   clock      — the footer's live time in the Dhaka and New York offices (Intl, no network);
 *   rail       — the home page's numbered section rail (scrollspy band at the viewport centre);
 *   segmented  — two-option switches that show/hide panels (e.g. job seekers / employers).
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  /* ── Tabs ── */
  function setupTabs(root) {
    var list = N.$('[role="tablist"]', root);
    var tabs = N.$$('[role="tab"]', root);
    if (!list || !tabs.length) return;
    var pill = document.createElement('span');
    pill.className = 'tabs__pill';
    pill.setAttribute('aria-hidden', 'true');
    list.appendChild(pill);

    /* Move the pill under the selected tab (transform + size, no layout thrash beyond one read). */
    function placePill(tab) {
      pill.style.width = tab.offsetWidth + 'px';
      pill.style.height = tab.offsetHeight + 'px';
      pill.style.transform = 'translate(' + tab.offsetLeft + 'px,' + tab.offsetTop + 'px)';
    }
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) {
          panel.hidden = !on;
          if (on) {
            panel.classList.remove('is-entering');
            void panel.offsetWidth;
            panel.classList.add('is-entering');
          }
        }
      });
      placePill(tab);
      reveal(tab);
      if (focus) tab.focus();
    }
    /* Phones (mobile audit, 2026-11-19): a tab row that scrolls sideways fades at the edge where more tabs wait
       (components.css .has-more-*), and the chosen tab slides to the middle of the row so it is never half hidden.
       Only the row scrolls, never the page. */
    function edges() {
      var max = list.scrollWidth - list.clientWidth;
      list.classList.toggle('has-more-start', max > 1 && list.scrollLeft > 1);
      list.classList.toggle('has-more-end', max > 1 && list.scrollLeft < max - 1);
    }
    function reveal(tab) {
      var max = list.scrollWidth - list.clientWidth;
      if (max <= 1) return;
      var left = Math.max(0, Math.min(max, tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2));
      if (list.scrollTo) list.scrollTo({ left: left, behavior: N.reduceMotion() ? 'auto' : 'smooth' });
      else list.scrollLeft = left;
    }
    list.addEventListener('scroll', edges, { passive: true });
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        select(t, false);
      });
      t.addEventListener('keydown', function (e) {
        var dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
        if (e.key === 'Home') dir = -i;
        if (e.key === 'End') dir = tabs.length - 1 - i;
        if (!dir) return;
        e.preventDefault();
        select(tabs[(i + dir + tabs.length) % tabs.length], true);
      });
    });
    var initial = tabs.filter(function (t) {
      return t.getAttribute('aria-selected') === 'true';
    })[0] || tabs[0];
    select(initial, false);
    edges();
    window.addEventListener('resize', function () {
      var cur = tabs.filter(function (t) {
        return t.getAttribute('aria-selected') === 'true';
      })[0];
      if (cur) placePill(cur);
      edges();
    });
  }

  N.tabs = {
    init: function () {
      N.$$('[data-tabs]').forEach(setupTabs);
      /* Segmented switches: buttons with aria-pressed + data-show="panel-id". */
      N.$$('[data-segmented]').forEach(function (seg) {
        var opts = N.$$('[data-show]', seg);
        opts.forEach(function (o) {
          o.addEventListener('click', function () {
            opts.forEach(function (x) {
              var on = x === o;
              x.setAttribute('aria-pressed', on ? 'true' : 'false');
              var p = document.getElementById(x.getAttribute('data-show'));
              if (p) p.hidden = !on;
            });
          });
        });
      });
    }
  };

  /* ── Accordion (FAQ) ── */
  N.accordion = {
    init: function () {
      N.$$('[data-accordion]').forEach(function (acc) {
        var btns = N.$$('.faq__btn', acc);
        btns.forEach(function (b) {
          var panel = document.getElementById(b.getAttribute('aria-controls'));
          if (panel) panel.inert = b.getAttribute('aria-expanded') !== 'true';
          b.addEventListener('click', function () {
            var open = b.getAttribute('aria-expanded') !== 'true';
            btns.forEach(function (o) {
              var p = document.getElementById(o.getAttribute('aria-controls'));
              var on = o === b && open;
              o.setAttribute('aria-expanded', on ? 'true' : 'false');
              if (p) {
                p.classList.toggle('is-open', on);
                p.inert = !on;
              }
            });
          });
        });
      });
    }
  };

  /* ── Office clocks (footer) ── */
  N.clock = {
    init: function () {
      var box = N.$('[data-clock]');
      var D = window.NIDUS_DATA;
      if (!box || !D || !window.Intl) return;
      function fmt(tz) {
        return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date());
      }
      function tick() {
        box.textContent = D.offices
          .map(function (o) {
            return o.city + ' ' + fmt(o.tz);
          })
          .join('  ·  ');
      }
      tick();
      window.setInterval(tick, 30000);
    }
  };

  /* ── Section rail (home, ≥ 1440px) ── */
  N.rail = {
    init: function () {
      var links = N.$$('.rail__link');
      if (!links.length || !('IntersectionObserver' in window)) return;
      var byId = {};
      links.forEach(function (a) {
        byId[a.getAttribute('href').slice(1)] = a;
      });
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (e) {
            if (!e.isIntersecting) return;
            links.forEach(function (a) {
              a.removeAttribute('aria-current');
            });
            var a = byId[e.target.id];
            if (a) a.setAttribute('aria-current', 'true');
          });
        },
        { rootMargin: '-45% 0px -50% 0px' }
      );
      Object.keys(byId).forEach(function (id) {
        var s = document.getElementById(id);
        if (s) io.observe(s);
      });
    }
  };
})();
