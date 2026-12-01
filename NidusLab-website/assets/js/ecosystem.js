/* assets/js/ecosystem.js
 *
 * ROLE: the family map — the site's one signature element (docs/04-site-plan.md §8). Grown from the
 * NidusERP "ledger core" orbit: the Nidus ecosystem at the hub, products on a ring, lines for what flows between
 * them. MOTION ENCODES STATUS: a working connection carries a moving label of what flows; a planned one
 * is a still, dashed line. Hover, tap or keyboard focus on a node lights its lines and fills the label
 * panel with what it does and what it shares.
 *
 * Markup contract:  <div class="map" data-map="overview|story|full" [data-focus="product-id"]> … </div>
 *   overview — auto-tours the nodes every 2.6s (paused on hover/focus, offscreen, hidden tab)
 *   story    — driven by the home page's steps (<li data-story-step="id" data-edges="a>b …">)
 *   full     — user-driven, with the connections table shown for everyone
 *   data-focus — start on one product (product pages), no auto-tour
 * Static (no loops, no moving labels) below 640px, on low-power devices and under reduced motion.
 * All data comes from window.NIDUS_DATA (site-data.js); text is set with textContent only.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});
  var SVG = 'http://www.w3.org/2000/svg';
  var R = 40; // ring radius in viewBox units (the NidusERP orbit uses 44 on a smaller node count)

  /* ── small DOM helpers ── */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(tag, attrs) {
    var e = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      e.setAttribute(k, attrs[k]);
    });
    return e;
  }

  /* Look up a node (product, hub or the custom-software node) by id. */
  function nodeData(id) {
    var D = window.NIDUS_DATA;
    if (id === 'hub') return D.hub;
    if (id === 'custom') return D.custom;
    for (var i = 0; i < D.products.length; i++) if (D.products[i].id === id) return D.products[i];
    return null;
  }

  /* Build the logo tile for a node: its logo file, or a lettered tile when it has none. */
  function logoTile(d, size) {
    var tile = el('span', 'logo-tile hue-' + (d.hue || 'lab') + (size ? ' logo-tile--' + size : ''));
    if (d.logo) {
      tile.appendChild(N.render.themedImgs(d));
    } else {
      tile.classList.add('logo-tile--letter');
      tile.textContent = d.letter || d.name.charAt(0);
    }
    return tile;
  }

  /* Should the map stay still? For reduced motion, data saver and very weak devices (2 cores or fewer) only.
     Phones move like desktop (owner, 2026-11-20: "The globe don't move automatically in the mobile"; until then a
     screen under 640px counted as low power, as brief §7 asked). Every loop still pauses offscreen and in a hidden tab. */
  function lowPower() {
    var c = navigator.connection;
    return (
      N.reduceMotion() ||
      (c && c.saveData) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
    );
  }

  /* ── one map instance ── */
  function MapView(root) {
    var D = window.NIDUS_DATA;
    var self = this;
    this.root = root;
    this.mode = root.getAttribute('data-map') || 'overview';
    this.static = lowPower();
    this.ids = D.ring.slice();
    this.pos = {};
    this.edges = [];
    this.packets = [];
    this.current = null;
    this.paused = false;

    if (this.static) root.classList.add('is-static');

    /* Node positions on the ring (percent of the square stage). */
    this.ids.forEach(function (id, i) {
      var a = (-90 + (i * 360) / self.ids.length) * (Math.PI / 180);
      self.pos[id] = { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) };
    });
    this.pos.hub = { x: 50, y: 50 };

    this.build();
    this.bind();
    /* focus mode (product pages): start on that product; story mode starts on the first step. */
    var start = root.getAttribute('data-focus') || (this.mode === 'story' ? 'nidusjob' : 'hub');
    this.touring = this.mode === 'overview' && !this.static;
    this.select(start, { quiet: true, auto: this.touring });
    if (this.touring) this.startTour();
  }

  MapView.prototype.build = function () {
    var D = window.NIDUS_DATA;
    var self = this;
    var stage = el('div', 'map__stage');
    stage.setAttribute('data-ambient', '');
    this.stage = stage;

    /* Decorative layer: rotating dashed ring, orbiting particle (aria-hidden). */
    var deco = svg('svg', { class: 'map__deco', viewBox: '0 0 100 100', 'aria-hidden': 'true', focusable: 'false' });
    var ringG = svg('g', { class: 'map__ring spin-slow' });
    ringG.appendChild(svg('circle', { cx: 50, cy: 50, r: R, class: 'map__ring-line' }));
    deco.appendChild(ringG);
    var partG = svg('g', { class: 'map__particle spin-particle' });
    partG.appendChild(svg('circle', { cx: 50, cy: 50 - R, r: 0.9, class: 'map__particle-dot' }));
    deco.appendChild(partG);
    stage.appendChild(deco);

    /* Lines layer: spokes (hub → node) + connections (curved toward the hub). */
    var lines = svg('svg', { class: 'map__lines', viewBox: '0 0 100 100', 'aria-hidden': 'true', focusable: 'false' });
    this.ids.forEach(function (id) {
      var p = self.pos[id];
      var spoke = svg('line', { x1: 50, y1: 50, x2: p.x, y2: p.y, class: 'map__spoke', 'data-node': id });
      lines.appendChild(spoke);
    });
    D.connections.forEach(function (c) {
      var a = self.pos[c.from];
      var b = self.pos[c.to];
      if (!a || !b) return;
      var d;
      if (c.to === 'hub' || c.from === 'hub') {
        d = 'M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y;
      } else {
        var mx = (a.x + b.x) / 2;
        var my = (a.y + b.y) / 2;
        var cx = mx + (50 - mx) * 0.55;
        var cy = my + (50 - my) * 0.55;
        d = 'M' + a.x.toFixed(2) + ' ' + a.y.toFixed(2) + ' Q' + cx.toFixed(2) + ' ' + cy.toFixed(2) + ' ' + b.x.toFixed(2) + ' ' + b.y.toFixed(2);
      }
      var key = c.from + '>' + c.to;
      var base = svg('path', { d: d, class: 'map__edge map__edge--' + c.status, 'data-key': key });
      var glow = svg('path', { d: d, class: 'map__edge-active', pathLength: 1, 'data-key': key });
      var comet = svg('path', { d: d, class: 'map__comet', pathLength: 1, 'data-key': key });
      lines.appendChild(base);
      lines.appendChild(glow);
      if (c.status === 'live') lines.appendChild(comet);
      self.edges.push({ data: c, key: key, base: base, glow: glow, comet: c.status === 'live' ? comet : null });
    });
    stage.appendChild(lines);
    this.lines = lines;

    /* Moving labels ("packets") live in their own HTML layer above the lines. */
    this.packetLayer = el('div', 'map__packets');
    this.packetLayer.setAttribute('aria-hidden', 'true');
    stage.appendChild(this.packetLayer);

    /* Hub: the NidusLab emblem, "one team". */
    var hub = el('button', 'map__hub hue-eco');
    hub.type = 'button';
    hub.setAttribute('data-node', 'hub');
    hub.setAttribute('aria-label', 'Nidus Ecosystem: every NidusLab product, built and supported by one team');
    var ping = el('span', 'map__hub-ping');
    ping.setAttribute('aria-hidden', 'true');
    hub.appendChild(ping);
    hub.appendChild(N.render.themedImgs(D.hub, { cls: 'map__hub-logo', size: 40 }));
    /* A stacked lockup: "NIDUS" small over "Ecosystem" in the logo's colours (map.css .map__hub-name). */
    var hubName = el('span', 'map__hub-name');
    hubName.appendChild(el('span', 'map__hub-kicker', D.hub.parts[0].trim()));
    hubName.appendChild(el('span', 'map__hub-word', D.hub.parts[1]));
    hub.appendChild(hubName);
    stage.appendChild(hub);
    this.hubPing = ping;

    /* Nodes: real buttons in a flat layer (never inside a tilting element — click reliability). */
    var group = el('div', 'map__nodes');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Products in the NidusLab family. Use the arrow keys to move between them.');
    this.nodeEls = {};
    this.ids.forEach(function (id) {
      var d = nodeData(id);
      var p = self.pos[id];
      var b = el('button', 'map__node hue-' + (d.hue || 'lab') + (d.status === 'soon' ? ' is-soon' : ''));
      b.type = 'button';
      b.setAttribute('data-node', id);
      b.setAttribute('tabindex', '-1');
      b.style.left = p.x + '%';
      b.style.top = p.y + '%';
      var statusWord = id === 'custom' ? 'built for you' : d.status === 'live' ? 'live' : 'coming soon';
      b.setAttribute('aria-label', d.name + ', ' + statusWord);
      var tile = logoTile(d);
      var dot = el('span', 'map__dot map__dot--' + (id === 'custom' ? 'custom' : d.status));
      dot.setAttribute('aria-hidden', 'true');
      tile.appendChild(dot);
      b.appendChild(tile);
      var name = el('span', 'map__name');
      name.appendChild(document.createTextNode(d.parts[0]));
      name.appendChild(el('span', 'name-accent', d.parts[1]));
      b.appendChild(name);
      group.appendChild(b);
      self.nodeEls[id] = b;
    });
    this.nodeEls.hub = hub;
    stage.appendChild(group);
    this.group = group;

    /* Label panel — announced politely when a visitor picks a node, silent during the auto-tour (select below). Its
       height follows the selected node, except while the tour runs (fixPanelHeight). */
    var panel = el('div', 'map__panel');
    panel.setAttribute('aria-live', 'polite');
    this.panel = panel;

    var wrap = el('div', 'map__wrap');
    wrap.appendChild(stage);
    this.root.appendChild(wrap);
    this.root.appendChild(panel);

    /* Legend (text, so colour and motion are never the only signal). */
    var legend = el('div', 'map__legend');
    var l1 = el('span', 'map__key map__key--live', 'Moving line: works today');
    var l2 = el('span', 'map__key map__key--planned', 'Dashed line: planned');
    var l3 = el('span', 'status status--soon', 'Coming soon');
    legend.appendChild(l1);
    legend.appendChild(l2);
    legend.appendChild(l3);
    this.root.appendChild(legend);

    /* Full mode (ecosystem page): the connections as cards for everyone (owner, 2026-12-01: the plain table was
       "very simple"). Other modes keep the table below, for screen readers only. */
    if (this.mode === 'full') {
      this.root.appendChild(this.buildFlows());
      return;
    }

    /* The same information as a table, for screen readers. */
    /* Wrapped: a <table> ignores the 1px sr-only width and would widen the page on phones. */
    var tableWrap = el('div', 'sr-only');
    var table = el('table', 'map__table');
    tableWrap.appendChild(table);
    table.appendChild(el('caption', null, 'How the products in the Nidus ecosystem connect'));
    var thead = el('thead');
    var hr = el('tr');
    ['From', 'To', 'What moves', 'Status'].forEach(function (h) {
      var th = el('th', null, h);
      th.scope = 'col';
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tb = el('tbody');
    D.connections.forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('td', null, nodeData(c.from).name));
      tr.appendChild(el('td', null, c.to === 'hub' ? 'Nidus ecosystem' : nodeData(c.to).name));
      tr.appendChild(el('td', null, c.label));
      tr.appendChild(el('td', null, c.status === 'live' ? 'Works today' : 'Planned'));
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    this.root.appendChild(tableWrap);
  };

  /* The connections as cards: from-logo, a line carrying what moves, to-logo; the sentence; the status.
     Working links first, then planned ones, then "Your software" as a wide card. Chips filter by status.
     A card is a list item with real text ("From NidusJob to NidusTime"), so no separate table is needed. */
  MapView.prototype.buildFlows = function () {
    var D = window.NIDUS_DATA;
    var arrow = 'M5 12h14 M13 6l6 6-6 6';
    var wrap = el('div', 'flows');

    var head = el('div', 'flows__head');
    var titles = el('div');
    titles.appendChild(el('p', 'flows__eyebrow', 'Connections'));
    titles.appendChild(el('h3', 'flows__title', 'How the products connect'));
    titles.appendChild(el('p', 'flows__lede', 'What moves from one product to the next, so nobody types it twice.'));
    head.appendChild(titles);

    var conns = D.connections.slice().sort(function (a, b) {
      var rank = function (c) {
        return c.to === 'hub' ? 2 : c.status === 'live' ? 0 : 1;
      };
      return rank(a) - rank(b);
    });
    var count = function (s) {
      return conns.filter(function (c) {
        return !s || c.status === s;
      }).length;
    };
    var filter = el('div', 'flows__filter');
    filter.setAttribute('role', 'group');
    filter.setAttribute('aria-label', 'Show connections');
    [
      ['', 'All'],
      ['live', 'Works today'],
      ['planned', 'Planned']
    ].forEach(function (f, i) {
      var b = el('button', 'flows__chip' + (f[0] ? ' flows__chip--' + f[0] : ''));
      b.type = 'button';
      b.setAttribute('data-filter', f[0]);
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.appendChild(document.createTextNode(f[1] + ' '));
      b.appendChild(el('span', 'flows__count', String(count(f[0]))));
      filter.appendChild(b);
    });
    head.appendChild(filter);
    wrap.appendChild(head);

    var list = el('ul', 'flows__grid');
    conns.forEach(function (c) {
      var from = nodeData(c.from);
      var to = c.to === 'hub' ? D.hub : nodeData(c.to);
      var toName = c.to === 'hub' ? 'Nidus ecosystem' : to.name;
      var live = c.status === 'live';
      var li = el('li', 'flow-card hue-' + (from.hue || 'lab') + (live ? ' is-live' : ' is-planned') + (c.to === 'hub' ? ' flow-card--wide' : ''));
      li.setAttribute('data-status', c.status);

      var route = el('div', 'flow-card__route');
      route.setAttribute('aria-hidden', 'true');
      route.appendChild(logoTile(from, 'sm'));
      var line = el('span', 'flow-card__line');
      line.appendChild(el('span', 'flow-card__pulse'));
      line.appendChild(el('span', 'flow-card__what', c.flow));
      var tip = svg('svg', { class: 'flow-card__head', viewBox: '0 0 24 24', focusable: 'false' });
      tip.appendChild(svg('path', { d: arrow }));
      line.appendChild(tip);
      route.appendChild(line);
      var toTile = logoTile(to, 'sm');
      toTile.classList.add('hue-' + (to.hue || 'lab'));
      route.appendChild(toTile);
      li.appendChild(route);

      var names = el('p', 'flow-card__names');
      names.appendChild(el('span', 'sr-only', 'From '));
      names.appendChild(el('span', null, from.name));
      var sep = el('span', 'flow-card__sep', '→');
      sep.setAttribute('aria-hidden', 'true');
      names.appendChild(sep);
      names.appendChild(el('span', 'sr-only', ' to '));
      names.appendChild(el('span', null, toName));
      li.appendChild(names);
      li.appendChild(el('p', 'flow-card__text', c.label));
      li.appendChild(el('span', 'flow-card__status', live ? 'Works today' : 'Planned'));
      list.appendChild(li);
    });
    wrap.appendChild(list);

    filter.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (!b) return;
      var f = b.getAttribute('data-filter');
      N.$$('button', filter).forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      N.$$('.flow-card', list).forEach(function (card) {
        card.hidden = !!f && card.getAttribute('data-status') !== f;
      });
    });
    return wrap;
  };

  /* Interaction: hover/tap/focus selects; arrow keys rove; Esc returns to the hub. */
  MapView.prototype.bind = function () {
    var self = this;
    var order = ['hub'].concat(this.ids);

    this.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-node]');
      if (!b || !self.root.contains(b)) return;
      self.stopTour();
      self.select(b.getAttribute('data-node'));
    });
    if (N.finePointer()) {
      this.root.addEventListener('pointerover', function (e) {
        var b = e.target.closest('button[data-node]');
        if (b && self.mode !== 'story') self.select(b.getAttribute('data-node'));
      });
    }
    this.root.addEventListener('focusin', function (e) {
      var b = e.target.closest('button[data-node]');
      self.pauseTour(true);
      if (b) self.select(b.getAttribute('data-node'));
    });
    this.root.addEventListener('focusout', function () {
      self.pauseTour(false);
    });
    this.root.addEventListener('pointerenter', function () {
      self.pauseTour(true);
    });
    this.root.addEventListener('pointerleave', function () {
      self.pauseTour(false);
    });
    this.root.addEventListener('keydown', function (e) {
      var b = e.target.closest('button[data-node]');
      if (!b) return;
      var i = order.indexOf(b.getAttribute('data-node'));
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = order[(i + 1) % order.length];
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = order[(i - 1 + order.length) % order.length];
      if (e.key === 'Home') next = order[0];
      if (e.key === 'End') next = order[order.length - 1];
      if (e.key === 'Escape') next = 'hub';
      if (!next) return;
      e.preventDefault();
      self.stopTour();
      self.select(next);
      self.nodeEls[next].focus();
    });

    /* Pause loops and packets when offscreen or when the tab is hidden. */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        self.visible = es[0].isIntersecting;
        self.root.classList.toggle('is-paused', !self.visible);
      }).observe(this.root);
    }
    document.addEventListener('visibilitychange', function () {
      self.root.classList.toggle('is-paused', document.hidden);
    });
  };

  /* Select a node (or highlight specific edges) and update lines, packets and the label panel. */
  MapView.prototype.select = function (id, opts) {
    opts = opts || {};
    var self = this;
    if (!this.nodeEls[id]) return;
    var keys = opts.edges || this.keysFor(id);
    this.current = id;
    /* The tour's automatic changes are not read out every 2.6s; a visitor's own choice is. */
    this.panel.setAttribute('aria-live', opts.auto ? 'off' : 'polite');

    /* Roving tabindex: the selected node is the group's one tab stop. */
    Object.keys(this.nodeEls).forEach(function (k) {
      var b = self.nodeEls[k];
      var on = k === id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    var related = {};
    related[id] = true;
    this.edges.forEach(function (e) {
      var on = keys.indexOf(e.key) !== -1;
      e.glow.classList.toggle('is-on', on);
      e.base.classList.toggle('is-dim', !on && keys.length > 0);
      if (e.comet) e.comet.classList.toggle('is-on', on);
      var hue = nodeData(e.data.from === 'hub' ? e.data.to : e.data.from);
      e.glow.setAttribute('data-hue', hue ? hue.hue || 'lab' : 'lab');
      if (on) {
        related[e.data.from] = true;
        related[e.data.to] = true;
      }
    });
    N.$$('.map__spoke', this.lines).forEach(function (s) {
      s.classList.toggle('is-on', id === 'hub' || s.getAttribute('data-node') === id);
    });
    Object.keys(this.nodeEls).forEach(function (k) {
      self.nodeEls[k].classList.toggle('is-related', !!related[k] && k !== id);
      self.nodeEls[k].classList.toggle('is-faded', !related[k] && id !== 'hub');
    });

    /* One heartbeat on the hub per selection (a one-shot ping, like the NidusERP core). */
    if (!this.static && !opts.quiet) {
      this.hubPing.classList.remove('is-beat');
      void this.hubPing.offsetWidth;
      this.hubPing.classList.add('is-beat');
    }
    this.renderPanel(id, keys, opts.auto && this.isBrief());
    this.runPackets(keys);
  };

  /* The lines that belong to a node (all of a product's links; for the hub, the lines into it). */
  MapView.prototype.keysFor = function (id) {
    return this.edges
      .filter(function (e) {
        return e.data.from === id || e.data.to === id || (id === 'hub' && e.data.to === 'hub');
      })
      .map(function (e) {
        return e.key;
      });
  };

  /* Phones, while the tour runs: the panel shows a brief caption (logo, name, category, what it shares, a "tap" hint)
     instead of the full list of links. The full panels run from ~265 to ~720px tall at 375px, so following them made
     the page below jump every 2.6s, and holding the tallest left a mostly empty box. The caption keeps one height:
     the tallest caption, measured in a hidden copy (hidden from screen readers), again when the width changes and once
     the fonts have loaded. A tap stops the tour and opens the full panel. Desktop shows full panels throughout, as before. */
  MapView.prototype.isBrief = function () {
    return !!this.touring && window.matchMedia('(max-width: 639px)').matches;
  };
  MapView.prototype.fixPanelHeight = function () {
    var self = this;
    var real = this.panel;
    if (!this.isBrief()) {
      real.style.minHeight = '';
      return;
    }
    var probe = el('div', 'map__panel');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:0;right:0;top:0;visibility:hidden;pointer-events:none;';
    this.root.appendChild(probe);
    this.panel = probe;
    var max = 0;
    ['hub'].concat(this.ids).forEach(function (id) {
      if (!self.nodeEls[id]) return;
      self.renderPanel(id, self.keysFor(id), true);
      max = Math.max(max, probe.offsetHeight);
    });
    this.panel = real;
    probe.parentNode.removeChild(probe);
    real.style.minHeight = Math.ceil(max) + 'px';
  };

  /* The label panel: name, status, category, what it shares, its connections, a link onward. */
  MapView.prototype.renderPanel = function (id, keys, brief) {
    var d = nodeData(id);
    var p = this.panel;
    p.textContent = '';
    p.className = 'map__panel hue-' + (d.hue || 'lab');
    var head = el('div', 'map__panel-head');
    head.appendChild(logoTile(d, 'sm'));
    var t = el('div');
    var name = el('p', 'map__panel-name');
    name.appendChild(document.createTextNode(d.parts[0]));
    name.appendChild(el('span', 'name-accent', d.parts[1]));
    t.appendChild(name);
    var sub = id === 'hub' ? 'Every NidusLab product, one team' : d.category;
    t.appendChild(el('p', 'map__panel-cat', sub));
    head.appendChild(t);
    if (id !== 'hub' && id !== 'custom') {
      head.appendChild(el('span', 'status status--' + d.status, d.status === 'live' ? 'Live' : 'Coming soon'));
    }
    p.appendChild(head);
    p.appendChild(el('p', 'map__panel-text', d.shares));
    if (brief) {
      p.classList.add('is-brief');
      p.appendChild(el('p', 'map__panel-hint', 'Tap any product to see what it shares.'));
      return;
    }

    var list = el('ul', 'map__panel-list');
    this.edges.forEach(function (e) {
      if (keys.indexOf(e.key) === -1) return;
      var li = el('li', 'map__panel-item' + (e.data.status === 'planned' ? ' is-planned' : ''));
      var other = e.data.from === id ? e.data.to : e.data.from;
      var otherName = other === 'hub' ? 'Nidus ecosystem' : nodeData(other).name;
      /* Arrow, name, then description and status, each in a column the whole list shares (map.css), so every
         description and "Works today" starts at the same place (owner, 2026-11-20). Screen readers hear
         "To NidusTime" / "From NidusAgent" instead of the arrow. */
      var out = e.data.from === id;
      var dir = el('span', 'map__flow-dir', out ? '→' : '←');
      dir.setAttribute('aria-hidden', 'true');
      li.appendChild(dir);
      var name = el('span', 'map__flow');
      name.appendChild(el('span', 'sr-only', out ? 'To ' : 'From '));
      name.appendChild(document.createTextNode(otherName));
      li.appendChild(name);
      li.appendChild(el('span', 'map__flow-text', e.data.label));
      li.appendChild(el('span', 'map__flow-status', e.data.status === 'live' ? 'Works today' : 'Planned'));
      list.appendChild(li);
    });
    if (list.childNodes.length) p.appendChild(list);

    /* The ecosystem's own panel links to the Products page — or, when already there, to About NidusLab. */
    var onProducts = /ecosystem\.html$/.test(window.location.pathname);
    var hubHref = onProducts ? 'about.html' : 'ecosystem.html';
    var href = d.page || (id === 'custom' ? 'custom-software.html' : id === 'hub' ? hubHref : null);
    if (!href && d.status === 'soon') href = 'contact.html?intent=demo&product=' + id;
    if (!href) href = 'contact.html?intent=demo&product=' + id;
    var a = el('a', 'arrow-link map__panel-link', id === 'hub' ? (onProducts ? 'About NidusLab' : 'Explore the Nidus ecosystem') : d.page ? 'Explore ' + d.name : id === 'custom' ? 'See custom software' : 'Ask about ' + d.name);
    a.href = N.render.page(href);
    a.appendChild(N.render.icon('arrow-right'));
    p.appendChild(a);
  };

  /* Moving labels along the highlighted working lines (paused offscreen; off in static mode). */
  MapView.prototype.runPackets = function (keys) {
    var self = this;
    this.packetLayer.textContent = '';
    this.packets = [];
    if (this.static) return;
    this.edges.forEach(function (e) {
      if (keys.indexOf(e.key) === -1 || e.data.status !== 'live') return;
      var chip = el('span', 'map__packet hue-' + (nodeData(e.data.from).hue || 'lab'), e.data.flow);
      self.packetLayer.appendChild(chip);
      self.packets.push({ chip: chip, path: e.base, len: e.base.getTotalLength(), t: Math.random() * 0.3, toHub: e.data.to === 'hub' });
    });
    if (!this.packets.length) return;
    var last = performance.now();
    var token = (this.packetToken = {});
    function frame(now) {
      if (self.packetToken !== token) return;
      var dt = (now - last) / 1000;
      last = now;
      var running = self.visible !== false && !document.hidden;
      self.packets.forEach(function (pk) {
        if (running) pk.t = (pk.t + dt / 2.6) % 1;
        /* Ride only the middle of the line (22%–78%) so a label never sits on a node's name. */
        var along = pk.toHub ? 0.12 + pk.t * 0.45 : 0.22 + pk.t * 0.56; // lines into the hub end under it
        var pt = pk.path.getPointAtLength(along * pk.len);
        pk.chip.style.left = pt.x + '%';
        pk.chip.style.top = pt.y + '%';
        pk.chip.style.opacity = Math.min(1, Math.sin(pk.t * Math.PI) * 2.5).toFixed(2);
      });
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  };

  /* Overview mode: tour the ring like the NidusERP orbit (one selection every 2.6s). */
  MapView.prototype.startTour = function () {
    var self = this;
    this.fixPanelHeight();
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return; // a phone's address bar showing or hiding changes only the height
      lastW = window.innerWidth;
      window.clearTimeout(self.resizeT);
      self.resizeT = window.setTimeout(function () {
        self.fixPanelHeight();
        if (self.touring) self.renderPanel(self.current, self.keysFor(self.current), self.isBrief());
      }, 150);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        self.fixPanelHeight();
      });
    }
    var order = ['nidusjob', 'nidustime', 'nidus-erp', 'niduscampus', 'career-college', 'azkinc', 'nidusagent', 'custom', 'niduscart'];
    var i = 0;
    this.tour = window.setInterval(function () {
      if (self.paused || self.visible === false || document.hidden) return;
      self.select(order[i % order.length], { auto: true });
      i++;
    }, 2600);
  };
  MapView.prototype.stopTour = function () {
    if (this.tour) window.clearInterval(this.tour);
    this.tour = null;
    this.touring = false;
    if (this.panel) this.panel.style.minHeight = '';
  };
  MapView.prototype.pauseTour = function (on) {
    this.paused = on;
  };

  N.ecosystem = {
    instances: [],
    init: function () {
      if (!window.NIDUS_DATA) return;
      N.$$('[data-map]').forEach(function (root) {
        N.ecosystem.instances.push(new MapView(root));
      });
      N.ecosystem.bindStory();
    },
    /* Story mode: as each step crosses the viewport centre band, the map highlights its focus. */
    bindStory: function () {
      var steps = N.$$('[data-story-step]');
      var map = N.ecosystem.instances.filter(function (m) {
        return m.mode === 'story';
      })[0];
      if (!steps.length || !map || !('IntersectionObserver' in window)) return;
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            var s = en.target;
            steps.forEach(function (o) {
              o.classList.toggle('is-active', o === s);
            });
            var edges = (s.getAttribute('data-edges') || '').split(' ').filter(Boolean);
            map.select(s.getAttribute('data-story-step'), edges.length ? { edges: edges } : {});
          });
        },
        { rootMargin: '-45% 0px -50% 0px' }
      );
      steps.forEach(function (s) {
        io.observe(s);
      });
    }
  };
})();
