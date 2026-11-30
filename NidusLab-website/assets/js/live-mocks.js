/* assets/js/live-mocks.js — the live product mocks on the NidusJob, NidusTime, NidusERP, AZKINC and NidusCampus pages.
 *
 * ROLE: each hero mock plays a short, real-looking moment of its product the first time it scrolls into view, and
 * lets the visitor do something in it (owner, 2026-11-19: "Yes, all five, including nidusTime" — the NidusAgent
 * chat, agent-demo.js, was the first):
 *   time   — punches arrive and the counts tick up; the visitor approves payroll or the waiting leave requests;
 *   erp    — a journal entry builds line by line and balances; the visitor posts it, then reverses it;
 *   azk    — a time is picked and booked; the visitor picks, books and reschedules;
 *   job    — Nijo finds matches and an application moves to interview; the visitor applies to any job;
 *   campus — progress fills and a module is completed; the visitor completes modules and submits a quiz.
 * Each figure's HTML is its finished state, which is what visitors without JavaScript see. Under reduced motion
 * nothing plays by itself and nothing animates; the buttons still work and answer at once. Heights never change, so
 * the hero never jumps. Text is set with textContent only. All figures are illustrative.
 */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function wait(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, reduce ? 0 : ms);
    });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(paths) {
    var s = document.createElementNS(SVGNS, 'svg');
    var attrs = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };
    Object.keys(attrs).forEach(function (k) {
      s.setAttribute(k, attrs[k]);
    });
    paths.forEach(function (d) {
      var p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }
  var CHECK = ['M20 6 9 17l-5-5'];

  /* Count a number shown in an element from one value to another (eased); instant under reduced motion. */
  function count(node, from, to, fmt, ms) {
    fmt = fmt || function (v) {
      return String(Math.round(v));
    };
    if (reduce) {
      node.textContent = fmt(to);
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      var start = performance.now();
      function tick(now) {
        var t = Math.min(1, (now - start) / (ms || 650));
        node.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - t, 3)));
        if (t < 1) window.requestAnimationFrame(tick);
        else resolve();
      }
      window.requestAnimationFrame(tick);
    });
  }
  /* Run fn once, the first time the figure is well in view. Returns false when nothing will play by itself. */
  function onFirstView(fig, fn) {
    if (reduce) return false;
    if (!('IntersectionObserver' in window)) {
      fn();
      return true;
    }
    var io = new IntersectionObserver(
      function (entries) {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        fn();
      },
      { threshold: 0.35 }
    );
    io.observe(fig);
    return true;
  }
  /* A stepper (Applied → Shortlisted → Interview …): fill the track up to step n and mark the steps. */
  function setSteps(list, doneUpTo, nowStep) {
    var rest = { 0: '83.34%', 1: '83.34%', 2: '50%', 3: '16.66%' };
    list.style.setProperty('--rest', rest[Math.max(doneUpTo, nowStep || 0)] || '83.34%');
    $$('.mstep', list).forEach(function (li) {
      var n = parseInt(li.getAttribute('data-step'), 10);
      var dot = $('.mstep__dot', li);
      li.classList.toggle('mstep--done', n <= doneUpTo);
      li.classList.toggle('mstep--now', n === nowStep);
      dot.textContent = '';
      if (n <= doneUpTo) dot.appendChild(icon(CHECK));
    });
  }
  function busyButton(btn, label) {
    btn.disabled = true;
    btn.classList.add('is-loading');
    setLabel(btn, label);
  }
  function setLabel(btn, label) {
    var span = $('span', btn);
    if (span) span.textContent = label;
    else btn.textContent = label;
  }

  var MODULES = {
    /* ── NidusTime: live punches; payroll and leave approvals ── */
    time: function (fig) {
      var TOTAL = 16;
      var st = { present: 11, late: 1, leave: 1, absent: 3 };
      var BEFORE = { present: 9, late: 1, leave: 0, absent: 4 }; // yesterday, for the change chips
      var feed = $('[data-tfeed]', fig);
      var FACE = ['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M8 14s1.5 2 4 2 4-2 4-2', 'M9 9h.01', 'M15 9h.01'];
      var CARD = ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M2 10h20'];
      var PIN = ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', 'M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'];
      var ARRIVALS = [['SR', 'Sabbir R.', FACE, 'Face · Main gate', '09:14'], ['LT', 'Lamia T.', CARD, 'Card · Floor 2', '09:17'], ['IC', 'Imran C.', PIN, 'Phone GPS · Client site', '09:21']];

      function delta(key) {
        var d = st[key] - BEFORE[key];
        var chip = $('[data-td="' + key + '"]', fig);
        chip.textContent = d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '0';
        var good = key === 'present' ? d > 0 : key === 'absent' ? d < 0 : false;
        chip.classList.toggle('mtile__delta--up', good);
      }
      function render(prev) {
        ['present', 'late', 'leave', 'absent'].forEach(function (k) {
          var num = $('[data-t="' + k + '"]', fig);
          if (prev[k] !== st[k]) count(num, prev[k], st[k], null, 500);
          $('[data-tl="' + k + '"]', fig).textContent = st[k];
          $('[data-seg="' + k + '"]', fig).style.setProperty('--w', ((st[k] / TOTAL) * 100).toFixed(2) + '%');
          delta(k);
        });
        $('[data-tin]', fig).textContent = TOTAL - st.absent + ' of ' + TOTAL + ' in';
      }
      function arrive(a) {
        var prev = { present: st.present, late: st.late, leave: st.leave, absent: st.absent };
        st.present += 1;
        st.absent -= 1;
        var li = el('li', 'mfeed__row lm-new');
        var av = el('span', 'mfeed__avatar', a[0]);
        av.setAttribute('aria-hidden', 'true');
        li.appendChild(av);
        li.appendChild(el('span', 'mfeed__name', a[1]));
        var via = el('span', 'mfeed__via');
        via.appendChild(icon(a[2]));
        via.appendChild(document.createTextNode(a[3]));
        li.appendChild(via);
        li.appendChild(el('time', 'mfeed__time', a[4]));
        feed.insertBefore(li, feed.firstElementChild);
        if (feed.children.length > 3) feed.removeChild(feed.lastElementChild);
        render(prev);
      }
      onFirstView(fig, function () {
        var chain = Promise.resolve();
        ARRIVALS.forEach(function (a) {
          chain = chain.then(function () {
            return wait(1800);
          }).then(function () {
            arrive(a);
          });
        });
      });

      var leave = $('[data-tact="leave"]', fig);
      leave.addEventListener('click', function () {
        if (leave.disabled) return;
        busyButton(leave, 'Approving…');
        wait(800).then(function () {
          leave.classList.remove('is-loading');
          leave.classList.add('is-done');
          leave.replaceChild(icon(CHECK), leave.firstElementChild);
          setLabel(leave, '3 leave requests approved');
        });
      });
      var pay = $('[data-tact="payroll"]', fig);
      var steps = $('[data-tsteps]', fig);
      var pct = $('[data-tpct]', fig);
      var pctFmt = function (v) {
        return Math.round(v) + '%';
      };
      pay.addEventListener('click', function () {
        if (pay.disabled) return;
        busyButton(pay, 'Approving payroll…');
        wait(700)
          .then(function () {
            setSteps(steps, 2, 3);
            setLabel(pay, 'Sending payslips…');
            return count(pct, 70, 90, pctFmt);
          })
          .then(function () {
            return wait(1000);
          })
          .then(function () {
            setSteps(steps, 3, 0);
            pay.classList.remove('is-loading');
            pay.classList.add('is-done');
            setLabel(pay, 'Payslips sent to 16 people');
            return count(pct, 90, 100, pctFmt);
          });
      });
    },

    /* ── NidusERP: build, balance, post, reverse ── */
    erp: function (fig) {
      var lines = $$('[data-erp-line]', fig);
      var badge = $('[data-erp-badge]', fig);
      var eq = $('[data-erp-eq]', fig);
      var total = { dr: $('[data-erp-total="dr"]', fig), cr: $('[data-erp-total="cr"]', fig) };
      var btn = $('[data-erp-act]', fig);
      var note = $('[data-erp-note]', fig);
      var phase = 'draft';
      var fmt = function (v) {
        return '৳' + Math.round(v).toLocaleString('en-US');
      };
      function setBadge(text, muted) {
        badge.textContent = text;
        badge.classList.toggle('mock__badge--muted', !!muted);
      }
      function balancedState() {
        phase = 'balanced';
        eq.textContent = '=';
        eq.classList.remove('is-off');
        setBadge('✓ Balanced', false);
        btn.disabled = false;
        btn.textContent = 'Post entry';
        note.textContent = 'Balanced: debits equal credits, so it can post.';
      }
      function rewind() {
        phase = 'draft';
        lines.forEach(function (l) {
          l.classList.add('is-pending');
          l.classList.remove('lm-new');
        });
        total.dr.textContent = fmt(0);
        total.cr.textContent = fmt(0);
        eq.textContent = '≠';
        eq.classList.add('is-off');
        setBadge('Draft', true);
        btn.disabled = true;
        btn.textContent = 'Post entry';
        note.textContent = 'Adding lines…';
      }
      function build() {
        var sums = { dr: 0, cr: 0 };
        var chain = Promise.resolve();
        lines.forEach(function (l) {
          chain = chain
            .then(function () {
              return wait(750);
            })
            .then(function () {
              var side = l.getAttribute('data-erp-line');
              var from = sums[side];
              sums[side] += parseInt(l.getAttribute('data-amount'), 10);
              l.classList.remove('is-pending');
              l.classList.add('lm-new');
              return count(total[side], from, sums[side], fmt, 600);
            })
            .then(function () {
              var even = sums.dr === sums.cr;
              eq.textContent = even ? '=' : '≠';
              eq.classList.toggle('is-off', !even);
              if (!even) note.textContent = 'Not balanced yet: debits ' + fmt(sums.dr) + ', credits ' + fmt(sums.cr) + '.';
            });
        });
        return chain.then(function () {
          return wait(300);
        }).then(balancedState);
      }
      btn.addEventListener('click', function () {
        if (phase === 'balanced') {
          phase = 'posted';
          setBadge('✓ Balanced · Posted', false);
          btn.textContent = 'Reverse entry';
          note.textContent = 'Posted to the ledger. A posted entry is never edited.';
        } else if (phase === 'posted') {
          phase = 'reversed';
          setBadge('Reversed by JE-0043', true);
          btn.textContent = 'Start again';
          note.textContent = 'JE-0043 reverses it: the same lines with debit and credit swapped.';
        } else if (phase === 'reversed') {
          rewind();
          build();
        }
      });
      if (reduce) balancedState();
      else {
        rewind();
        onFirstView(fig, build);
      }
    },

    /* ── AZKINC: pick, book, reschedule ── */
    azk: function (fig) {
      var slots = $$('.azk-slot', fig);
      var btn = $('[data-azk-act]', fig);
      var note = $('[data-azk-note]', fig);
      var when = $('[data-azk-when]', fig);
      var panes = $$('[data-azk-pane]', fig);
      var picked = null;
      var booked = false;
      var busy = false;
      function show(name) {
        panes.forEach(function (p) {
          p.classList.toggle('is-on', p.getAttribute('data-azk-pane') === name);
        });
      }
      function pick(slot) {
        if (busy || booked) return;
        picked = slot;
        slots.forEach(function (s) {
          s.setAttribute('aria-pressed', s === slot ? 'true' : 'false');
        });
        btn.disabled = false;
        note.textContent = slot.textContent + ' selected. Book when you are ready.';
      }
      function book() {
        if (!picked || busy) return Promise.resolve();
        busy = true;
        btn.disabled = true;
        btn.classList.add('is-loading');
        btn.textContent = 'Securing payment…';
        note.textContent = 'Your payment is held safely until the session.';
        return wait(1200).then(function () {
          when.textContent = picked.textContent;
          show('done');
          booked = true;
          busy = false;
          btn.disabled = false;
          btn.classList.remove('is-loading');
          btn.textContent = 'Reschedule';
          note.textContent = 'Booked. You can reschedule up to 24 hours before.';
        });
      }
      function reset() {
        booked = false;
        picked = null;
        slots.forEach(function (s) {
          s.setAttribute('aria-pressed', 'false');
        });
        show('info');
        btn.textContent = 'Book session';
        btn.disabled = true;
        note.textContent = 'Pick a time to book.';
      }
      slots.forEach(function (s) {
        s.addEventListener('click', function () {
          pick(s);
        });
      });
      btn.addEventListener('click', function () {
        if (booked) reset();
        else book();
      });
      reset();
      onFirstView(fig, function () {
        wait(900)
          .then(function () {
            if (!picked && !booked) pick(slots[1]);
            return wait(1000);
          })
          .then(function () {
            if (picked && !booked) return book();
          });
      });
    },

    /* ── NidusJob: Nijo matches jobs; apply → shortlisted → interview ── */
    job: function (fig) {
      var rows = $$('.job', fig);
      var say = $('[data-job-say]', fig);
      var forEl = $('[data-job-for]', fig);
      var whenEl = $('[data-job-when]', fig);
      var list = $('[data-job-steps]', fig);
      var busy = false;
      function meter(row) {
        return $('.mock__meter > span', row);
      }
      function resetTrack(title) {
        forEl.textContent = title;
        whenEl.textContent = '—'; // a placeholder, so the row keeps its height until the time is known
        setSteps(list, 0, 0);
      }
      function apply(i) {
        if (busy) return Promise.resolve();
        busy = true;
        var row = rows[i];
        var title = $('.job__title', row).textContent;
        var company = $('.job__co', row).textContent.split(' · ')[0];
        var b = $('.job__apply', row);
        b.disabled = true;
        b.textContent = 'Applied';
        b.classList.add('is-done');
        resetTrack(title);
        say.textContent = 'Sending your profile to ' + company + '…';
        return wait(600)
          .then(function () {
            setSteps(list, 1, 2);
            say.textContent = 'Applied. ' + company + ' is reviewing your profile.';
            return wait(1100);
          })
          .then(function () {
            setSteps(list, 2, 3);
            say.textContent = 'Shortlisted. Booking a time that suits you…';
            return wait(1000);
          })
          .then(function () {
            whenEl.textContent = 'Thu 11:00';
            say.textContent = 'Interview booked for Thursday, 11:00. Tip: read their product page first.';
            busy = false;
          });
      }
      function rewind() {
        busy = true;
        rows.forEach(function (r) {
          r.classList.add('is-pending');
          meter(r).style.width = '0%';
          $('.job__pct', r).textContent = '0%';
        });
        resetTrack('No application yet');
        forEl.textContent = 'none yet';
        say.textContent = 'Matching your profile';
        say.classList.add('is-thinking');
      }
      function scan() {
        var chain = wait(900);
        rows.forEach(function (r) {
          chain = chain
            .then(function () {
              r.classList.remove('is-pending');
              r.classList.add('lm-new');
              var p = parseInt($('.job__pct', r).getAttribute('data-pct'), 10);
              meter(r).style.width = p + '%';
              return count($('.job__pct', r), 0, p, function (v) {
                return Math.round(v) + '%';
              }, 700);
            })
            .then(function () {
              return wait(250);
            });
        });
        return chain.then(function () {
          say.classList.remove('is-thinking');
          say.textContent = 'Here are your best matches today.';
          busy = false;
        });
      }
      rows.forEach(function (r, i) {
        $('.job__apply', r).addEventListener('click', function () {
          apply(i);
        });
      });
      if (reduce) {
        resetTrack('none yet');
        say.textContent = 'Here are your best matches today.';
      } else {
        rewind();
        if (!onFirstView(fig, function () {
          scan()
            .then(function () {
              return wait(900);
            })
            .then(function () {
              return apply(0);
            });
        })) scan();
      }
    },

    /* ── NidusCampus: progress, a completed module, a graded quiz ── */
    campus: function (fig) {
      var done = 8;
      var TOTAL = 12;
      var quizDone = false;
      var busy = false;
      var doneEl = $('[data-cmp-done]', fig);
      var pcts = [$('[data-cmp-pct="0"]', fig), $('[data-cmp-pct="1"]', fig)];
      var meters = [$('[data-cmp-meter="0"]', fig), $('[data-cmp-meter="1"]', fig)];
      var grade = $('[data-cmp-grade]', fig);
      var gpa = $('[data-cmp-gpa]', fig);
      var note = $('[data-cmp-note]', fig);
      var lessonBtn = $('[data-cmp-act="lesson"]', fig);
      var quizBtn = $('[data-cmp-act="quiz"]', fig);
      var pctFmt = function (v) {
        return Math.round(v) + '%';
      };
      function fill(i, from, to) {
        meters[i].style.width = to + '%';
        return count(pcts[i], from, to, pctFmt, 800);
      }
      function lesson() {
        if (busy || done >= TOTAL) return Promise.resolve();
        busy = true;
        lessonBtn.disabled = true;
        lessonBtn.textContent = 'Saving…';
        return wait(650).then(function () {
          var from = Math.round((done / TOTAL) * 100);
          done += 1;
          doneEl.textContent = done;
          fill(0, from, Math.round((done / TOTAL) * 100));
          busy = false;
          if (done >= TOTAL) {
            lessonBtn.textContent = 'Course complete';
            note.textContent = 'Fundamentals complete. Your certificate is ready.';
          } else {
            lessonBtn.disabled = false;
            lessonBtn.textContent = 'Complete module ' + (done + 1);
            note.textContent = 'Module ' + done + ' complete ✓  ' + (TOTAL - done) + ' to go.';
          }
        });
      }
      function quiz() {
        if (busy || quizDone) return;
        busy = true;
        quizDone = true;
        quizBtn.disabled = true;
        quizBtn.classList.add('is-loading');
        quizBtn.textContent = 'Grading…';
        note.textContent = 'Grading 10 answers…';
        wait(1300).then(function () {
          grade.textContent = 'A';
          count(gpa, 3.6, 3.7, function (v) {
            return v.toFixed(1);
          }, 700);
          quizBtn.classList.remove('is-loading');
          quizBtn.textContent = 'Quiz submitted';
          note.textContent = 'Quiz 4: 9 of 10 correct, grade A. Your GPA is now 3.7.';
          busy = false;
        });
      }
      lessonBtn.addEventListener('click', lesson);
      quizBtn.addEventListener('click', quiz);
      if (!reduce) {
        meters.forEach(function (m) {
          m.style.width = '0%';
        });
        pcts.forEach(function (p) {
          p.textContent = '0%';
        });
        onFirstView(fig, function () {
          wait(500)
            .then(function () {
              fill(0, 0, 67);
              return fill(1, 0, 50);
            })
            .then(function () {
              return wait(1200);
            })
            .then(lesson);
        });
      }
    }
  };

  $$('[data-live]').forEach(function (fig) {
    var run = MODULES[fig.getAttribute('data-live')];
    if (run) run(fig);
  });
})();
