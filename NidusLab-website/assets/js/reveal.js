/* assets/js/reveal.js
 *
 * ROLE: one-shot entrance animations, after NidusERP lib/landing-motion.ts —
 *   - .reveal / .reveal--blur  → fadeUp / blurUp when the element enters the viewport (once);
 *   - [data-stagger]            → numbers its .reveal children (--i) so they enter one after another;
 *   - [data-sweep="cols"]       → grid "sweep": delay grows with row + column (staggerGrid);
 *   - .line-reveal (hero)        → headline lines rule themselves in on load;
 *   - [data-count]               → numbers count up (easeOutCubic) the first time they are seen.
 * Under prefers-reduced-motion nothing is hidden and numbers show their final value immediately.
 *
 * Once an element's entrance has finished, it drops .reveal / .reveal--blur (settle). The entrance styles would
 * otherwise stay in force for good — `.js .reveal.is-in { transform: none }` cancelled the cards' hover lift, and the
 * reveal's staggered transition replaced the card's own, so hovers were late and snapped (owner, 2026-11-19:
 * NidusERP's card hover everywhere). `is-in` stays, because other effects key off it.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  /* Give children of a stagger group their index, and grid items their sweep delay. */
  function index() {
    N.$$('[data-stagger]').forEach(function (group) {
      var step = group.getAttribute('data-stagger');
      if (step) group.style.setProperty('--stagger', step + 'ms');
      N.$$('.reveal, .reveal-rule', group).forEach(function (el, i) {
        if (!el.style.getPropertyValue('--i')) el.style.setProperty('--i', i);
      });
    });
    N.$$('[data-sweep]').forEach(function (grid) {
      var cols = parseInt(grid.getAttribute('data-sweep'), 10) || 3;
      N.$$(':scope > .reveal', grid).forEach(function (el, i) {
        var row = Math.floor(i / cols);
        var col = i % cols;
        el.style.setProperty('--i', 0);
        el.style.setProperty('--d', (row + col) * 70 + 'ms');
      });
    });
  }

  /* Count a number up from 0 once (the NidusERP use-count-up easing). */
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var suffix = el.getAttribute('data-suffix') || '';
    var decimals = (el.getAttribute('data-count').split('.')[1] || '').length;
    if (N.reduceMotion() || isNaN(target)) {
      el.textContent = target.toFixed(decimals) + suffix;
      return;
    }
    var start = performance.now();
    var dur = parseInt(el.getAttribute('data-duration'), 10) || 900;
    function tick(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (t < 1) window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }

  /* After the entrance transition (its delay + duration), drop the reveal classes so the element's own
     styles — hover lift and transitions — apply again. A timer, not transitionend, so it also settles when the
     element was already visible or nothing transitioned. */
  function settle(el) {
    if (!el.classList.contains('reveal')) return;
    var cs = window.getComputedStyle(el);
    function longest(list) {
      return Math.max.apply(null, String(list).split(',').map(function (t) {
        var v = parseFloat(t) || 0;
        return /ms\s*$/.test(t) ? v : v * 1000;
      }));
    }
    var wait = longest(cs.transitionDelay) + longest(cs.transitionDuration) + 80;
    window.setTimeout(function () {
      el.classList.remove('reveal', 'reveal--blur');
    }, wait);
  }

  /* Show one target: start its entrance, count its number up, and settle it afterwards. */
  function show(el) {
    el.classList.add('is-in');
    if (el.hasAttribute('data-count')) countUp(el);
    settle(el);
  }

  N.reveal = {
    init: function () {
      index();
      var targets = N.$$('.reveal, .reveal-rule, .ruled, .steps, [data-count]');

      /* Without motion (or without IntersectionObserver) everything is simply shown. */
      if (N.reduceMotion() || !('IntersectionObserver' in window)) {
        targets.forEach(function (el) {
          el.classList.add('is-in');
          if (el.hasAttribute('data-count')) countUp(el);
        });
        N.$$('.line-reveal, .underline-draw').forEach(function (el) {
          el.classList.add('is-in');
        });
        return;
      }

      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var el = entry.target;
            show(el);
            io.unobserve(el);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
      );
      targets.forEach(function (el) {
        io.observe(el);
      });

      /* Safety net: a jump (anchor link, Home/End key, find-in-page) can skip past an element without it
         ever intersecting. On scroll, anything already above the viewport's bottom edge is shown. */
      var pending = targets.slice();
      var queued = false;
      function sweep() {
        queued = false;
        var limit = window.innerHeight;
        pending = pending.filter(function (el) {
          if (el.classList.contains('is-in')) return false;
          if (el.getBoundingClientRect().top < limit) {
            show(el);
            io.unobserve(el);
            return false;
          }
          return true;
        });
        if (!pending.length) window.removeEventListener('scroll', onScroll);
      }
      function onScroll() {
        if (!queued) {
          queued = true;
          window.requestAnimationFrame(sweep);
        }
      }
      window.addEventListener('scroll', onScroll, { passive: true });

      /* Hero headline: lines rule in on load (two frames so the hidden state paints first). */
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          N.$$('.line-reveal, .underline-draw').forEach(function (el) {
            el.classList.add('is-in');
          });
        });
      });
    }
  };
})();
