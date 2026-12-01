/* assets/js/main.js
 *
 * ROLE: the single entry point. Every feature file registers an init function on window.Nidus;
 * this file runs them once the DOM is ready, each in its own try/catch so one failing feature can
 * never stop the others (and never leaves an uncaught error in the console).
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});

  /* Shared helpers used by several feature files. */
  N.reduceMotion = function () {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  N.finePointer = function () {
    return window.matchMedia('(pointer: fine)').matches;
  };
  N.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  N.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /* Order matters a little: data-driven renderers first, then behaviours that attach to their output. */
  var ORDER = ['render', 'theme', 'nav', 'smooth', 'reveal', 'ambient', 'tabs', 'accordion', 'ecosystem', 'forms', 'select', 'clock', 'rail'];

  function boot() {
    ORDER.forEach(function (name) {
      var mod = N[name];
      if (mod && typeof mod.init === 'function') {
        try {
          mod.init();
        } catch (err) {
          /* A broken feature degrades to static content; keep the page working. */
          if (window.console && console.warn) console.warn('[nidus] ' + name + ' did not start', err);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
