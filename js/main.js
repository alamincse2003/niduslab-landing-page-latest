/* ==========================================================================
   NidusLab — UI behaviour (plain JavaScript, no animation libraries)
   --------------------------------------------------------------------------
   1. Footer year
   2. Navbar: scrolled state, mobile menu, active link, back-to-top
   1b. Hero showcase: one window, three tabs (software · AI · products)
   2b. AI section: 'AI agent in action' chat demo
   3b. NidusERP in action: guided demo player (tasks, steps, cursor)
   4. Testimonial slider
   5. Request-a-demo form validation (front-end only)
   6. Footer brand wordmark (soft fade-in on scroll)
   ========================================================================== */
(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. FOOTER YEAR
     ------------------------------------------------------------------------ */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     2. NAVBAR
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const navCollapseEl = document.getElementById('primaryNav');
  const toTop = document.getElementById('toTop');

  let scrollQueued = false;
  const onScroll = () => {
    scrollQueued = false;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    if (toTop) toTop.classList.toggle('is-visible', y > window.innerHeight);
  };
  onScroll();
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }, { passive: true });

  /* ------------------------------------------------------------------------
     6. FOOTER BRAND WORDMARK — soft "NidusLab" wordmark that lifts and
     fades in as it scrolls into view (CSS reads --wm, 0…1).
     Reduced motion / no JS: shown in place.
     ------------------------------------------------------------------------ */
  const wordmark = document.getElementById('footerWordmark');
  if (wordmark && !prefersReducedMotion) {
    let wmQueued = false;
    const updateWordmark = () => {
      wmQueued = false;
      const r = wordmark.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when its top touches the bottom of the screen → 1 once it is fully in view
      const p = Math.min(Math.max((vh - r.top) / Math.max(r.height * 1.15, 1), 0), 1);
      wordmark.style.setProperty('--wm', p.toFixed(3));
    };
    updateWordmark();
    window.addEventListener('scroll', () => {
      if (wmQueued) return;
      wmQueued = true;
      requestAnimationFrame(updateWordmark);
    }, { passive: true });
    window.addEventListener('resize', updateWordmark, { passive: true });
  }

  if (navCollapseEl) {
    navCollapseEl.addEventListener('show.bs.collapse', () => header.classList.add('is-open'));
    navCollapseEl.addEventListener('hidden.bs.collapse', () => header.classList.remove('is-open'));

    // Close the mobile menu after a link is chosen
    navCollapseEl.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => {
        if (!navCollapseEl.classList.contains('show') || !window.bootstrap) return;
        window.bootstrap.Collapse.getOrCreateInstance(navCollapseEl, { toggle: false }).hide();
      });
    });
  }

  // Highlight the nav link for the section in view (cleared on other sections)
  const navLinks = [...document.querySelectorAll('.site-nav .nav-link')];
  const linkFor = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
  const sections = [...document.querySelectorAll('main > section[id]')];

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.removeAttribute('aria-current'));
        linkFor.get(entry.target.id)?.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));
  }

  // Placeholder links (href="#") should not jump to the top
  document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  /* ------------------------------------------------------------------------
     1b. HERO SHOWCASE — one window, three tabs (software · AI · products)
     • Accessible tabs: click, ← → Home End, roving tabindex, inactive
       panels are inert.
     • Auto-advances every 6s while visible; pauses on hover/focus; stops
       for good once the visitor picks a tab. Off for reduced motion.
     • Small life inside panels: dashboard bars grow + "Orders today" ticks
       up; the AI panel's last reply types in each time it opens.
     ------------------------------------------------------------------------ */
  const showcase = document.getElementById('heroShowcase');

  if (showcase) {
    const ROTATE_MS = 6000;
    const tabs = [...showcase.querySelectorAll('.sc-tab')];
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const urlEl = document.getElementById('scUrl');
    const URLS = ['dashboard.northwind-retail.com', 'support.northwind-retail.com/inbox', 'niduslab.com/products'];
    const ordersEl = document.getElementById('heroOrders');
    const todayBar = showcase.querySelector('.scd-chart i:last-child');
    const lastReply = document.getElementById('scLastReply');
    const replyText = lastReply ? lastReply.textContent : '';
    let current = 0;
    let orders = 1284;
    let barH = 84;
    let userChose = false;
    let held = false;
    let inView = false;
    let timer = 0;
    let typingTimer = 0;

    showcase.style.setProperty('--sc-ms', `${ROTATE_MS}ms`);

    function select(i, { focus = false } = {}) {
      current = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === current;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        // restart the progress bar
        const bar = t.querySelector('.sc-tab-bar');
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = '';
      });
      panels.forEach((p, k) => {
        p.classList.toggle('is-active', k === current);
        p.inert = k !== current;
      });
      if (urlEl) urlEl.textContent = URLS[current];
      if (focus) tabs[current].focus();

      if (current === 0 && ordersEl) {
        orders += 1 + Math.floor(Math.random() * 4);
        ordersEl.textContent = orders.toLocaleString('en-US');
        barH = Math.min(96, barH + 2);
        todayBar.style.setProperty('--h', `${barH}%`);
      }
      if (current === 1 && lastReply && !prefersReducedMotion) {
        clearTimeout(typingTimer);
        lastReply.innerHTML = '<span class="ai-typing"><i></i><i></i><i></i></span>';
        typingTimer = setTimeout(() => { lastReply.textContent = replyText; }, 1100);
      }
    }

    const auto = () => !userChose && inView && !held && !document.hidden && !prefersReducedMotion;
    function schedule() {
      clearTimeout(timer);
      showcase.classList.toggle('is-auto', !userChose && !prefersReducedMotion);
      showcase.classList.toggle('is-held', held || !inView);
      if (auto()) timer = setTimeout(() => { select(current + 1); schedule(); }, ROTATE_MS);
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { userChose = true; select(i); schedule(); });
      tab.addEventListener('keydown', (e) => {
        const to = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        userChose = true;
        select(to, { focus: true });
        schedule();
      });
    });

    showcase.addEventListener('mouseenter', () => { held = true; schedule(); });
    showcase.addEventListener('mouseleave', () => { held = false; schedule(); });
    showcase.addEventListener('focusin', () => { held = true; schedule(); });
    showcase.addEventListener('focusout', () => { held = false; schedule(); });
    document.addEventListener('visibilitychange', schedule);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { inView = e.isIntersecting; schedule(); }, { threshold: 0.25 }).observe(showcase);
    }
    select(0);
  }

  /* ------------------------------------------------------------------------
     2b. AI SECTION — "AI agent in action" chat demo
     Plays 3 examples in a support window, one message at a time:
       message arrives → agent looks it up → drafts a reply → checks its
       rules (a person approves anything involving money) → sends.
     The 5-step trace under the window and the matching point on the left
     follow along. Tabs jump to an example; pause button; auto-pauses
     off-screen; reduced motion shows the finished first example.
     ------------------------------------------------------------------------ */
  const aiDemo = document.getElementById('aiDemo');

  if (aiDemo) {
    const win = document.getElementById('aiWindow');
    const thread = document.getElementById('aiThread');
    const titleEl = document.getElementById('aiTitle');
    const checkLabel = document.getElementById('aiCheckLabel');
    const traceSteps = [...document.querySelectorAll('#aiTrace li')];
    const cursor = document.getElementById('aiCursor');
    const ripple = document.getElementById('aiRipple');
    const playBtn = document.getElementById('aiPlay');
    const tabs = [...aiDemo.querySelectorAll('.ai-tab')];
    const points = [...document.querySelectorAll('.ai-points .ai-point')];
    const CANCEL = Symbol('cancel');

    let token = 0;
    let userPaused = false;
    let inView = false;
    let started = false;
    let current = 0;
    const isPaused = () => userPaused || !inView || document.hidden;

    async function wait(ms) {
      const my = token;
      let left = ms;
      while (left > 0) {
        await new Promise((r) => setTimeout(r, 50));
        if (my !== token) throw CANCEL;
        if (!isPaused()) left -= 50;
      }
    }
    const pause = (ms, c) => (c.instant ? Promise.resolve() : wait(ms));

    /* ---------- Thread helpers (all content is static demo text) ---------- */
    function append(el, c) {
      if (!c.instant) el.classList.add('ai-in');
      thread.appendChild(el);
      thread.scrollTo({ top: thread.scrollHeight, behavior: c.instant ? 'auto' : 'smooth' });
      return el;
    }

    function make(tag, cls, html) {
      const el = document.createElement(tag);
      el.className = cls;
      el.innerHTML = html;
      return el;
    }

    const customer = (text, initials, c) => append(make('div', 'ai-msg ai-msg--customer',
      `<span class="ai-avatar">${initials}</span><span class="ai-bubble">${text}</span>`), c);

    const card = (html, c, extra = '') => append(make('div', `ai-card ${extra}`, html), c);

    function tool(text, c) {
      return append(make('p', 'ai-tool', `<i></i><span>${text}</span>`), c);
    }

    function done(el, text, kind = 'ok') {
      el.classList.add(kind === 'warn' ? 'is-warn' : 'is-ok');
      el.querySelector('span').textContent = `${kind === 'warn' ? '⚠' : '✓'} ${text}`;
    }

    async function agent(text, c) {
      const el = append(make('div', 'ai-msg ai-msg--agent',
        '<span class="ai-avatar">AI</span><span class="ai-bubble"><span class="ai-typing"><i></i><i></i><i></i></span></span>'), c);
      const bubble = el.querySelector('.ai-bubble');
      if (c.instant) { bubble.textContent = text; return el; }
      await wait(900);
      bubble.textContent = '';
      for (const word of text.split(' ')) {
        bubble.textContent += (bubble.textContent ? ' ' : '') + word;
        thread.scrollTop = thread.scrollHeight;
        await wait(55);
      }
      return el;
    }

    const status = (text, c) => append(make('p', 'ai-status', text), c);

    function pointAt(el) {
      const w = win.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return [r.left - w.left + r.width * 0.5, r.top - w.top + r.height * 0.6];
    }

    function parkCursor() {
      cursor.style.transition = 'none';
      cursor.style.transform = `translate(${win.clientWidth - 60}px, ${win.clientHeight - 90}px)`;
      cursor.style.opacity = '0';
      void cursor.offsetWidth;
      cursor.style.transition = '';
    }

    async function approval({ title, note, buttons, pick, result }, c) {
      const el = append(make('div', 'ai-approval',
        `<p class="ai-approval-head"><i></i>Needs a person</p>
         <p class="ai-approval-title">${title}</p>
         <p class="ai-approval-note">${note}</p>
         <div class="ai-approval-actions">${buttons.map((t, i) => `<span class="ai-btn${i === pick ? '' : ' ai-btn--ghost'}">${t}</span>`).join('')}</div>`), c);
      if (!c.instant) {
        await wait(1100);
        const btn = el.querySelectorAll('.ai-btn')[pick];
        cursor.style.opacity = '1';
        const [x, y] = pointAt(btn);
        cursor.style.transform = `translate(${x}px, ${y}px)`;
        await wait(950);
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        ripple.classList.remove('is-on');
        void ripple.offsetWidth;
        ripple.classList.add('is-on');
        btn.classList.add('is-pressed');
        await wait(300);
        cursor.style.opacity = '0';
      }
      el.classList.add('is-resolved');
      el.querySelector('.ai-approval-head').innerHTML = '<i></i>Approved';
      el.querySelector('.ai-approval-actions').innerHTML = `<span class="ai-resolved">✓ ${result}</span>`;
    }

    function trace(i) {
      traceSteps.forEach((li, k) => {
        li.classList.toggle('is-active', k === i);
        li.classList.toggle('is-done', k < i);
      });
    }

    /* ---------- Scenes ---------- */
    const SCENES = [
      {
        title: 'Website chat · Northwind Retail', check: 'Auto-check',
        run: async (c) => {
          trace(0);
          customer('Hi! Where is my order #4821?', 'SA', c);
          await pause(700, c);
          trace(1);
          const t = tool('Looking up order #4821 in your order system…', c);
          await pause(1400, c);
          done(t, 'Order #4821 found · shipped today');
          await pause(400, c);
          trace(2);
          await agent('Good news! Your order shipped today and should arrive on Thursday. You can track it here: track.northwind.com/4821', c);
          await pause(500, c);
          trace(3);
          const k = tool('Checking the reply against your rules…', c);
          await pause(1000, c);
          done(k, 'No money involved · safe to send automatically');
          await pause(500, c);
          trace(4);
          status('✓ Answered in 41 seconds · no one had to step in', c);
        },
      },
      {
        title: 'Support inbox · billing@acme.com', check: 'Person approves',
        run: async (c) => {
          trace(0);
          card(`<p class="ai-card-meta">✉ From: Maria Gomez · 9:41 AM</p>
                <p class="ai-card-title">Charged twice for my invoice</p>
                <p>Hi, I was charged twice for invoice INV-2031. Could you refund one of the payments?</p>`, c);
          await pause(800, c);
          trace(1);
          const t = tool('Finding invoice INV-2031 and its payments…', c);
          await pause(1400, c);
          done(t, 'Two payments of $120 found · duplicate confirmed');
          await pause(400, c);
          trace(2);
          await agent("So sorry about that, Maria! We found the duplicate payment and will refund $120 to your card within 3–5 days.", c);
          await pause(500, c);
          trace(3);
          await approval({
            title: 'Refund $120 to Maria Gomez',
            note: 'Money is involved, so a finance team member approves first.',
            buttons: ['Approve', 'Edit'], pick: 0, result: 'Approved by Rahim · Finance',
          }, c);
          await pause(500, c);
          trace(4);
          status('✓ Refund issued and email sent', c);
        },
      },
      {
        title: 'Accounts payable · document inbox', check: 'Person reviews',
        run: async (c) => {
          trace(0);
          card(`<div class="ai-file"><span class="ai-file-icon">PDF</span>
                <span><p class="ai-card-meta">New document · Lumen Supplies</p>
                <p class="ai-card-title">invoice_1042.pdf</p></span></div>`, c);
          await pause(800, c);
          trace(1);
          const t = tool('Reading the invoice…', c);
          await pause(1300, c);
          done(t, '4 fields read from the invoice');
          card(`<dl class="ai-fields">
                  <dt>Supplier</dt><dd>Lumen Supplies</dd>
                  <dt>Invoice</dt><dd>INV-1042</dd>
                  <dt>Amount</dt><dd class="is-flag">$3,480</dd>
                  <dt>Purchase order</dt><dd>PO-552 · $3,200</dd>
                </dl>`, c);
          await pause(700, c);
          const m = tool('Matching against purchase order PO-552…', c);
          await pause(1200, c);
          done(m, 'Amount is $280 higher than the purchase order', 'warn');
          await pause(400, c);
          trace(2);
          await agent("I've filled in the bill for you. The amount doesn't match the purchase order, so I've put it on hold for review.", c);
          await pause(500, c);
          trace(3);
          await approval({
            title: 'Price mismatch · $280',
            note: 'The bill is on hold until someone decides.',
            buttons: ['Approve anyway', 'Ask supplier'], pick: 1, result: 'Question sent to Lumen Supplies',
          }, c);
          await pause(500, c);
          trace(4);
          status('✓ Bill on hold · supplier asked to confirm', c);
        },
      },
    ];

    function setup(i) {
      token += 1;
      current = i;
      tabs.forEach((t, k) => { t.classList.toggle('is-current', k === i); t.setAttribute('aria-pressed', String(k === i)); });
      points.forEach((pt, k) => pt.classList.toggle('is-current', k === i));
      titleEl.textContent = SCENES[i].title;
      checkLabel.textContent = SCENES[i].check;
      thread.textContent = '';
      trace(-1);
      parkCursor();
    }

    async function play(i) {
      setup(i);
      const my = token;
      try {
        await wait(500);
        await SCENES[i].run({ instant: false });
        await wait(3200);
        if (my === token) play((i + 1) % SCENES.length);
      } catch (err) {
        if (err !== CANCEL) throw err;
      }
    }

    async function showStatic(i) {
      setup(i);
      await SCENES[i].run({ instant: true });
      trace(5);
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => {
      started = true;
      if (prefersReducedMotion) showStatic(i); else play(i);
    }));

    playBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      playBtn.setAttribute('aria-pressed', String(userPaused));
      playBtn.setAttribute('aria-label', userPaused ? 'Play demo' : 'Pause demo');
    });

    if (prefersReducedMotion) {
      playBtn.hidden = true;
      showStatic(0);
    } else if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        if (inView && !started) { started = true; play(0); }
      }, { threshold: 0.3 }).observe(aiDemo);
    }
  }

  /* ------------------------------------------------------------------------
     3b. SEE IT IN ACTION — guided demo player
     Each task is a list of steps; each step is a tiny script (move cursor,
     click, type, show results). Steps can play animated, or "instantly" to
     fast-forward when a visitor jumps to a later step. Screens are reset from
     their original HTML each time a task starts.
     Pause button, auto-pause off-screen, static for reduced motion.
     ------------------------------------------------------------------------ */
  const tour = document.getElementById('tourDemo');

  if (tour) {
    const app = document.getElementById('tourApp');
    const stepsEl = document.getElementById('tourSteps');
    const progressEl = document.getElementById('tourProgress');
    const playBtn = document.getElementById('tourPlay');
    const urlEl = document.getElementById('tourUrl');
    const toast = document.getElementById('tourToast');
    const cursor = document.getElementById('tourCursor');
    const ripple = document.getElementById('tourRipple');
    const tabs = [...tour.querySelectorAll('.tour-tab')];
    const navItems = [...app.querySelectorAll('.tour-nav li')];
    const screens = new Map([...app.querySelectorAll('.ds-screen')].map((el) => [el.dataset.screen, el]));
    const templates = new Map([...screens].map(([k, el]) => [k, el.innerHTML]));
    const fmt = (n) => n.toLocaleString('en-US');
    const CANCEL = Symbol('cancel');

    let token = 0;
    let userPaused = false;
    let inView = false;
    let started = false;
    let current = { task: 0, step: 0 };
    let screen = null;
    const $ = (key) => screen.querySelector(`[data-demo="${key}"]`);
    const isPaused = () => userPaused || !inView || document.hidden;

    // Cancellable, pause-aware wait
    async function wait(ms) {
      const my = token;
      let left = ms;
      while (left > 0) {
        await new Promise((r) => setTimeout(r, 50));
        if (my !== token) throw CANCEL;
        if (!isPaused()) left -= 50;
      }
    }
    const pause = (ms, c) => (c.instant ? Promise.resolve() : wait(ms));

    /* ---------- Primitive actions ---------- */
    function pointAt(el) {
      const a = app.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return [r.left - a.left + Math.min(r.width * 0.5, 70), r.top - a.top + r.height * 0.55];
    }

    async function moveTo(el, c) {
      if (c.instant) return;
      const [x, y] = pointAt(el);
      cursor.style.transform = `translate(${x}px, ${y}px)`;
      await wait(900);
    }

    async function click(el, c) {
      if (c.instant) return;
      const [x, y] = pointAt(el);
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      ripple.classList.remove('is-on');
      void ripple.offsetWidth;
      ripple.classList.add('is-on');
      el.classList.add('is-pressed');
      await wait(220);
      el.classList.remove('is-pressed');
      await wait(120);
    }

    async function type(el, text, c) {
      el.textContent = '';
      if (c.instant) { el.textContent = text; return; }
      el.classList.add('is-focus', 'ds-typing');
      for (const ch of text) {
        el.textContent += ch;
        await wait(60);
      }
      await wait(250);
      el.classList.remove('ds-typing', 'is-focus');
    }

    async function count(el, from, to, c, prefix = '$') {
      if (c.instant) { el.textContent = prefix + fmt(to); return; }
      const n = 14;
      for (let i = 1; i <= n; i++) {
        el.textContent = prefix + fmt(Math.round(from + ((to - from) * i) / n));
        await wait(40);
      }
    }

    function show(el, c) {
      el.classList.remove('is-hidden');
      if (c.instant) return;
      el.classList.remove('is-appear');
      void el.offsetWidth;
      el.classList.add('is-appear');
    }

    async function notify(text, c) {
      if (c.instant) return;
      toast.querySelector('span').textContent = text;
      toast.classList.add('is-on');
      await wait(1700);
      toast.classList.remove('is-on');
    }

    function paintStock() {
      screen.querySelectorAll('.ds-srow').forEach((row) => {
        row.querySelector('.ds-bar i').style.width = `${Math.max(5, (row.dataset.qty / row.dataset.max) * 100)}%`;
      });
    }

    /* ---------- Tasks ---------- */
    const TASKS = [
      {
        screen: 'invoice', nav: 'sales', url: 'app.niduserp.com/sales/invoices/new',
        steps: [
          { title: 'Choose a customer', text: 'Pick from your saved customers.',
            run: async (c) => { const el = $('customer'); await moveTo(el, c); await click(el, c); await type(el, 'Acme Ltd.', c); } },
          { title: 'Add what you sold', text: 'Prices, VAT and totals fill in for you.',
            run: async (c) => {
              const add = $('add'); await moveTo(add, c); await click(add, c);
              show($('item1'), c); await pause(350, c); show($('item2'), c); await pause(300, c);
              await count($('subtotal'), 0, 2400, c); await count($('vat'), 0, 360, c); await count($('total'), 0, 2760, c);
            } },
          { title: 'Send the invoice', text: 'Your customer gets it by email instantly.',
            run: async (c) => {
              const btn = $('send'); await moveTo(btn, c); await click(btn, c);
              const st = $('status'); st.textContent = 'Sent'; st.dataset.state = 'sent';
              await notify('Invoice INV-2047 emailed to Acme Ltd.', c);
            } },
          { title: 'Get paid', text: 'Payment is recorded and your books update.',
            run: async (c) => {
              await pause(400, c);
              const st = $('status'); st.textContent = 'Paid ✓'; st.dataset.state = 'paid';
              await notify('Payment of $2,760 received · books updated', c);
            } },
        ],
      },
      {
        screen: 'stock', nav: 'inventory', url: 'app.niduserp.com/inventory/warehouse/wh-1',
        steps: [
          { title: 'Find a product', text: 'Search across every warehouse.',
            run: async (c) => {
              const el = $('search'); await moveTo(el, c); await click(el, c); await type(el, 'Forest Mug', c);
              screen.querySelectorAll('.ds-srow').forEach((r) => r.classList.toggle('is-dim', r.dataset.demo !== 'row-mug'));
              $('row-mug').classList.add('is-match');
            } },
          { title: 'Spot low stock', text: 'Get alerted before you run out.',
            run: async (c) => { await moveTo($('row-mug').querySelector('.ds-qty'), c); show($('alert'), c); await pause(600, c); } },
          { title: 'Receive new stock', text: 'Enter the quantity and confirm.',
            run: async (c) => {
              const btn = $('receive'); await moveTo(btn, c); await click(btn, c);
              show($('panel'), c); await pause(250, c);
              const q = $('qty'); await moveTo(q, c); await click(q, c); await type(q, '120', c);
              const ok = $('confirm'); await moveTo(ok, c); await click(ok, c);
            } },
          { title: 'Everything updates', text: 'Stock levels and stock value update instantly.',
            run: async (c) => {
              $('panel').classList.add('is-hidden'); $('alert').classList.add('is-hidden');
              const row = $('row-mug');
              row.dataset.qty = '138'; row.classList.remove('is-low');
              row.querySelector('.ds-tag').textContent = 'In stock';
              paintStock();
              await count(row.querySelector('.ds-qty'), 18, 138, c, '');
              await notify('Stock updated · stock value updated in NidusBooks', c);
            } },
        ],
      },
      {
        screen: 'report', nav: 'reports', url: 'app.niduserp.com/reports/profit-and-loss',
        steps: [
          { title: 'Pick a month', text: 'Choose any period you need.',
            run: async (c) => {
              const el = $('period'); await moveTo(el, c); await click(el, c);
              el.classList.add('is-focus'); el.textContent = 'November 2026 ▾'; await pause(400, c); el.classList.remove('is-focus');
            } },
          { title: 'Open Profit & loss', text: 'See income, expenses and profit.',
            run: async (c) => {
              const card = $('pl'); await moveTo(card, c); await click(card, c); card.classList.add('is-selected');
              const rep = $('report'); show(rep, c); void rep.offsetWidth; rep.classList.add('is-grown');
              await count($('rev'), 0, 128400, c); await count($('exp'), 0, 79480, c); await count($('net'), 0, 48920, c);
            } },
          { title: "Check it's balanced", text: 'NidusERP checks the numbers for you.',
            run: async (c) => { await pause(300, c); show($('balanced'), c); await pause(700, c); } },
          { title: 'Export and share', text: 'Download a PDF or send it to your accountant.',
            run: async (c) => { const el = $('export'); await moveTo(el, c); await click(el, c); await notify('Report exported as PDF · sent to your accountant', c); } },
        ],
      },
    ];

    /* ---------- UI sync ---------- */
    function renderSteps(t) {
      stepsEl.textContent = '';
      TASKS[t].steps.forEach((st, i) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tour-step';
        btn.dataset.step = String(i);
        btn.innerHTML = `<span class="tour-num">${i + 1}</span><span class="tour-text"><strong></strong><small></small></span>`;
        btn.querySelector('strong').textContent = st.title;
        btn.querySelector('small').textContent = st.text;
        btn.addEventListener('click', () => {
          started = true;
          if (prefersReducedMotion) showStatic(current.task, i); else play(current.task, i);
        });
        li.appendChild(btn);
        stepsEl.appendChild(li);
      });
    }

    function markStep(i) {
      [...stepsEl.querySelectorAll('.tour-step')].forEach((b, k) => {
        b.classList.toggle('is-active', k === i);
        b.classList.toggle('is-done', k < i);
      });
      progressEl.textContent = i >= TASKS[current.task].steps.length ? 'Done ✓' : `Step ${i + 1} of ${TASKS[current.task].steps.length}`;
    }

    function setupTask(t) {
      token += 1;                      // cancels anything still running
      current = { task: t, step: 0 };
      const task = TASKS[t];
      tabs.forEach((tab, k) => { tab.classList.toggle('is-current', k === t); tab.setAttribute('aria-pressed', String(k === t)); });
      navItems.forEach((li) => li.classList.toggle('is-current', li.dataset.nav === task.nav));
      urlEl.textContent = task.url;
      screens.forEach((el, key) => { el.hidden = key !== task.screen; });
      screen = screens.get(task.screen);
      screen.innerHTML = templates.get(task.screen);
      if (task.screen === 'stock') paintStock();
      toast.classList.remove('is-on');
      cursor.classList.add('no-anim');
      cursor.style.transform = 'translate(70%, 75%)';
      void cursor.offsetWidth;
      cursor.classList.remove('no-anim');
      renderSteps(t);
      markStep(0);
    }

    async function play(t, from = 0) {
      setupTask(t);
      const my = token;
      const steps = TASKS[t].steps;
      try {
        for (let i = 0; i < from; i++) await steps[i].run({ instant: true });
        for (let i = from; i < steps.length; i++) {
          current.step = i;
          markStep(i);
          await steps[i].run({ instant: false });
          await wait(900);
        }
        markStep(steps.length);
        await wait(2600);
        if (my === token) play((t + 1) % TASKS.length);
      } catch (err) {
        if (err !== CANCEL) throw err;
      }
    }

    async function showStatic(t, upto = 3) {
      setupTask(t);
      const steps = TASKS[t].steps;
      for (let i = 0; i <= upto; i++) await steps[i].run({ instant: true });
      markStep(upto === steps.length - 1 ? steps.length : upto + 1);
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => {
      started = true; // a visitor's choice wins over the auto-start
      if (prefersReducedMotion) showStatic(i); else play(i);
    }));

    playBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      playBtn.setAttribute('aria-pressed', String(userPaused));
      playBtn.setAttribute('aria-label', userPaused ? 'Play demo' : 'Pause demo');
    });

    renderSteps(0);
    if (prefersReducedMotion) {
      playBtn.hidden = true;
      showStatic(0);
    } else if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        if (inView && !started) { started = true; play(0); }
      }, { threshold: 0.35 }).observe(tour);
    }
  }

  /* ------------------------------------------------------------------------
     4. TESTIMONIAL SLIDER
     Buttons, dots, arrow keys, swipe; slow autoplay that pauses on hover /
     focus, only runs while visible, and is off for reduced motion.
     ------------------------------------------------------------------------ */
  const slider = document.getElementById('tSlider');

  if (slider) {
    const track = slider.querySelector('.t-track');
    const slides = [...slider.querySelectorAll('.t-slide')];
    const dotsWrap = slider.querySelector('.t-dots');
    const AUTOPLAY_MS = 7000;
    let index = 0;
    let timer = null;

    const dots = slides.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 't-dot';
      dot.setAttribute('aria-label', `Show testimonial ${i + 1}`);
      dot.addEventListener('click', () => { goTo(i); restart(); });
      dotsWrap.appendChild(dot);
      return dot;
    });

    function goTo(i) {
      index = (i + slides.length) % slides.length;
      track.style.transform = `translateX(${-index * 100}%)`;
      slides.forEach((s, n) => {
        s.setAttribute('aria-hidden', String(n !== index));
        s.inert = n !== index;
      });
      dots.forEach((d, n) => d.setAttribute('aria-current', String(n === index)));
    }

    const next = () => goTo(index + 1);
    const prev = () => goTo(index - 1);
    function stop() { clearInterval(timer); timer = null; }
    function start() { if (!prefersReducedMotion && !timer) timer = setInterval(next, AUTOPLAY_MS); }
    function restart() { stop(); start(); }

    slider.querySelector('[data-t="next"]').addEventListener('click', () => { next(); restart(); });
    slider.querySelector('[data-t="prev"]').addEventListener('click', () => { prev(); restart(); });
    slider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { next(); restart(); }
      if (e.key === 'ArrowLeft') { prev(); restart(); }
    });
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', start);

    let startX = null;
    const viewport = slider.querySelector('.t-viewport');
    viewport.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    viewport.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 50) { (dx < 0 ? next : prev)(); restart(); }
      startX = null;
    });
    viewport.addEventListener('pointercancel', () => { startX = null; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(slider);
    }
    goTo(0);
  }

  /* ------------------------------------------------------------------------
     4b. CUSTOM SELECT — premium dropdown built on top of a native <select>
     The native select stays in the DOM (visually hidden) as the source of
     truth for the form value and the no-JS fallback. The custom control
     follows the WAI-ARIA "select-only combobox" pattern:
       • trigger = role="combobox", focus stays on it
       • panel   = role="listbox" with grouped role="option" items
       • keys: ↑ ↓ Home End to move, Enter/Space to pick, Esc to close,
         typing a letter jumps to the next matching option
     ------------------------------------------------------------------------ */
  const SELECT_ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
    spark: '<path d="M12 3l2.2 6.3L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.7z"/>',
    device: '<rect x="2" y="4" width="14" height="11" rx="2"/><rect x="16" y="8" width="6" height="12" rx="1.5"/><path d="M6 19h6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    placeholder: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  };

  function iconMarkup(opt) {
    if (opt && opt.dataset.img) return `<img src="${opt.dataset.img}" alt="" width="22" height="22">`;
    const key = (opt && opt.dataset.icon) || 'placeholder';
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${SELECT_ICONS[key] || SELECT_ICONS.placeholder}</svg>`;
  }

  function enhanceSelect(select) {
    const uid = select.id;
    const label = document.querySelector(`label[for="${uid}"]`);
    const wrap = document.createElement('div');
    wrap.className = 'cselect';

    // Trigger
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.id = `${uid}Trigger`;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', `${uid}List`);
    if (label) trigger.setAttribute('aria-labelledby', `${label.id} ${trigger.id}`);
    trigger.setAttribute('aria-describedby', select.getAttribute('aria-describedby') || '');
    trigger.innerHTML =
      '<span class="cselect-icon" aria-hidden="true"></span>' +
      '<span class="cselect-value"></span>' +
      '<span class="cselect-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 9l6 6 6-6"/></svg></span>';

    // Panel with grouped options
    const panel = document.createElement('div');
    panel.className = 'cselect-panel';
    panel.id = `${uid}List`;
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('tabindex', '-1');
    if (label) panel.setAttribute('aria-labelledby', label.id);

    const items = [];
    [...select.children].forEach((child, g) => {
      if (child.tagName !== 'OPTGROUP') return;
      const group = document.createElement('div');
      group.className = 'cselect-group';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', `${uid}G${g}`);
      group.innerHTML = `<p class="cselect-group-label" id="${uid}G${g}">${child.label}</p>`;
      [...child.children].forEach((opt) => {
        const el = document.createElement('div');
        el.className = 'cselect-option';
        el.id = `${uid}Opt${items.length}`;
        el.setAttribute('role', 'option');
        el.setAttribute('aria-selected', 'false');
        el.innerHTML =
          `<span class="cselect-icon" aria-hidden="true">${iconMarkup(opt)}</span>` +
          `<span class="cselect-text"><strong>${opt.textContent}</strong>${opt.dataset.desc ? `<small>${opt.dataset.desc}</small>` : ''}</span>` +
          '<span class="cselect-check" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12l5 5L20 7"/></svg></span>';
        group.appendChild(el);
        items.push({ el, opt, text: opt.textContent.trim().toLowerCase() });
      });
      panel.appendChild(group);
    });

    // Mount: hide the native select but keep it in the form
    select.classList.add('cselect-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.parentNode.insertBefore(wrap, select);
    wrap.append(trigger, panel, select);
    if (label) label.htmlFor = trigger.id;
    select._cselectTrigger = trigger;

    let active = -1;
    const isOpen = () => wrap.classList.contains('is-open');

    function render() {
      const idx = items.findIndex((it) => it.opt.selected && it.opt.value !== '');
      const chosen = idx >= 0 ? items[idx].opt : null;
      trigger.querySelector('.cselect-value').textContent = chosen ? chosen.textContent : select.options[0].textContent;
      trigger.querySelector('.cselect-icon').innerHTML = iconMarkup(chosen);
      trigger.classList.toggle('is-placeholder', !chosen);
      items.forEach((it, i) => it.el.setAttribute('aria-selected', String(i === idx)));
    }

    function setActive(i) {
      if (!items.length) return;
      active = (i + items.length) % items.length;
      items.forEach((it, k) => it.el.classList.toggle('is-active', k === active));
      trigger.setAttribute('aria-activedescendant', items[active].el.id);
      // Keep the active option visible by scrolling the panel only (never the page)
      const el = items[active].el;
      const top = el.offsetTop;
      const bottom = top + el.offsetHeight;
      if (active === 0) panel.scrollTop = 0;   // keep the first group heading in view
      else if (top < panel.scrollTop + 8) panel.scrollTop = top - 8;
      else if (bottom > panel.scrollTop + panel.clientHeight - 8) panel.scrollTop = bottom - panel.clientHeight + 8;
    }

    // Open downwards by default; flip up only when there is clearly more room
    // above (below the fixed navbar). The panel is sized to the space it has.
    function place() {
      const r = trigger.getBoundingClientRect();
      const navBottom = header ? header.getBoundingClientRect().bottom : 0;
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - navBottom - 12;
      const up = below < 280 && above > below;
      wrap.classList.toggle('is-up', up);
      panel.style.maxHeight = `${Math.max(180, Math.min(380, up ? above : below))}px`;
    }

    window.addEventListener('scroll', () => { if (isOpen()) place(); }, { passive: true });
    window.addEventListener('resize', () => { if (isOpen()) place(); });

    function open() {
      if (isOpen()) return;
      place();
      wrap.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      const sel = items.findIndex((it) => it.opt.selected && it.opt.value !== '');
      setActive(sel >= 0 ? sel : 0);
    }

    function close() {
      if (!isOpen()) return;
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
    }

    function choose(i) {
      items[i].opt.selected = true;
      render();
      close();
      select.dispatchEvent(new Event('change', { bubbles: true }));
      trigger.focus();
    }

    // Type-ahead: jump to the next option starting with the typed letters
    let typed = '';
    let typedTimer = 0;
    function typeAhead(ch) {
      typed += ch.toLowerCase();
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => { typed = ''; }, 600);
      const start = typed.length === 1 ? active + 1 : active;
      for (let k = 0; k < items.length; k++) {
        const i = (start + k + items.length) % items.length;
        if (items[i].text.startsWith(typed)) { open(); setActive(i); break; }
      }
    }

    trigger.addEventListener('click', () => (isOpen() ? close() : open()));

    trigger.addEventListener('keydown', (e) => {
      const { key } = e;
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { e.preventDefault(); open(); }
        else if (key.length === 1 && /\S/.test(key)) typeAhead(key);
        return;
      }
      if (key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (key === 'Home') { e.preventDefault(); setActive(0); }
      else if (key === 'End') { e.preventDefault(); setActive(items.length - 1); }
      else if (key === 'Enter' || key === ' ') { e.preventDefault(); choose(active); }
      else if (key === 'Escape') { e.preventDefault(); close(); }
      else if (key === 'Tab') close();
      else if (key.length === 1 && /\S/.test(key)) typeAhead(key);
    });

    items.forEach((it, i) => {
      it.el.addEventListener('mousemove', () => { if (active !== i) setActive(i); });
      it.el.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus on the trigger
      it.el.addEventListener('click', () => choose(i));
    });

    document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) close(); });
    select.form?.addEventListener('reset', () => setTimeout(render));

    render();
  }

  document.querySelectorAll('select[data-custom-select]').forEach(enhanceSelect);

  /* ------------------------------------------------------------------------
     5. REQUEST-A-DEMO FORM — front-end validation only (no network request)
     ------------------------------------------------------------------------ */
  const form = document.getElementById('contactForm');

  if (form) {
    const status = document.getElementById('formStatus');
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const PHONE_RE = /^\+?[\d\s().-]{7,20}$/;

    const rules = {
      name: (v) => (v.trim().length >= 2 ? '' : 'Please enter your full name.'),
      email: (v) => {
        if (!v.trim()) return 'Please enter your work email.';
        return EMAIL_RE.test(v.trim()) ? '' : 'Please enter a valid email address.';
      },
      phone: (v) => (!v.trim() || PHONE_RE.test(v.trim()) ? '' : 'Please enter a valid phone number.'),
      interest: (v) => (v ? '' : 'Please choose what you are interested in.'),
      details: (v) => (v.trim().length >= 10 ? '' : 'Please add a short message (at least 10 characters).'),
    };

    const fields = [...form.querySelectorAll('input, select, textarea')];

    function validateField(input) {
      const rule = rules[input.name];
      if (!rule) return true;
      const message = rule(input.value);
      const field = input.closest('.field');
      const errorEl = document.getElementById(input.getAttribute('aria-describedby'));
      field.classList.toggle('is-invalid', Boolean(message));
      field.classList.toggle('is-valid', !message && input.value.trim() !== '');
      input.setAttribute('aria-invalid', String(Boolean(message)));
      input._cselectTrigger?.setAttribute('aria-invalid', String(Boolean(message)));
      if (errorEl) errorEl.textContent = message;
      return !message;
    }

    fields.forEach((input) => {
      // Custom dropdowns validate when their trigger loses focus while closed
      const blurTarget = input._cselectTrigger || input;
      blurTarget.addEventListener('blur', () => {
        if (input._cselectTrigger && input._cselectTrigger.getAttribute('aria-expanded') === 'true') return;
        validateField(input);
      });
      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
        if (input.closest('.field').classList.contains('is-invalid')) validateField(input);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      status.className = 'form-status';
      status.textContent = '';

      const results = fields.map(validateField);
      const firstInvalid = fields[results.indexOf(false)];
      if (firstInvalid) {
        status.classList.add('is-error');
        status.textContent = 'Please fix the highlighted fields.';
        (firstInvalid._cselectTrigger || firstInvalid).focus();
        return;
      }

      // Prototype only: simulate a successful send.
      // TODO: replace with a real endpoint (fetch POST) when the backend is ready.
      const btn = form.querySelector('button[type="submit"]');
      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');
      setTimeout(() => {
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
        form.reset();
        form.querySelectorAll('.field').forEach((f) => f.classList.remove('is-valid', 'is-invalid'));
        fields.forEach((i) => {
          i.removeAttribute('aria-invalid');
          i._cselectTrigger?.removeAttribute('aria-invalid');
        });
        status.classList.add('is-success');
        status.textContent = "Thank you! We'll be in touch within one business day to schedule your demo.";
      }, 900);
    });
  }
})();
