/* ==========================================================================
   NidusLab — UI behaviour (plain JavaScript, no animation libraries)
   --------------------------------------------------------------------------
   1. Footer year
   2. Navbar: scrolled state, mobile menu, active link, back-to-top
   2b. Nav menus: hover to open on desktop
   4. Testimonial slider
   6. Footer brand wordmark (soft fade-in on scroll)
   7. Hero map hint placement
   8. iALab workstation demo (illustrative, plays while on screen)
   9. Rail and nav highlight end at the closing section
   12. Ecosystem journey dot stops (mobile)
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
  const toTop = document.getElementById('toTop');

  let scrollQueued = false;
  const onScroll = () => {
    scrollQueued = false;
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (toTop) toTop.classList.toggle('is-visible', y > window.innerHeight);
  };
  onScroll();
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }, { passive: true });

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

  // Highlight the nav link for the section in view (cleared on other sections)
  // Only links to sections on this page take part (menu toggles are buttons).
  const navLinks = [...document.querySelectorAll('.nl-site-nav .site-nav__link, .drawer__link')].filter((a) => /^#./.test(a.getAttribute('href') || ''));
  const linkFor = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
  const sections = [...document.querySelectorAll('main section[id]')]; // NidusLab-website sections sit inside .nl wrappers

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
     8. iALab WORKSTATION (#aiChat) — four illustrative cases (Chat, Voice,
        Documents, Copilot). Each one: the message is typed, the agent's steps
        light up one by one in "Agent activity", the answer streams in, and
        anything that costs money waits in the approval box until a named
        person approves it. Cases play in turn while on screen; the tabs jump
        to a case, and the "Try it" chips under it play that tab's other
        example requests. Each answer comes with a result card; the visitor
        approves or declines what is held. Reduced motion / no JS: the first
        case stays as written.
        All data is sample data (as on the iALab site).
     ------------------------------------------------------------------------ */
  const ws = document.getElementById('aiChat');

  if (ws) {
    const log = ws.querySelector('.ai-chat-log');
    const input = ws.querySelector('.ai-chat-input');
    const field = input.firstElementChild;
    const placeholder = field.textContent;
    const trace = ws.querySelector('.ws__trace');
    const stepsEl = ws.querySelector('.ws__steps');
    const approval = ws.querySelector('.ws__approval');
    const companyEl = ws.querySelector('.ws__company');
    const channelEl = ws.querySelector('.ws__channel');
    const tabBtns = [...ws.querySelectorAll('.ws-tab')];
    const tryRow = ws.querySelector('.ws__try');

    /* Each tab has three example requests. The first plays when the tab comes up; the "Try it" chips play the
       others. card: what the agent produced (shown under its answer). hold: the step a named person approves. */
    const TABS = [
      [ // Chat
        { label: 'Panjabi in size L', company: 'Northwind Supply Co.', channel: 'Chat',
          q: 'Bhai, black panjabi ta L size e ache?',
          steps: [['Catalogue', 'read'], ['Variant stock', 'read'], ['Price', 'read'], ['Delivery charge', 'draft']],
          a: 'Yes, black in L is in stock, six left. Want me to start an order?',
          card: { icon: 'bag', title: 'Black panjabi · size L', meta: '৳2,450 · 6 in stock · delivery ৳60' },
          hold: { text: 'Create the order and hold it for the shop team.', who: 'Support agent' } },
        { label: 'Track my order', company: 'Northwind Supply Co.', channel: 'Chat',
          q: 'Where is my order #2318?',
          steps: [['Order record', 'read'], ['Courier tracking', 'read']],
          a: 'It left the Dhaka hub this morning and arrives tomorrow by 6 pm.',
          card: { icon: 'truck', title: 'Order #2318', meta: 'Out for delivery',
            bars: [['Packed', 100, '✓'], ['Shipped', 100, '✓'], ['Delivered', 60, 'Tomorrow']] },
          hold: null },
        { label: 'Return a shirt', company: 'Northwind Supply Co.', channel: 'Chat',
          q: 'The shirt is too small. Can I return it?',
          steps: [['Order record', 'read'], ['Return policy', 'read'], ['Return pickup', 'draft']],
          a: "Yes, it's within the 7-day window. I've drafted a free pickup for tomorrow.",
          card: { icon: 'return', title: 'Return pickup · order #2291', meta: 'Tomorrow, 10 am to 1 pm · refund ৳1,850' },
          hold: { text: 'Book the pickup and refund the customer when it arrives.', who: 'Support agent' } },
      ],
      [ // Voice
        { label: 'Lost card', company: 'Meridian Financial', channel: 'Voice',
          q: "I've lost my card. What do I do?",
          steps: [['Verify identity', 'read'], ['Find the card', 'read'], ['Block request', 'draft']],
          a: "You're verified. I've drafted a block on the card ending 4821 and a replacement.",
          card: { icon: 'card', title: 'Debit card •••• 4821', meta: 'Block drafted · new card in 5 days' },
          hold: { text: 'Block the card and order a replacement.', who: 'Branch staff' } },
        { label: 'Account balance', company: 'Meridian Financial', channel: 'Voice',
          q: "What's my account balance?",
          steps: [['Verify identity', 'read'], ['Savings account', 'read']],
          a: "You're verified. Here is your savings balance as of this morning.",
          card: { icon: 'wallet', title: 'Savings •••• 7710', meta: '৳1,24,500 available' },
          hold: null },
        { label: 'Pay card bill', company: 'Meridian Financial', channel: 'Voice',
          q: 'Pay my credit card bill from savings.',
          steps: [['Verify identity', 'read'], ['Card statement', 'read'], ['Transfer', 'draft']],
          a: "Your bill is ৳32,400, due on 5 December. I've drafted the transfer from savings.",
          card: { icon: 'card', title: 'Credit card bill · November', meta: '৳32,400 · due 5 December' },
          hold: { text: 'Transfer ৳32,400 from savings to the card.', who: 'Branch staff' } },
      ],
      [ // Documents
        { label: 'KYC check', company: 'Meridian Financial', channel: 'Documents',
          q: 'Uploaded: national ID and utility bill',
          steps: [['Read both documents', 'read'], ['Match the name', 'read'], ['Check the address', 'read'], ['KYC decision', 'draft']],
          a: 'Names match. The bill is 4 months old, so I asked the customer for a newer one.',
          card: { icon: 'doc', title: 'KYC check · 2 documents', checks: [['Name matches on both', true], ['Address matches', true], ['Bill is older than 3 months', false]] },
          hold: { text: 'Approve KYC once the new bill arrives.', who: 'Compliance officer' } },
        { label: 'Supplier invoice', company: 'Your company · NidusERP', channel: 'Documents',
          q: 'Uploaded: supplier invoice INV-5521',
          steps: [['Read the invoice', 'read'], ['Match the PO', 'read'], ['Check VAT', 'read'], ['Bill in NidusERP', 'draft']],
          a: "Amounts match PO-1180 and VAT is 15%. I've drafted the bill in NidusERP.",
          card: { icon: 'doc', title: 'Bill · INV-5521', meta: '৳1,86,300 incl. VAT · due in 30 days' },
          hold: { text: 'Post the bill and schedule the payment.', who: 'Accounts manager' } },
        { label: 'Salary slips', company: 'Meridian Financial', channel: 'Documents',
          q: 'Uploaded: salary slips for the last 3 months',
          steps: [['Read the slips', 'read'], ['Average the income', 'read'], ['Loan eligibility', 'draft']],
          a: 'Average take-home pay is ৳85,000, so the customer qualifies for up to ৳12 lakh.',
          card: { icon: 'doc', title: 'Loan pre-check', meta: 'Up to ৳12 lakh over 5 years' },
          hold: { text: 'Send the pre-approval letter.', who: 'Credit officer' } },
      ],
      [ // Copilot
        { label: 'Payroll last month', company: 'Your company · NidusERP', channel: 'Copilot',
          q: 'How much did we spend on payroll last month?',
          steps: [['October payroll', 'read'], ['Compare with September', 'read']],
          a: 'October payroll was ৳18.4 lakh, 4% more than September, mostly overtime in Operations.',
          card: { icon: 'chart', title: 'Payroll · last two months', bars: [['October', 100, '৳18.4L'], ['September', 96, '৳17.7L']] },
          hold: null },
        { label: 'By department', company: 'Your company · NidusERP', channel: 'Copilot',
          q: 'Send me the breakdown by department.',
          steps: [['Payroll by department', 'read'], ['Build the PDF', 'read']],
          a: 'Done. It is in your inbox and saved in NidusERP.',
          card: { icon: 'doc', title: 'Payroll report.pdf', meta: 'By department · 3 pages',
            bars: [['Operations', 43, '43%'], ['Sales', 25, '25%'], ['Accounts', 17, '17%'], ['Others', 15, '15%']] },
          hold: null },
        { label: 'Approve leave', company: 'Your company · NidusTime', channel: 'Copilot',
          q: "Approve this week's leave requests.",
          steps: [['Read 3 requests', 'read'], ['Leave balances', 'read'], ['Team cover', 'read'], ['Approve leave', 'draft']],
          a: "I approved 2. One needs your call: Tanvir's request overlaps the payroll deadline.",
          card: { icon: 'user', title: "Tanvir A. · 2 days' leave", meta: '25–26 Nov · 9 days left' },
          hold: { text: "Approve Tanvir's leave on 25–26 Nov.", who: 'HR manager' } },
      ],
    ];

    const ICONS = {
      bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
      truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
      return: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
      card: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
      wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
      doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
      chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
      user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    };

    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const setTab = (i) => tabBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));

    // The result card under the agent's answer.
    function makeCard(c) {
      const card = el('div', 'ws-card');
      const head = el('div', 'ws-card__head');
      const icon = el('span', 'ws-card__icon');
      icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[c.icon] || ICONS.doc}</svg>`;
      const txt = el('div');
      txt.append(el('p', 'ws-card__title', c.title));
      if (c.meta) txt.append(el('p', 'ws-card__meta', c.meta));
      head.append(icon, txt);
      card.append(head);
      if (c.bars) {
        const list = el('ul', 'ws-card__bars');
        c.bars.forEach(([name, pct, value]) => {
          const li = el('li');
          const bar = el('span', 'ws-card__bar');
          const fill = el('span');
          fill.style.width = `${pct}%`;
          bar.append(fill);
          li.append(el('span', 'ws-card__bar-name', name), bar, el('span', 'ws-card__bar-val', value));
          list.append(li);
        });
        card.append(list);
      }
      if (c.checks) {
        const list = el('ul', 'ws-card__checks');
        c.checks.forEach(([text, ok]) => list.append(el('li', ok ? 'is-ok' : 'is-warn', text)));
        card.append(list);
      }
      return card;
    }

    // The approval box: what waits, who approves it, and Approve / Decline for the visitor.
    const actions = el('div', 'ws__approval-actions');
    const yesBtn = el('button', 'ws-act ws-act--yes', 'Approve');
    const noBtn = el('button', 'ws-act', 'Decline');
    yesBtn.type = noBtn.type = 'button';
    actions.append(yesBtn, noBtn);
    approval.append(actions);
    let decide = null; // set while a decision is open

    function openApproval(c, onDecide) {
      approval.hidden = false;
      approval.classList.remove('is-approved', 'is-declined');
      approval.querySelector('.ws__approval-label').textContent = 'Held for a person';
      approval.querySelector('.ws__approval-text').textContent = c.hold.text;
      const who = approval.querySelector('.ws__approval-who');
      who.textContent = '';
      who.append('Waits for: ', el('strong', null, c.hold.who));
      actions.hidden = false;
      decide = onDecide;
    }
    function closeApproval(ok, c, lastStep) {
      decide = null;
      actions.hidden = true;
      approval.classList.add(ok ? 'is-approved' : 'is-declined');
      approval.querySelector('.ws__approval-label').textContent = ok ? '✓ Approved by a named person' : '✕ Declined';
      if (lastStep) {
        lastStep.className = ok ? 'is-done' : 'is-declined';
        lastStep.lastChild.textContent = ok ? 'done' : 'declined';
      }
      if (!ok) log.appendChild(el('p', 'ai-msg ai-msg--agent', 'Understood. Nothing was changed, and I noted why.'));
    }
    yesBtn.addEventListener('click', () => decide && decide(true));
    noBtn.addEventListener('click', () => decide && decide(false));

    // The "Try it" chips of tab i; chip p is the request on screen.
    let chipsTab = -1;
    function setChips(i, p, onPick) {
      if (!tryRow) return;
      tryRow.hidden = false;
      if (chipsTab !== i) {
        chipsTab = i;
        tryRow.querySelectorAll('.ws-chip').forEach((b) => b.remove());
        TABS[i].forEach((pr, k) => {
          const b = el('button', 'ws-chip', pr.label);
          b.type = 'button';
          b.addEventListener('click', () => onPick(i, k));
          tryRow.appendChild(b);
        });
      }
      tryRow.querySelectorAll('.ws-chip').forEach((b, k) => {
        b.classList.toggle('is-current', k === p);
        b.setAttribute('aria-pressed', String(k === p));
      });
    }

    function reset(c) {
      log.textContent = '';
      stepsEl.textContent = '';
      approval.hidden = true;
      decide = null;
      companyEl.textContent = c.company;
      channelEl.textContent = c.channel;
    }

    /* A request is a list of [delay ms, action, kind]. kind 'gate' is the approval: a visitor who has used the demo
       decides it with the buttons; otherwise it is approved after the delay so the demo keeps moving. */
    function timeline(c) {
      const t = [];
      const items = [];
      let answer;
      // The previous request may still be faded out: swap the content first, then show it again.
      t.push([200, () => {
        reset(c);
        log.classList.remove('is-leaving');
        trace.classList.remove('is-leaving');
        input.classList.add('is-typing');
        field.textContent = '';
      }]);
      for (let n = 1; n <= c.q.length; n++) t.push([24, () => { field.textContent = c.q.slice(0, n); }]);
      t.push([350, () => {
        input.classList.remove('is-typing');
        field.textContent = placeholder;
        log.appendChild(el('p', 'ai-msg ai-msg--user', c.q));
      }]);
      c.steps.forEach(([name, kind], i) => {
        t.push([i ? 120 : 400, () => {
          const li = el('li', 'is-work');
          li.append(el('span', null, name), el('em', null, kind === 'draft' ? 'drafting' : 'reading'));
          items[i] = stepsEl.appendChild(li);
        }]);
        t.push([650, () => {
          const done = kind !== 'draft' || !c.hold;
          items[i].className = done ? 'is-done' : 'is-held';
          items[i].lastChild.textContent = done ? 'done' : 'held';
        }]);
      });
      t.push([300, () => { answer = log.appendChild(el('p', 'ai-msg ai-msg--agent', '')); }]);
      const words = c.a.split(' ');
      words.forEach((w, n) => t.push([40, () => { answer.textContent = words.slice(0, n + 1).join(' '); }]));
      if (c.card) t.push([250, () => log.appendChild(makeCard(c.card))]);
      if (c.hold) {
        t.push([300, () => openApproval(c, (ok) => resolveGate(ok))]);
        t.push([3200, () => closeApproval(true, c, items[items.length - 1]), 'gate']);
        t.resolve = (ok) => closeApproval(ok, c, items[items.length - 1]);
      }
      t.push([4200, () => { log.classList.add('is-leaving'); trace.classList.add('is-leaving'); }]);
      t.push([350, () => {}]); // let the fade finish; the next request swaps the content while it is hidden
      return t;
    }

    let current = -1;
    let steps = [];
    let at = 0;
    let timer = null;
    let onScreen = false;
    let engaged = false; // the visitor has clicked a tab, a chip or a button

    function resolveGate(ok) {
      const gate = steps.findIndex((s) => s[2] === 'gate');
      if (gate < 0 || at > gate) return;
      clearTimeout(timer);
      timer = null;
      engaged = true;
      steps.resolve(ok);
      at = gate + 1;
      tick();
    }
    function play(i, p = 0) {
      clearTimeout(timer);
      timer = null;
      current = i;
      steps = timeline(TABS[i][p]);
      at = 0;
      // Hide the previous request at once, so the new tab never shows the old content (the first step swaps it).
      log.classList.add('is-leaving');
      trace.classList.add('is-leaving');
      setTab(i);
      setChips(i, p, (ti, pi) => { onScreen = true; engaged = true; play(ti, pi); });
      tick();
    }
    function tick() {
      if (timer || !onScreen || document.hidden) return;
      if (at >= steps.length) {
        play((current + 1) % TABS.length);
        return;
      }
      const [delay, run, kind] = steps[at];
      if (kind === 'gate' && engaged) return; // waits for Approve or Decline
      timer = setTimeout(() => {
        timer = null;
        at++;
        run();
        tick();
      }, prefersReducedMotion ? 0 : delay);
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
    }

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      // No animation: the tabs and chips still switch requests, each shown complete at once, and the
      // approval waits for the visitor's Approve or Decline.
      const show = (i, p = 0) => {
        const c = TABS[i][p];
        reset(c);
        setTab(i);
        setChips(i, p, show);
        log.append(el('p', 'ai-msg ai-msg--user', c.q), el('p', 'ai-msg ai-msg--agent', c.a));
        if (c.card) log.append(makeCard(c.card));
        let last = null;
        c.steps.forEach(([name, kind]) => {
          const held = kind === 'draft' && c.hold;
          const li = el('li', held ? 'is-held' : 'is-done');
          li.append(el('span', null, name), el('em', null, held ? 'held' : 'done'));
          last = stepsEl.appendChild(li);
        });
        if (c.hold) openApproval(c, (ok) => closeApproval(ok, c, last));
      };
      tabBtns.forEach((b, i) => b.addEventListener('click', () => show(i)));
      setChips(0, 0, show);
    } else {
      // A click means the demo is in view: play that case straight away.
      tabBtns.forEach((b, i) => b.addEventListener('click', () => { onScreen = true; engaged = true; play(i); }));
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        if (!onScreen) stop();
        else if (current < 0) play(0);
        else tick();
      }, { threshold: 0.35 }).observe(ws);
      document.addEventListener('visibilitychange', () => (document.hidden ? stop() : tick()));
    }
  }

  /* ------------------------------------------------------------------------
     9. LEAVING THE SECTIONS — the section rail and the nav highlight only
        cover the page's sections. At the closing call to action and the
        footer the rail fades out and no link stays highlighted.
     ------------------------------------------------------------------------ */
  const rail = document.querySelector('.rail');

  // Back in the hero: no rail section is in view, so none stays highlighted. (The rail script only watches its
  // own sections, so scrolling up from "Two paths" used to leave it marked.) Same band: the middle of the screen.
  const hero = document.getElementById('top');
  if (rail && hero) {
    const clearInHero = () => {
      if (hero.getBoundingClientRect().bottom > window.innerHeight * 0.5) {
        rail.querySelectorAll('.rail__link[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
      }
    };
    window.addEventListener('scroll', clearInHero, { passive: true }); // one rect read per scroll event: cheap
  }
  const endStart = document.getElementById('demo') || document.querySelector('.site-footer');
  if (endStart) {
    const check = () => {
      // From the moment the closing section reaches the middle of the screen until the page ends.
      const out = endStart.getBoundingClientRect().top < window.innerHeight * 0.5;
      if (rail) rail.classList.toggle('is-out', out);
      if (out) {
        document.querySelectorAll('.rail__link[aria-current], .nl-site-nav .site-nav__link[aria-current="true"]')
          .forEach((a) => a.removeAttribute('aria-current'));
      }
    };
    window.addEventListener('scroll', check, { passive: true }); // one rect read per scroll event: cheap
    check();
  }

  /* ------------------------------------------------------------------------
     11. PRODUCT CARDS — the button reads just "Visit" (owner, 2026-11-30).
         The cards are built by NidusLab-website render.js on DOMContentLoaded,
         so this runs after it. The aria-label keeps the product name.
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#products .product-card__foot .pill').forEach((pill) => {
      const label = [...pill.childNodes].find((n) => n.nodeType === Node.TEXT_NODE);
      if (label) label.textContent = 'Visit ';
    });
  });

  /* ------------------------------------------------------------------------
     12. ECOSYSTEM JOURNEY DOT — on tablets and phones the timeline runs down
         the page and the steps have different heights, so the travelling
         dot's stops (--y1..--y3: logo centres) are measured here.
     ------------------------------------------------------------------------ */
  const journey = document.querySelector('.journey__track');
  if (journey) {
    const measure = () => {
      [...journey.querySelectorAll('.journey__step')].forEach((step, i) => {
        const logo = step.querySelector('.journey__logo');
        if (!logo) return;
        const y = step.offsetTop + logo.offsetTop + logo.offsetHeight / 2;
        journey.style.setProperty(`--y${i + 1}`, `${y}px`);
      });
    };
    measure();
    window.addEventListener('load', measure);
    window.addEventListener('resize', measure);
  }
})();
