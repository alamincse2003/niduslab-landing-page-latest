/* assets/js/smooth.js
 *
 * ROLE: smooth scrolling with Lenis, exactly as the NidusERP landing configures it
 * (duration 1.05, smooth wheel, in-page anchors land 72px below the sticky bar). Skipped under
 * prefers-reduced-motion (native jumps) and if the vendored script did not load (native smooth scroll).
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  N.smooth = {
    lenis: null,
    init: function () {
      if (N.reduceMotion() || typeof window.Lenis !== 'function') return;
      var lenis = new window.Lenis({ duration: 1.05, smoothWheel: true });
      N.smooth.lenis = lenis;

      /* One rAF loop drives Lenis; it stops while the tab is hidden. */
      function raf(time) {
        lenis.raf(time);
        window.requestAnimationFrame(raf);
      }
      window.requestAnimationFrame(raf);

      /* In-page anchors (nav, rail, skip link) glide instead of jumping. Lenis owns scroll position,
         so element.scrollIntoView() would do nothing here. */
      document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]');
        if (!a) return;
        var id = a.getAttribute('href');
        if (!id || id === '#') return;
        var el = document.getElementById(id.slice(1));
        if (!el) return;
        e.preventDefault();
        lenis.scrollTo(el, { offset: -72 });
        if (id === '#main') el.focus({ preventScroll: true });
      });

      /* Opening a page at #section: land on it after layout settles. */
      if (window.location.hash.length > 1) {
        var target = document.getElementById(window.location.hash.slice(1));
        if (target) {
          window.setTimeout(function () {
            lenis.scrollTo(target, { offset: -72, immediate: true });
          }, 60);
        }
      }
    }
  };
})();
