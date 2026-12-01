/* assets/js/select.js
 *
 * ROLE: styled dropdowns for the contact form (owner, 2026-12-01: "dropdown modify … user friendly and attractive").
 * Each <select class="select" data-cselect> gets a button and a list drawn in the site's style; the real <select>
 * stays in the form (hidden, synced), so validation, the payload and URL pre-filling in forms.js are unchanged.
 *
 *   - Button: aria-haspopup="listbox", opens with click, Enter, Space, Arrow Up/Down.
 *   - List: role="listbox" with aria-activedescendant; Arrow keys, Home/End, type-ahead, Enter/Space picks,
 *     Esc or Tab closes; a click outside closes.
 *   - data-cselect="product": options for products show the product's logo and category (from site-data.js),
 *     and "(coming soon)" becomes a badge.
 *   - Focusing the hidden <select> (a label click, or forms.js focusing the first invalid field) moves focus to the button.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});
  var uid = 0;
  var open = null; // the instance whose list is open

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';
  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';

  function product(id) {
    var D = window.NIDUS_DATA;
    if (!D || !D.products) return null;
    for (var i = 0; i < D.products.length; i++) if (D.products[i].id === id) return D.products[i];
    return null;
  }

  /* The visible content of one option (also used for the button's current value). */
  function optionContent(o, rich) {
    var frag = document.createDocumentFragment();
    var soon = /\s*\(coming soon\)\s*$/i;
    var text = o.textContent.replace(soon, '');
    var p = rich && o.value ? product(o.value) : null;
    if (p) {
      var tile = el('span', 'cselect__logo hue-' + (p.hue || 'lab'));
      if (p.logo && N.render && N.render.themedImgs) {
        tile.appendChild(N.render.themedImgs(p));
      } else {
        tile.classList.add('cselect__logo--letter');
        tile.textContent = p.letter || p.name.charAt(0);
      }
      frag.appendChild(tile);
    }
    var t = el('span', 'cselect__text');
    t.appendChild(el('span', 'cselect__name', text));
    if (p && p.category) t.appendChild(el('span', 'cselect__desc', p.category));
    frag.appendChild(t);
    if (soon.test(o.textContent)) frag.appendChild(el('span', 'cselect__badge', 'Coming soon'));
    return frag;
  }

  function CSelect(sel) {
    var self = this;
    this.sel = sel;
    this.rich = sel.getAttribute('data-cselect') === 'product';
    this.id = 'cs' + ++uid;

    var wrap = el('div', 'cselect' + (this.rich ? ' cselect--rich' : ''));
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('cselect__native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');

    var btn = el('button', 'cselect__btn');
    btn.type = 'button';
    btn.id = this.id + '-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    var label = document.querySelector('label[for="' + sel.id + '"]');
    if (label) {
      if (!label.id) label.id = this.id + '-label';
      btn.setAttribute('aria-labelledby', label.id + ' ' + btn.id);
      label.setAttribute('for', btn.id);
    }
    var described = sel.getAttribute('aria-describedby');
    if (described) btn.setAttribute('aria-describedby', described);
    var val = el('span', 'cselect__value');
    btn.appendChild(val);
    var chev = el('span', 'cselect__chev');
    chev.innerHTML = CHEVRON;
    btn.appendChild(chev);
    wrap.appendChild(btn);

    /* The popup: an optional search box (data-cselect-search="Search countries") over the scrolling list. */
    var pop = el('div', 'cselect__pop');
    pop.hidden = true;
    /* The page's smooth scrolling (Lenis, smooth.js) takes the mouse wheel; this lets the list scroll itself. */
    pop.setAttribute('data-lenis-prevent', '');
    var list = el('ul', 'cselect__list');
    list.id = this.id + '-list';
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;
    if (label) list.setAttribute('aria-labelledby', label.id);
    btn.setAttribute('aria-controls', list.id);

    var searchText = sel.getAttribute('data-cselect-search');
    if (searchText) {
      var sbox = el('div', 'cselect__searchbox');
      sbox.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';
      var search = el('input', 'cselect__search');
      search.type = 'text';
      search.placeholder = searchText;
      search.autocomplete = 'off';
      search.spellcheck = false;
      search.setAttribute('role', 'combobox');
      search.setAttribute('aria-label', searchText);
      search.setAttribute('aria-controls', list.id);
      search.setAttribute('aria-autocomplete', 'list');
      search.setAttribute('aria-expanded', 'true');
      sbox.appendChild(search);
      pop.appendChild(sbox);
      this.search = search;
    }
    pop.appendChild(list);
    this.empty = el('p', 'cselect__empty', 'No matches. Try another spelling.');
    this.empty.hidden = true;
    pop.appendChild(this.empty);
    wrap.appendChild(pop);

    this.wrap = wrap;
    this.btn = btn;
    this.val = val;
    this.pop = pop;
    this.list = list;
    this.items = [];
    this.groups = [];
    var n = 0;
    function addOption(o, group) {
      var i = n++;
      if (!o.value && i === 0) return; // the "Choose …" prompt is the button's placeholder, not an option
      var li = el('li', 'cselect__opt');
      li.id = self.id + '-o' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('data-value', o.value);
      li.appendChild(optionContent(o, self.rich));
      var tick = el('span', 'cselect__tick');
      tick.innerHTML = TICK;
      li.appendChild(tick);
      li.key = o.textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      li.group = group;
      list.appendChild(li);
      self.items.push(li);
    }
    Array.prototype.forEach.call(sel.children, function (c) {
      if (c.tagName === 'OPTGROUP') {
        var g = el('li', 'cselect__group', c.label);
        g.setAttribute('role', 'presentation');
        list.appendChild(g);
        self.groups.push(g);
        Array.prototype.forEach.call(c.children, function (o) {
          addOption(o, g);
        });
      } else {
        addOption(c, null);
      }
    });
    this.placeholder = sel.options[0] && !sel.options[0].value ? sel.options[0].textContent : '';
    if (this.search) {
      this.search.addEventListener('input', function () {
        self.filter(self.search.value);
      });
      this.search.addEventListener('keydown', function (e) {
        self.onKey(e);
      });
    }

    btn.addEventListener('click', function () {
      self.isOpen() ? self.close(true) : self.open();
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        self.open(e.key === 'ArrowUp' ? 'last' : null);
      }
    });
    list.addEventListener('keydown', function (e) {
      self.onKey(e);
    });
    list.addEventListener('click', function (e) {
      var li = e.target.closest('.cselect__opt');
      if (li) self.pick(li);
    });
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest('.cselect__opt');
      if (li) self.activate(li, true);
    });
    sel.addEventListener('focus', function () {
      btn.focus();
    });
    sel.addEventListener('change', function () {
      self.sync();
    });
    /* forms.js marks the real <select> invalid; show it on the button. */
    new MutationObserver(function () {
      btn.setAttribute('aria-invalid', sel.getAttribute('aria-invalid') || 'false');
      btn.disabled = sel.disabled;
    }).observe(sel, { attributes: true, attributeFilter: ['aria-invalid', 'disabled'] });
    this.sync();
  }

  CSelect.prototype.isOpen = function () {
    return !this.pop.hidden;
  };
  /* The options the visitor can see now (search applied). */
  CSelect.prototype.shown = function () {
    return this.items.filter(function (li) {
      return !li.hidden;
    });
  };
  /* Search: keep options whose name contains the text (accents ignored). While searching, the group titles hide and
     an option listed twice (under Popular and in the full list) shows once. */
  CSelect.prototype.filter = function (text) {
    var q = text.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    var seen = {};
    this.items.forEach(function (li) {
      var v = li.getAttribute('data-value');
      var ok = !q || (li.key.indexOf(q) !== -1 && !seen[v]);
      if (ok && q) seen[v] = true;
      li.hidden = !ok;
    });
    this.groups.forEach(function (g) {
      g.hidden = !!q;
    });
    var shown = this.shown();
    this.empty.hidden = shown.length > 0;
    /* Names that start with the text come first in the highlight, e.g. "in" → India before Argentina. */
    var best = shown.filter(function (li) {
      return li.key.indexOf(q) === 0;
    })[0];
    this.list.scrollTop = 0;
    this.activate(best || shown[0] || null);
  };
  CSelect.prototype.sync = function () {
    var v = this.sel.value;
    var o = this.sel.selectedOptions && this.sel.selectedOptions[0];
    this.val.textContent = '';
    if (v && o) {
      this.val.appendChild(optionContent(o, this.rich));
      this.btn.classList.remove('is-empty');
    } else {
      this.val.appendChild(el('span', 'cselect__text', this.placeholder));
      this.btn.classList.add('is-empty');
    }
    this.items.forEach(function (li) {
      li.setAttribute('aria-selected', li.getAttribute('data-value') === v ? 'true' : 'false');
    });
  };
  CSelect.prototype.open = function (where) {
    if (open && open !== this) open.close(false);
    open = this;
    this.pop.hidden = false;
    this.btn.setAttribute('aria-expanded', 'true');
    this.wrap.classList.add('is-open');
    /* Open upward when there is no room below. */
    var r = this.btn.getBoundingClientRect();
    this.wrap.classList.toggle('is-up', window.innerHeight - r.bottom < 300 && r.top > window.innerHeight - r.bottom);
    if (this.search) {
      this.search.value = '';
      this.filter('');
    }
    var cur = this.items.filter(function (li) {
      return li.getAttribute('aria-selected') === 'true';
    })[0];
    this.activate(where === 'last' ? this.items[this.items.length - 1] : cur || this.items[0]);
    (this.search || this.list).focus({ preventScroll: true });
  };
  CSelect.prototype.close = function (focusBtn) {
    this.pop.hidden = true;
    this.btn.setAttribute('aria-expanded', 'false');
    this.wrap.classList.remove('is-open');
    this.list.removeAttribute('aria-activedescendant');
    if (this.search) this.search.removeAttribute('aria-activedescendant');
    if (open === this) open = null;
    if (focusBtn) this.btn.focus();
  };
  CSelect.prototype.activate = function (li, noScroll) {
    this.items.forEach(function (x) {
      x.classList.toggle('is-active', x === li);
    });
    this.active = li;
    var owner = this.search || this.list;
    if (!li) {
      owner.removeAttribute('aria-activedescendant');
      return;
    }
    owner.setAttribute('aria-activedescendant', li.id);
    if (noScroll) return;
    var top = li.offsetTop;
    var bottom = top + li.offsetHeight;
    if (top < this.list.scrollTop) this.list.scrollTop = top - 6;
    else if (bottom > this.list.scrollTop + this.list.clientHeight) this.list.scrollTop = bottom - this.list.clientHeight + 6;
  };
  CSelect.prototype.pick = function (li) {
    this.sel.value = li.getAttribute('data-value');
    this.sel.dispatchEvent(new Event('input', { bubbles: true }));
    this.sel.dispatchEvent(new Event('change', { bubbles: true }));
    this.close(true);
  };
  CSelect.prototype.onKey = function (e) {
    var inSearch = e.target === this.search;
    var items = this.shown();
    var i = items.indexOf(this.active);
    var n = items.length;
    var go = null;
    if (e.key === 'ArrowDown') go = Math.min(n - 1, i + 1);
    else if (e.key === 'ArrowUp') go = Math.max(0, i - 1);
    else if (e.key === 'Home' && !inSearch) go = 0;
    else if (e.key === 'End' && !inSearch) go = n - 1;
    else if (e.key === 'PageDown') go = Math.min(n - 1, i + 6);
    else if (e.key === 'PageUp') go = Math.max(0, i - 6);
    else if (e.key === 'Enter' || (e.key === ' ' && !inSearch)) {
      e.preventDefault();
      if (this.active && !this.active.hidden) this.pick(this.active);
      return;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close(true);
      return;
    } else if (e.key === 'Tab') {
      this.close(false);
      return;
    } else if (!inSearch && e.key.length === 1 && /\S/.test(e.key)) {
      /* Type-ahead: letters typed within a second find the next option that starts with them. */
      clearTimeout(this.typeT);
      this.typed = (this.typed || '') + e.key.toLowerCase();
      var self = this;
      this.typeT = setTimeout(function () {
        self.typed = '';
      }, 800);
      var q = this.typed;
      var start = q.length === 1 ? i + 1 : i;
      for (var k = 0; k < n; k++) {
        var li = items[(start + k) % n];
        if (li.key.indexOf(q) === 0) {
          go = items.indexOf(li);
          break;
        }
      }
    }
    if (go !== null && go >= 0 && n) {
      e.preventDefault();
      this.activate(items[go]);
    }
  };

  document.addEventListener('click', function (e) {
    if (open && !open.wrap.contains(e.target)) open.close(false);
  });

  N.select = {
    init: function () {
      N.$$('select[data-cselect]').forEach(function (s) {
        if (!s.closest('.cselect')) new CSelect(s);
      });
    }
  };
})();
