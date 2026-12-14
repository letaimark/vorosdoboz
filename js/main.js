(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero entrance (once, after first paint) ---------- */
  const startHero = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-loaded')));
  const heroImg = document.querySelector('.hero-media img');
  if (heroImg && !heroImg.complete) {
    // Don't wait forever on a slow image: the copy must never stay hidden.
    let started = false;
    const go = () => { if (!started) { started = true; startHero(); } };
    heroImg.addEventListener('load', go, { once: true });
    heroImg.addEventListener('error', go, { once: true });
    setTimeout(go, 600);
  } else {
    startHero();
  }

  /* ---------- Header: solid after leaving the hero top ---------- */
  const header = document.querySelector('[data-header]');
  const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Active nav link ---------- */
  const navLinks = [...document.querySelectorAll('.main-nav a')];
  const sections = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => navObserver.observe(s));

  /* ---------- Scroll reveals (once) ---------- */
  const revealTargets = document.querySelectorAll('[data-reveal], [data-stagger], [data-process], .newsletter');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('in-view');
      revealObserver.unobserve(el);
      if (el.hasAttribute('data-stagger')) {
        // Once the entrance has played, give hover its fast transitions back.
        setTimeout(() => el.classList.add('settled'), 1100);
      }
      if (el.hasAttribute('data-process')) lightSteps(el);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  revealTargets.forEach(el => revealObserver.observe(el));
  if (!root.classList.contains('js')) document.querySelectorAll('[data-process]').forEach(lightSteps);

  function lightSteps(track) {
    const steps = track.querySelectorAll('.step');
    // No reveal animation (reduced motion, or a window too tall to scroll):
    // end in the same lit state straight away.
    const instant = reduceMotion || !root.classList.contains('js');
    const delays = instant ? [0, 0, 0, 0] : [350, 820, 1300, 1760];
    steps.forEach((step, i) => setTimeout(() => step.classList.add('is-lit'), delays[i] ?? 0));
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll('[data-accordion]').forEach(acc => {
    acc.addEventListener('click', e => {
      const btn = e.target.closest('.acc-btn');
      if (!btn) return;
      const item = btn.closest('.acc-item');
      const willOpen = !item.classList.contains('is-open');
      acc.querySelectorAll('.acc-item.is-open').forEach(open => {
        if (open !== item) {
          open.classList.remove('is-open');
          open.querySelector('.acc-btn').setAttribute('aria-expanded', 'false');
        }
      });
      item.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });
  });

  /* ---------- Form helpers ---------- */
  function validate(form) {
    let firstInvalid = null;
    form.querySelectorAll('[required]').forEach(input => {
      const field = input.closest('.field');
      const ok = input.checkValidity() && input.value.trim() !== '';
      if (field) field.classList.toggle('has-error', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      const err = field && field.querySelector('.field-error');
      if (err) {
        if (!err.id) err.id = input.id + '-err';
        input.setAttribute('aria-describedby', err.id);
      }
      if (!ok && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  function clearOnInput(form) {
    form.addEventListener('input', e => {
      const field = e.target.closest('.field');
      if (field && field.classList.contains('has-error') && e.target.value.trim() !== '') {
        field.classList.remove('has-error');
        e.target.setAttribute('aria-invalid', 'false');
      }
    });
    form.addEventListener('change', e => form.dispatchEvent(new Event('input', { bubbles: true })) && e);
  }

  function busy(btn, on, label) {
    const lbl = btn.querySelector('.btn-label');
    btn.classList.toggle('is-busy', on);
    btn.disabled = on;
    if (label && lbl) lbl.textContent = label;
  }

  const fakeSend = () => new Promise(r => setTimeout(r, reduceMotion ? 300 : 900));

  /* ---------- Quote form ---------- */
  const quoteCard = document.querySelector('[data-quote]');
  const quoteForm = document.querySelector('[data-quote-form]');
  if (quoteForm) {
    const dateInput = quoteForm.querySelector('input[type="date"]');
    if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
    clearOnInput(quoteForm);

    const body = quoteCard.querySelector('[data-quote-body]');
    const success = quoteCard.querySelector('[data-quote-success]');

    const swap = (from, to) => {
      quoteCard.classList.add('is-swapping');
      setTimeout(() => {
        from.hidden = true;
        to.hidden = false;
        requestAnimationFrame(() => quoteCard.classList.remove('is-swapping'));
        const focusTarget = to.querySelector('h2, input');
        if (focusTarget) { focusTarget.setAttribute('tabindex', '-1'); focusTarget.focus({ preventScroll: true }); }
      }, reduceMotion ? 0 : 260);
    };

    quoteForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!validate(quoteForm)) return;
      const btn = quoteForm.querySelector('button[type="submit"]');
      busy(btn, true, 'Küldés…');
      await fakeSend();
      busy(btn, false, 'Ajánlatot kérek');
      swap(body, success);
    });

    quoteCard.querySelector('[data-quote-reset]').addEventListener('click', () => {
      quoteForm.reset();
      swap(success, body);
    });
  }

  /* ---------- Newsletter ---------- */
  const nlForm = document.querySelector('[data-nl-form]');
  if (nlForm) {
    const msg = document.querySelector('[data-nl-msg]');
    const input = nlForm.querySelector('input');
    input.addEventListener('input', () => nlForm.classList.remove('has-error'));
    nlForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!input.checkValidity() || !input.value.trim()) {
        nlForm.classList.add('has-error');
        msg.textContent = 'Adjon meg egy érvényes e-mail-címet, pl. nev@pelda.hu.';
        input.focus();
        return;
      }
      const btn = nlForm.querySelector('button');
      busy(btn, true);
      await fakeSend();
      busy(btn, false);
      nlForm.reset();
      msg.textContent = 'Köszönjük! Feliratkozott a hírlevélre. (Bemutató: nem lett elküldve.)';
    });
  }

  /* ---------- Footer contact form ---------- */
  const contactForm = document.querySelector('[data-contact-form]');
  if (contactForm) {
    clearOnInput(contactForm);
    const msg = document.querySelector('[data-contact-msg]');
    contactForm.addEventListener('submit', async e => {
      e.preventDefault();
      msg.textContent = '';
      if (!validate(contactForm)) return;
      const btn = contactForm.querySelector('button[type="submit"]');
      busy(btn, true, 'Küldés…');
      await fakeSend();
      busy(btn, false, 'Üzenet küldése');
      contactForm.reset();
      msg.textContent = 'Köszönjük az üzenetet, egy munkanapon belül válaszolunk. (Bemutató: nem lett elküldve.)';
    });
  }
})();
