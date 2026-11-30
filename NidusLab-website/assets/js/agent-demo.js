/* assets/js/agent-demo.js — the live NidusAgent demo on pages/nidusagent.html.
 *
 * ROLE: makes the hero chat feel like a working agent (owner, 2026-11-19: "This should be live, like the user is
 * providing prompts and the LLM/agent is thinking and then providing the answer. or The user can also perform some
 * tasks using the agent"):
 *   - a request is typed into the message box and sent;
 *   - the agent "thinks": it shows the steps it takes in the connected products, each ticking off;
 *   - the answer streams in word by word, with a source, a file it made, or a decision for the visitor;
 *   - visitors pick their own requests with the "Try it" buttons, and can press the buttons the agent offers
 *     (approve a leave request, send reminders), which the agent then carries out.
 * On first view it plays two requests by itself. Under reduced motion nothing animates and nothing plays by itself;
 * the buttons still work and answers appear at once. Without JavaScript the static conversation in the HTML shows.
 * Every text is set with textContent (never innerHTML). All data is illustrative.
 */
(function () {
  'use strict';
  var root = document.querySelector('[data-agent-demo]');
  if (!root) return;
  var log = root.querySelector('.agent__log');
  var input = root.querySelector('.agent__input');
  var send = root.querySelector('.agent__send');
  var chips = Array.prototype.slice.call(root.querySelectorAll('.agent__chip'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVG = 'http://www.w3.org/2000/svg';

  var SCENARIOS = {
    payroll: {
      prompt: 'How much did we spend on payroll last month?',
      steps: ['Reading the October payroll journal in NidusERP', 'Comparing it with September'],
      answer: 'October payroll was ৳18.4 lakh, posted to NidusERP on 31 October. That is 4% more than September, mostly overtime in Operations.',
      card: { type: 'source', text: 'Source · NidusERP journal JE-0312' }
    },
    breakdown: {
      prompt: 'Send me the breakdown by department.',
      steps: ['Grouping October payroll by department', 'Building the PDF report', 'Saving a copy to NidusERP documents', 'Emailing it to you'],
      answer: 'Done. The report is in your inbox, and a copy is saved in NidusERP.',
      card: { type: 'file', name: 'Payroll by department · October.pdf', meta: '3 pages · just now', bars: [['Operations', 46], ['Sales', 31], ['Office', 23]] }
    },
    leave: {
      prompt: 'Approve the leave requests waiting for me.',
      steps: ['Reading 3 requests in NidusTime', 'Checking each leave balance', 'Checking team cover'],
      answer: "I approved 2. One needs your call: Tanvir's request overlaps the payroll deadline.",
      card: {
        type: 'decision', title: "Tanvir A. · 2 days' leave", meta: '25–26 Nov · 9 days left',
        actions: [
          { label: 'Approve', primary: true, steps: ['Approving in NidusTime', 'Updating the team calendar'], reply: 'Approved. Tanvir and his supervisor have been told, and the team calendar is updated.' },
          { label: 'Decline', steps: ['Declining in NidusTime'], reply: 'Declined. I told Tanvir and suggested 27–28 Nov instead.' }
        ]
      }
    },
    late: {
      prompt: 'Who was late most often this week?',
      steps: ["Reading this week's punches in NidusTime"],
      answer: 'Three people were late twice or more. Shall I send them a friendly reminder?',
      card: {
        type: 'list', rows: [['Rafiq H.', '3 times'], ['Mitu S.', '2 times'], ['Jamil K.', '2 times']],
        actions: [{ label: 'Send reminders', primary: true, steps: ['Writing a short note from HR', 'Sending it in Nexa chat'], reply: 'Sent. Each of them got a short, friendly note from HR.' }]
      }
    }
  };

  var busy = false;
  var userActed = false;
  var timers = [];

  function wait(ms) {
    return new Promise(function (resolve) {
      timers.push(window.setTimeout(resolve, reduce ? 0 : ms));
    });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(paths, cls) {
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    paths.forEach(function (d) {
      var p = document.createElementNS(SVG, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }
  var BOT = ['M12 8V4H8', 'M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z', 'M2 14h2', 'M20 14h2', 'M15 13v2', 'M9 13v2'];
  var CHECK = ['M20 6 9 17l-5-5'];
  var FILE = ['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z', 'M14 2v4a2 2 0 0 0 2 2h4', 'M10 9H8', 'M16 13H8', 'M16 17H8'];
  var LINK = ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'];

  function scrollDown() {
    log.scrollTo({ top: log.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }
  /* Keep the log short so the card never grows: drop the oldest messages. */
  function trim() {
    while (log.children.length > 10) log.removeChild(log.firstElementChild);
  }
  function setBusy(on) {
    busy = on;
    log.setAttribute('aria-busy', on ? 'true' : 'false'); // screen readers announce each finished turn once
    chips.forEach(function (c) {
      c.setAttribute('aria-disabled', on ? 'true' : 'false');
    });
  }

  /* The visitor's side: type the request into the box, then send it. */
  function typeAndSend(text) {
    input.textContent = '';
    input.classList.add('is-typing');
    var i = 0;
    function step() {
      if (reduce) {
        input.textContent = text;
        return Promise.resolve();
      }
      if (i >= text.length) return Promise.resolve();
      input.textContent = text.slice(0, ++i);
      return wait(24).then(step);
    }
    return step()
      .then(function () {
        return wait(260);
      })
      .then(function () {
        send.classList.add('is-sending');
        input.textContent = '';
        input.classList.remove('is-typing');
        var me = el('p', 'bubble bubble--me agent__in', text);
        log.appendChild(me);
        trim();
        scrollDown();
        return wait(320);
      })
      .then(function () {
        send.classList.remove('is-sending');
      });
  }

  /* The agent's side: think (steps ticking off), then stream the answer, then show its card. */
  function agentTurn(steps, answer, card) {
    var msg = el('div', 'agent__msg agent__in');
    var av = el('span', 'agent__avatar');
    av.setAttribute('aria-hidden', 'true');
    av.appendChild(icon(BOT));
    var col = el('div', 'agent__col');
    msg.appendChild(av);
    msg.appendChild(col);
    var think = el('div', 'agent__think');
    var head = el('p', 'agent__think-head');
    head.appendChild(document.createTextNode('Thinking'));
    var dots = el('span', 'agent__dots');
    dots.setAttribute('aria-hidden', 'true');
    for (var d = 0; d < 3; d++) dots.appendChild(el('span'));
    head.appendChild(dots);
    think.appendChild(head);
    var list = el('ul', 'agent__steps');
    think.appendChild(list);
    col.appendChild(think);
    log.appendChild(msg);
    trim();
    scrollDown();

    var chain = wait(450);
    steps.forEach(function (s) {
      chain = chain.then(function () {
        var li = el('li', 'agent__step');
        li.appendChild(el('span', 'agent__spin'));
        li.appendChild(document.createTextNode(s));
        list.appendChild(li);
        scrollDown();
        return wait(620).then(function () {
          li.classList.add('is-done');
          li.replaceChild(icon(CHECK, 'agent__tick'), li.firstChild);
        });
      });
    });
    return chain
      .then(function () {
        think.classList.add('is-done');
        head.textContent = 'Checked ' + steps.length + (steps.length === 1 ? ' source' : ' steps');
        var bubble = el('p', 'bubble');
        col.appendChild(bubble);
        var words = answer.split(' ');
        var n = 0;
        function stream() {
          if (reduce) {
            bubble.textContent = answer;
            return Promise.resolve();
          }
          if (n >= words.length) return Promise.resolve();
          bubble.textContent = words.slice(0, ++n).join(' ');
          if (n % 4 === 0) scrollDown();
          return wait(38).then(stream);
        }
        return stream();
      })
      .then(function () {
        if (card) col.appendChild(buildCard(card));
        scrollDown();
        return wait(200);
      });
  }

  function buildCard(c) {
    var box = el('div', 'agent__card agent__in');
    if (c.type === 'source') {
      box.classList.add('agent__card--source');
      box.appendChild(icon(LINK));
      box.appendChild(el('span', null, c.text));
    } else if (c.type === 'file') {
      var top = el('div', 'agent__file');
      var fi = el('span', 'agent__file-icon');
      fi.appendChild(icon(FILE));
      top.appendChild(fi);
      var t = el('div');
      t.appendChild(el('p', 'agent__file-name', c.name));
      t.appendChild(el('p', 'agent__file-meta', c.meta));
      top.appendChild(t);
      box.appendChild(top);
      var bars = el('div', 'agent__bars');
      c.bars.forEach(function (b) {
        var row = el('div', 'agent__bar');
        row.appendChild(el('span', null, b[0]));
        var track = el('span', 'agent__bar-track');
        var fill = el('span', 'agent__bar-fill');
        fill.style.width = b[1] + '%';
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(el('b', null, b[1] + '%'));
        bars.appendChild(row);
      });
      box.appendChild(bars);
    } else if (c.type === 'decision' || c.type === 'list') {
      if (c.type === 'decision') {
        box.appendChild(el('p', 'agent__file-name', c.title));
        box.appendChild(el('p', 'agent__file-meta', c.meta));
      } else {
        var ul = el('ul', 'agent__rows');
        c.rows.forEach(function (r) {
          var li = el('li');
          li.appendChild(el('span', null, r[0]));
          li.appendChild(el('b', null, r[1]));
          ul.appendChild(li);
        });
        box.appendChild(ul);
      }
      var acts = el('div', 'agent__actions');
      c.actions.forEach(function (a) {
        var b = el('button', 'agent__act' + (a.primary ? ' agent__act--primary' : ''), a.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          if (busy || box.classList.contains('is-settled')) return;
          userActed = true;
          box.classList.add('is-settled');
          acts.querySelectorAll('button').forEach(function (x) {
            x.disabled = true;
          });
          b.classList.add('is-chosen');
          setBusy(true);
          agentTurn(a.steps, a.reply, null).then(function () {
            setBusy(false);
          });
        });
        acts.appendChild(b);
      });
      box.appendChild(acts);
    }
    return box;
  }

  function play(key) {
    var s = SCENARIOS[key];
    if (!s || busy) return Promise.resolve();
    setBusy(true);
    chips.forEach(function (c) {
      c.classList.toggle('is-current', c.getAttribute('data-scenario') === key);
    });
    return typeAndSend(s.prompt)
      .then(function () {
        return agentTurn(s.steps, s.answer, s.card);
      })
      .then(function () {
        setBusy(false);
      });
  }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      if (busy) return;
      userActed = true;
      play(c.getAttribute('data-scenario'));
    });
  });

  /* Start from an empty conversation (the static one is only for visitors without JavaScript). */
  log.textContent = '';
  setBusy(false);

  /* First view: play two requests by itself, unless the visitor starts one first. Never under reduced motion. */
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        wait(700)
          .then(function () {
            return userActed ? null : play('payroll');
          })
          .then(function () {
            return wait(900);
          })
          .then(function () {
            return userActed ? null : play('breakdown');
          });
      },
      { threshold: 0.4 }
    );
    io.observe(root);
  } else if (reduce) {
    /* Reduced motion: show one finished exchange so the card is never empty. */
    play('payroll');
  }
})();
