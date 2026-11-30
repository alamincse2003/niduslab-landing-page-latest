/* assets/js/render.js
 *
 * ROLE: renders lists from site-data.js (product cards, the products marquee, computed counts) and owns
 * the shared inline icon set. Everything is created with DOM methods
 * and textContent — never innerHTML with data (brief §8). Every logo is an image file in assets/img/logos/.
 *
 * Containers:
 *   <div data-render="products" data-status="live|soon|all" data-exclude="id,id"></div>
 *   <div data-render="marquee"></div>
 *   <span data-live-count></span>   → number of live products (no count is ever typed in copy)
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});
  var SVG = 'http://www.w3.org/2000/svg';

  /* Lucide icon paths (ISC licence), inlined so they work on file:// (no external sprite). */
  var ICONS = {
    'arrow-right': ['M5 12h14', 'm12 5 7 7-7 7'],
    'arrow-up-right': ['M7 7h10v10', 'M7 17 17 7'],
    check: ['M20 6 9 17l-5-5'],
    bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    wrench: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z']
  };
  var uid = 0;

  /* Resolve root-relative paths and page links through site-data.js (pages may sit in pages/). */
  function A(path) {
    var D = window.NIDUS_DATA;
    return D && D.asset ? D.asset(path) : path;
  }
  function P(file) {
    var D = window.NIDUS_DATA;
    return D && D.page ? D.page(file) : file;
  }

  /* Build one inline icon (decorative: aria-hidden). */
  function icon(name) {
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    (ICONS[name] || []).forEach(function (d) {
      var p = document.createElementNS(SVG, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }


  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* The <img> for a logo. A logo with a NidusERP-theme version (logoErp) gets BOTH images, and CSS shows
     the one for the current theme (components.css .only-erp / .only-lab): no flash, no swap in JS. */
  function themedImgs(d, opts) {
    opts = opts || {};
    var f = document.createDocumentFragment();
    var list = d.logoErp ? [[d.logoErp, 'only-erp'], [d.logo, 'only-lab']] : [[d.logo, '']];
    list.forEach(function (item) {
      var img = el('img', [opts.cls, item[1]].filter(Boolean).join(' ') || null);
      img.src = A(item[0]);
      img.alt = opts.alt || '';
      img.width = opts.size || 48;
      img.height = opts.size || 48;
      if (opts.lazy) img.loading = 'lazy';
      img.decoding = 'async';
      f.appendChild(img);
    });
    return f;
  }

  /* Logo tile for a product: its logo file on a white tile, or a lettered tile when it has none. */
  function logo(p, size) {
    var t = el('span', 'logo-tile' + (size ? ' logo-tile--' + size : ''));
    if (p.logo) {
      t.appendChild(themedImgs(p, { alt: p.name + ' logo', lazy: true }));
    } else {
      t.classList.add('logo-tile--letter');
      t.textContent = p.letter || p.name.charAt(0);
      t.setAttribute('aria-hidden', 'true');
    }
    return t;
  }

  /* Two-tone product name (plain part + accent suffix), the house naming device. */
  function twoTone(p) {
    var f = document.createDocumentFragment();
    f.appendChild(document.createTextNode(p.parts[0]));
    f.appendChild(el('span', 'name-accent', p.parts[1]));
    return f;
  }

  /* One product card, NidusERP #products anatomy, with honest status and real destinations. */
  function card(p) {
    var art = el('article', 'product-card hue-' + p.hue + (p.status === 'soon' ? ' product-card--soon' : '') + (p.wide ? ' product-card--wide' : '') + ' reveal reveal--blur');
    art.id = p.id;
    var head = el('div', 'product-card__head');
    head.appendChild(logo(p));
    var titleBox = el('div');
    var h = el('h3', 'product-card__name');
    if (p.page) {
      var a = el('a', 'card-link');
      a.href = P(p.page);
      a.appendChild(twoTone(p));
      h.appendChild(a);
    } else {
      var nm = el('span');
      nm.appendChild(twoTone(p));
      h.appendChild(nm);
    }
    titleBox.appendChild(h);
    titleBox.appendChild(el('p', 'product-card__cat', p.category));
    head.appendChild(titleBox);
    art.appendChild(head);

    var st = el('p', 'product-card__status');
    st.appendChild(el('span', 'status status--' + p.status, p.status === 'live' ? 'Live' : 'Coming soon'));
    art.appendChild(st);

    var ul = el('ul', 'dots');
    p.bullets.forEach(function (b) {
      ul.appendChild(el('li', null, b));
    });
    art.appendChild(ul);

    var foot = el('div', 'product-card__foot');
    if (p.status === 'soon') {
      var n = el('a', 'pill pill--ghost', 'Get notified');
      n.href = P('contact.html?intent=demo&product=' + p.id + '&notify=1');
      n.insertBefore(icon('bell'), n.firstChild);
      var b = el('a', 'arrow-link', 'Need it now? We build it');
      b.href = P('contact.html?intent=quote&product=' + p.id);
      b.appendChild(icon('arrow-right'));
      foot.appendChild(n);
      foot.appendChild(b);
    } else {
      if (p.url) {
        var v = el('a', 'pill', 'Visit ' + p.name);
        v.href = p.url;
        v.target = '_blank';
        v.rel = 'noopener noreferrer';
        v.setAttribute('aria-label', 'Visit ' + p.name + ' (opens in a new tab)');
        v.appendChild(icon('arrow-up-right'));
        foot.appendChild(v);
      }
      if (p.page) {
        var m = el('a', 'arrow-link', 'Learn more');
        m.href = P(p.page);
        m.setAttribute('aria-label', 'Learn more about ' + p.name);
        m.appendChild(icon('arrow-right'));
        foot.appendChild(m);
      }
      if (!p.url && !p.page) {
        var k = el('a', 'arrow-link', 'Ask about ' + p.name);
        k.href = P('contact.html?intent=demo&product=' + p.id);
        k.appendChild(icon('arrow-right'));
        foot.appendChild(k);
      }
    }
    art.appendChild(foot);
    return art;
  }

  N.render = {
    asset: A,
    page: P,
    icon: icon,
    logo: logo,
    themedImgs: themedImgs,
    init: function () {
      var D = window.NIDUS_DATA;
      if (!D) return;

      /* Product grids. */
      N.$$('[data-render="products"]').forEach(function (box) {
        var want = box.getAttribute('data-status') || 'all';
        var exclude = (box.getAttribute('data-exclude') || '').split(',');
        D.products
          .filter(function (p) {
            return (want === 'all' || p.status === want) && exclude.indexOf(p.id) === -1;
          })
          .forEach(function (p) {
            box.appendChild(card(p));
          });
      });

      /* Logo marquee (content duplicated for a seamless loop; hidden from assistive tech). */
      N.$$('[data-render="marquee"]').forEach(function (box) {
        var track = el('div', 'marquee__track');
        for (var copy = 0; copy < 2; copy++) {
          var g = el('div', 'marquee__group');
          D.products.forEach(function (p) {
            var item = el('span', 'marquee__item hue-' + p.hue);
            item.appendChild(logo(p, 'sm'));
            var nm = el('span');
            nm.appendChild(twoTone(p));
            item.appendChild(nm);
            g.appendChild(item);
          });
          track.appendChild(g);
        }
        box.appendChild(track);
      });

      /* Computed counts. */
      var live = D.products.filter(function (p) {
        return p.status === 'live';
      }).length;
      N.$$('[data-live-count]').forEach(function (s) {
        s.textContent = String(live);
      });
    }
  };
})();
