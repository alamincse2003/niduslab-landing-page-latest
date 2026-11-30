/* assets/js/ambient.js
 *
 * ROLE: the landing's ambient layer, kept honest about cost (NidusERP use-ambient-pause + fx/*):
 *   - [data-ambient]  → marked data-offscreen when out of view, which freezes its CSS loops;
 *   - html.is-hidden  → set while the browser tab is hidden, which freezes every loop;
 *   - [data-parallax] → hero layers sink at different speeds while the hero is visible;
 *   - .tilt           → pointer tilt + glare on fine pointers (spring-smoothed in rAF);
 *   - [data-spotlight-grid] → a soft glow follows the cursor over cards.
 * All of it is skipped under prefers-reduced-motion; tilt and spotlight also skip touch screens.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  /* Pause loops of elements that leave the viewport (generous margin so they resume just in time). */
  function offscreen() {
    var els = N.$$('[data-ambient]');
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          e.target.setAttribute('data-offscreen', e.isIntersecting ? 'false' : 'true');
        });
      },
      { rootMargin: '100px 0px' }
    );
    els.forEach(function (el) {
      io.observe(el);
    });
  }

  /* Freeze everything while the tab is in the background. */
  function hiddenTab() {
    function apply() {
      document.documentElement.classList.toggle('is-hidden', document.hidden);
    }
    document.addEventListener('visibilitychange', apply);
    apply();
  }

  /* Hero parallax: layers move by data-parallax px over the hero's height (halved below 768px). */
  function parallax() {
    var layers = N.$$('[data-parallax]');
    if (!layers.length) return;
    var host = layers[0].closest('section');
    var amp = window.matchMedia('(min-width: 768px)').matches ? 1 : 0.5;
    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
      }).observe(host);
    }
    var ticking = false;
    function update() {
      ticking = false;
      if (!visible) return;
      var r = host.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, -r.top / r.height));
      layers.forEach(function (l) {
        var px = parseFloat(l.getAttribute('data-parallax')) * amp * p;
        l.style.transform = 'translate3d(0,' + px.toFixed(1) + 'px,0)';
      });
    }
    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
  }

  /* Pointer tilt: target angles from the pointer, eased toward them each frame (spring feel). */
  function tilt() {
    N.$$('.tilt').forEach(function (stage) {
      var inner = N.$('.tilt__inner', stage);
      var glare = N.$('.tilt__glare', stage);
      if (!inner) return;
      var maxX = parseFloat(stage.getAttribute('data-tilt-x')) || 5;
      var maxY = parseFloat(stage.getAttribute('data-tilt-y')) || 7;
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      function frame() {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        inner.style.setProperty('--rx', cx.toFixed(2) + 'deg');
        inner.style.setProperty('--ry', cy.toFixed(2) + 'deg');
        raf = Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01 ? window.requestAnimationFrame(frame) : 0;
      }
      function kick() {
        if (!raf) raf = window.requestAnimationFrame(frame);
      }
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        tx = -ny * 2 * maxX;
        ty = nx * 2 * maxY;
        if (glare) {
          glare.style.setProperty('--mx', (nx + 0.5) * 100 + '%');
          glare.style.setProperty('--my', (ny + 0.5) * 100 + '%');
        }
        stage.classList.add('is-active');
        kick();
      });
      stage.addEventListener('pointerleave', function () {
        tx = 0;
        ty = 0;
        stage.classList.remove('is-active');
        kick();
      });
    });
  }

  /* Cursor spotlight on cards (one delegated listener per grid; CSS vars only, no layout work). */
  function spotlight() {
    N.$$('[data-spotlight-grid]').forEach(function (grid) {
      grid.addEventListener('pointermove', function (e) {
        var card = e.target.closest('.card');
        if (!card) return;
        var r = card.getBoundingClientRect();
        card.style.setProperty('--spot-x', e.clientX - r.left + 'px');
        card.style.setProperty('--spot-y', e.clientY - r.top + 'px');
      });
    });
  }

  N.ambient = {
    init: function () {
      hiddenTab();
      offscreen();
      if (N.reduceMotion()) return;
      parallax();
      if (N.finePointer()) {
        tilt();
        spotlight();
      }
    }
  };
})();
