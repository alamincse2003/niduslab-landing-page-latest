/* assets/js/theme-init.js
 *
 * ROLE: runs synchronously in <head>, before the page paints, so the chosen colour theme is applied
 * without a flash. It also marks <html> with `js` so reveal animations may hide content first
 * (without JS, everything stays visible). Logos that follow the theme are switched by CSS
 * (components.css .only-erp / .only-lab); only the favicon needs JavaScript.
 *
 * The theme is ONE global setting (owner, 2026-11-19: "I want this to work as a global variable. If you change
 * it on any page, it will be changed on every page"). Every choice is stamped with the time it was made —
 * "lab.<time in base 36>" — and kept in up to three places:
 *   1. local storage ("nidus-brand"): the shared setting wherever the browser shares storage between pages
 *      (Chrome and Edge on file://, every browser on a web server); theme.js also updates open tabs from it;
 *   2. the address (?theme=lab.…): links to other pages carry it, for browsers that give each file:// page its
 *      own storage (Firefox, Safari) or block storage;
 *   3. the tab's window.name: survives page changes in the same tab.
 * The NEWEST choice wins, so an old address (the Back button, a bookmark) never overrides a later change.
 * A visitor who has never chosen gets NidusERP colours and clean addresses.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var N = (window.Nidus = window.Nidus || {});
  root.classList.add('js');

  /* "lab.lq3k2m4" → { brand: 'lab', ts: 1732…, raw: 'lab.lq3k2m4' }; the older plain "lab" counts as time 0. */
  function parseTheme(v) {
    var m = /^(erp|lab)(?:\.([0-9a-z]+))?$/.exec(v || '');
    return m ? { brand: m[1], ts: m[2] ? parseInt(m[2], 36) : 0, raw: v } : null;
  }

  var saved = null;
  try {
    saved = parseTheme(window.localStorage.getItem('nidus-brand'));
  } catch (e) {
    /* storage blocked (private mode, file:// policies): the address and window.name still carry the theme */
  }
  var inUrl = /[?&]theme=([^&#]*)/.exec(window.location.search);
  var fromUrl = inUrl ? parseTheme(decodeURIComponent(inUrl[1])) : null;
  var inName = /^nidus-theme=(.+)$/.exec(window.name || '');
  var fromName = inName ? parseTheme(inName[1]) : null;

  var choice = null; // the newest; on a tie, storage (listed first) wins
  [saved, fromUrl, fromName].forEach(function (c) {
    if (c && (!choice || c.ts > choice.ts)) choice = c;
  });
  /* Landing page integration (owner, 2026-12-01): the ERP/Lab switch is gone from the navbar, so every page uses
     the NidusLab (violet) colours of the landing page; saving this choice also replaces an older stored "erp". */
  var now = Date.now();
  choice = { brand: 'lab', ts: now, raw: 'lab.' + now.toString(36) };
  var brand = 'lab';
  root.setAttribute('data-brand', brand);
  if (choice && choice !== saved) {
    try {
      window.localStorage.setItem('nidus-brand', choice.raw); // let this browser's storage catch up
    } catch (e) {
      /* nothing to remember it in; the links keep carrying it */
    }
  }
  N.parseTheme = parseTheme;
  N.themeChoice = choice;

  /* The favicon follows the theme too: the teal NidusLab logo under NidusERP colours, the violet one under
     NidusLab colours. Each page's <link rel="icon"> (above this script) names both versions; switching it
     here means the browser fetches the right one first. theme.js calls the same function on a toggle. */
  function setBrandIcon(b) {
    var icon = document.querySelector('link[rel="icon"][data-href-' + b + ']');
    if (icon) icon.setAttribute('href', icon.getAttribute('data-href-' + b));
  }
  setBrandIcon(brand);
  N.setBrandIcon = setBrandIcon;
})();
