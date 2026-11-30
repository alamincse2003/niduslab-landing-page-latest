/* assets/js/theme.js
 *
 * ROLE: the colour theme toggle (owner request): ONE button that switches the whole site between the
 * NidusERP colours and the NidusLab colours. It flips <html data-brand> and keeps every toggle on the page
 * (header and drawer) in sync.
 *
 * The theme is one global setting (owner, 2026-11-19: "If you change it on any page, it will be changed on every
 * page"); theme-init.js explains where it is kept and why the newest choice wins. This file:
 *   - stamps each change with the time and saves it to local storage, the tab's window.name and this page's own
 *     address, and makes every link to another page of the site carry it (?theme=…);
 *   - updates the page live when the setting changes in ANOTHER tab (the storage event), and re-checks when a
 *     page comes back from the Back button cache or the tab is shown again.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});
  var KEY = 'nidus-brand';
  var LABELS = {
    erp: 'Colours: NidusERP. Switch to NidusLab colours',
    lab: 'Colours: NidusLab. Switch to NidusERP colours'
  };
  var choice = N.themeChoice || null; // { brand, ts, raw } from theme-init.js; null = never chosen

  function current() {
    return document.documentElement.getAttribute('data-brand') === 'lab' ? 'lab' : 'erp';
  }

  /* Set (or drop, when raw is null) the theme parameter on a URL string, keeping its other parameters and #anchor. */
  function withTheme(url, raw) {
    var hash = '';
    var h = url.indexOf('#');
    if (h !== -1) {
      hash = url.slice(h);
      url = url.slice(0, h);
    }
    var query = '';
    var q = url.indexOf('?');
    if (q !== -1) {
      query = url.slice(q + 1);
      url = url.slice(0, q);
    }
    var parts = query.split('&').filter(function (p) {
      return p && p.indexOf('theme=') !== 0;
    });
    if (raw) parts.push('theme=' + raw);
    return url + (parts.length ? '?' + parts.join('&') : '') + hash;
  }

  /* Is this link another page of this site? (same protocol and origin, and an .html page or a folder) */
  function isSitePage(a) {
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return false;
    if (a.protocol !== window.location.protocol) return false;
    if (a.protocol !== 'file:' && a.host !== window.location.host) return false;
    return /(\.html|\/)$/i.test(a.pathname);
  }

  /* Make one link carry the current setting. */
  function carry(a) {
    if (!isSitePage(a)) return;
    var href = a.getAttribute('href');
    var next = withTheme(href, choice ? choice.raw : null);
    if (next !== href) a.setAttribute('href', next);
  }
  function carryAll() {
    N.$$('a[href]').forEach(carry);
  }

  /* Reflect the theme on every toggle (aria-pressed = "NidusLab colours on"), the browser colour and the favicon. */
  function sync(brand) {
    N.$$('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', brand === 'lab' ? 'true' : 'false');
      btn.setAttribute('aria-label', LABELS[brand]);
      btn.setAttribute('title', LABELS[brand]);
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', brand === 'lab' ? '#5d2ede' : '#187771');
    if (N.setBrandIcon) N.setBrandIcon(brand); /* theme-init.js */
  }

  /* Keep the setting everywhere it can live: storage, the tab's name, this page's own address. */
  function remember() {
    if (!choice) return;
    try {
      if (window.localStorage.getItem(KEY) !== choice.raw) window.localStorage.setItem(KEY, choice.raw);
    } catch (e) {
      /* storage blocked: the address and window.name still carry the theme */
    }
    if (!window.name || /^nidus-theme=/.test(window.name)) window.name = 'nidus-theme=' + choice.raw;
    try {
      var here = window.location.pathname + window.location.search + window.location.hash;
      var next = withTheme(here, choice.raw);
      if (next !== here) window.history.replaceState(window.history.state, '', next);
    } catch (e) {
      /* some file:// setups refuse replaceState; the links still carry the theme */
    }
  }

  /* Show a setting on this page (from a click here, another tab, or a page restored by the Back button). */
  function apply(next) {
    choice = next;
    var changed = current() !== next.brand;
    document.documentElement.setAttribute('data-brand', next.brand);
    remember();
    sync(next.brand);
    carryAll();
    if (changed) document.dispatchEvent(new CustomEvent('nidus:brand', { detail: { brand: next.brand } }));
  }

  /* Adopt the stored setting if it is newer than what this page shows. */
  function recheck() {
    var stored = null;
    try {
      stored = N.parseTheme ? N.parseTheme(window.localStorage.getItem(KEY)) : null;
    } catch (e) {
      return;
    }
    if (stored && (!choice || stored.ts > choice.ts)) apply(stored);
  }

  N.theme = {
    init: function () {
      sync(current());
      remember();
      carryAll();

      document.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-theme-toggle]');
        if (!btn) return;
        var brand = current() === 'lab' ? 'erp' : 'lab';
        var ts = Date.now();
        apply({ brand: brand, ts: ts, raw: brand + '.' + ts.toString(36) });
      });

      /* Another tab changed the setting: follow it at once. */
      window.addEventListener('storage', function (e) {
        if (e.key !== KEY || !N.parseTheme) return;
        var next = N.parseTheme(e.newValue);
        if (next && (!choice || next.ts > choice.ts)) apply(next);
      });
      /* A page shown from the Back/Forward cache, or a tab brought back into view, may be out of date. */
      window.addEventListener('pageshow', recheck);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) recheck();
      });

      /* Links built later (product cards, the map's label panel) are fixed just before they are used — by
         any mouse button, the keyboard (click) or "open in new tab" (contextmenu). */
      ['mousedown', 'click', 'auxclick', 'contextmenu'].forEach(function (type) {
        document.addEventListener(
          type,
          function (e) {
            var a = e.target.closest && e.target.closest('a[href]');
            if (a) carry(a);
          },
          true
        );
      });
    }
  };
})();
