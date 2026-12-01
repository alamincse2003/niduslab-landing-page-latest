/* assets/js/forms.js
 *
 * ROLE: the contact form — five intents (book a demo · get a quote · support · partnership · careers),
 * client-side validation with clear inline errors, a honeypot, an aria-live status line, and URL
 * pre-filling (contact.html?intent=quote&product=nidustime). Field names follow the JSON contract in
 * docs/05-lead-api-contract.md (and the old niduslab.com forms where the meaning is the same).
 *
 * Proposed-site behaviour (owner, gate Q11: "Nowhere"): a valid form shows the success state WITHOUT any network
 * call. If NIDUS_DATA.formEndpoint is ever set, the same JSON is POSTed there instead.
 */
(function () {
  'use strict';
  var N = (window.Nidus = window.Nidus || {});
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE = /^[+()\-\s\d]{6,32}$/;

  /* Show only the fields that belong to the chosen intent (data-intents="demo quote"). */
  function applyIntent(form) {
    var intent = (form.querySelector('input[name="intent"]:checked') || {}).value || 'demo';
    N.$$('[data-intents]', form).forEach(function (f) {
      var on = f.getAttribute('data-intents').split(' ').indexOf(intent) !== -1;
      f.hidden = !on;
      N.$$('input, select, textarea', f).forEach(function (i) {
        i.disabled = !on;
      });
    });
    var title = form.querySelector('[data-submit-label]');
    var labels = { demo: 'Book my demo', quote: 'Request my free quote', support: 'Send to support', partnership: 'Send partnership request', careers: 'Send my message' };
    if (title) title.textContent = labels[intent] || 'Send';
    /* The message box suggests what to write for this request (owner, 2026-12-01: placeholders). */
    var hints = {
      demo: 'For example: which product you want to see, how many people will use it, and what matters most to you.',
      quote: 'For example: what the software should do, who will use it, and any deadline or budget you have in mind.',
      support: 'For example: which product, what happened, and what you expected to happen.',
      partnership: 'For example: who you are, what you offer, and how you would like to work together.',
      careers: 'For example: the role you are interested in, and a link to your CV or portfolio.'
    };
    var msg = form.elements.requirements;
    if (msg && hints[intent]) msg.placeholder = hints[intent];
    return intent;
  }

  /* Mark one field invalid (or valid) with a sentence that says how to fix it. */
  function setError(field, msg) {
    var wrap = field.closest('.field');
    if (!wrap) return;
    var out = wrap.querySelector('.field__error');
    wrap.classList.toggle('has-error', !!msg);
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (out) out.textContent = msg || '';
  }

  /* Validate every enabled field; returns the first invalid field (or null). */
  function validate(form, intent) {
    var first = null;
    function check(name, test, msg) {
      var f = form.elements[name];
      if (!f || f.disabled) return;
      var ok = test(f);
      setError(f, ok ? '' : msg);
      if (!ok && !first) first = f;
    }
    check('full_name', function (f) { return f.value.trim().length >= 2; }, 'Enter your full name.');
    check('email', function (f) { return EMAIL.test(f.value.trim()); }, 'Enter an email address like name@company.com.');
    check('phone_number', function (f) {
      var v = f.value.trim();
      return intent === 'demo' || intent === 'quote' ? PHONE.test(v) : v === '' || PHONE.test(v);
    }, 'Enter a phone number with digits only, for example +880 1712 345678.');
    check('product', function (f) { return f.value !== ''; }, 'Choose a product.');
    var sol = form.querySelectorAll('input[name="solution_type"]:not(:disabled)');
    if (sol.length) {
      var any = Array.prototype.some.call(sol, function (c) { return c.checked; });
      var group = form.querySelector('[data-group="solution_type"]');
      if (group) {
        group.classList.toggle('has-error', !any);
        var err = group.querySelector('.field__error');
        if (err) err.textContent = any ? '' : 'Choose at least one type of work.';
      }
      if (!any && !first) first = sol[0];
    }
    check('requirements', function (f) {
      var n = f.value.trim().length;
      return n >= 10 && n <= 1000;
    }, 'Tell us a little more: between 10 and 1,000 characters.');
    check('consent', function (f) { return f.checked; }, 'Please accept the privacy policy so we can reply.');
    return first;
  }

  /* Collect the JSON payload exactly as specified in docs/05-lead-api-contract.md. */
  function payload(form, intent) {
    var get = function (n) {
      var f = form.elements[n];
      return f && !f.disabled ? f.value.trim() : '';
    };
    return {
      intent: intent,
      full_name: get('full_name'),
      email: get('email'),
      phone_number: get('phone_number'),
      preferred_channel: get('preferred_channel'),
      company_name: get('company_name'),
      country: get('country'),
      product: get('product'),
      solution_type: N.$$('input[name="solution_type"]:checked:not(:disabled)', form).map(function (c) { return c.value; }),
      timeline: get('timeline'),
      requirements: get('requirements'),
      nda_requested: !!(form.elements.nda_requested && form.elements.nda_requested.checked),
      consent: !!(form.elements.consent && form.elements.consent.checked),
      source_page: window.location.pathname.split('/').pop() || 'contact.html',
      website: get('website')
    };
  }

  /* Swap the form for the success message and move focus to it. */
  function success(form, intent) {
    var ok = document.getElementById(form.getAttribute('data-success'));
    if (!ok) return;
    var msg = ok.querySelector('[data-success-text]');
    var texts = {
      demo: 'Thank you. We will contact you within 24 hours to book your demo.',
      quote: 'Thank you. We will reply within 24 hours with questions or a first plan for your project.',
      support: 'Thank you. Our support team will reply within 24 hours.',
      partnership: 'Thank you. We will reply within 24 hours.',
      careers: 'Thank you. Our team will reply within 24 hours.'
    };
    if (msg) msg.textContent = texts[intent];
    form.hidden = true;
    ok.hidden = false;
    ok.setAttribute('tabindex', '-1');
    ok.focus();
  }

  N.forms = {
    init: function () {
      N.$$('form[data-lead-form]').forEach(function (form) {
        var status = form.querySelector('[data-form-status]');
        var params = new URLSearchParams(window.location.search);

        /* Pre-fill from the link that brought the visitor here. */
        var wanted = params.get('intent');
        if (wanted) {
          var r = form.querySelector('input[name="intent"][value="' + wanted.replace(/[^a-z]/g, '') + '"]');
          if (r) r.checked = true;
        }
        var prod = params.get('product');
        if (prod && form.elements.product) {
          var opt = form.elements.product.querySelector('option[value="' + prod.replace(/[^a-z-]/g, '') + '"]');
          if (opt) form.elements.product.value = opt.value;
        }
        if (params.get('notify') === '1' && form.elements.requirements && !form.elements.requirements.value) {
          form.elements.requirements.value = 'Please tell me when this product launches.';
        }
        applyIntent(form);
        N.$$('input[name="intent"]', form).forEach(function (r) {
          r.addEventListener('change', function () {
            applyIntent(form);
            if (status) status.textContent = '';
          });
        });

        /* A live count under the message box ("120 / 1,000"), when the page has one. */
        var counter = form.querySelector('[data-count-for]');
        var counted = counter && form.elements[counter.getAttribute('data-count-for')];
        if (counted) {
          var max = Number(counted.getAttribute('maxlength')) || 1000;
          var showCount = function () {
            var n = counted.value.length;
            counter.textContent = n.toLocaleString('en-US') + ' / ' + max.toLocaleString('en-US');
            counter.classList.toggle('is-near', n > max * 0.9);
          };
          counted.addEventListener('input', showCount);
          showCount();
        }

        /* Clear a field's error as soon as it is corrected. */
        form.addEventListener('input', function (e) {
          var wrap = e.target.closest('.has-error');
          if (wrap) {
            wrap.classList.remove('has-error');
            e.target.setAttribute('aria-invalid', 'false');
          }
        });

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var intent = applyIntent(form);
          var bad = validate(form, intent);
          if (bad) {
            if (status) status.textContent = 'Some fields need attention. Please check the messages below each field.';
            bad.focus();
            return;
          }
          var data = payload(form, intent);
          /* Honeypot filled → silently "succeed" without sending anything (never tell a bot it failed). */
          if (data.website) {
            success(form, intent);
            return;
          }
          var endpoint = window.NIDUS_DATA && window.NIDUS_DATA.formEndpoint;
          if (!endpoint || window.location.protocol === 'file:') {
            success(form, intent);
            return;
          }
          if (status) status.textContent = 'Sending…';
          fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (res) {
              if (res.ok) return success(form, intent);
              if (status) status.textContent = 'We could not send your message. Please email info@niduslab.com.';
            })
            .catch(function () {
              if (status) status.textContent = 'We could not send your message. Please email info@niduslab.com.';
            });
        });
      });
    }
  };
})();
