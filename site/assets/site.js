// Menu, tracking and forms. Loaded on every page, including Road to #1.
(() => {
  const dataLayer = (window.dataLayer = window.dataLayer || []);
  const push = (event, params = {}) => dataLayer.push({ event, page_path: location.pathname, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) });
  const $ = (sel, from = document) => from.querySelector(sel);
  const $$ = (sel, from = document) => [...from.querySelectorAll(sel)];

  // ---------------------------------------------------------------- Where the visitor came from
  const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid'];
  const read = (get) => { try { return JSON.parse(get()); } catch { return null; } };
  const store = (set) => { try { set(); } catch { /* storage is blocked, carry on */ } };
  let visit = read(() => sessionStorage.getItem('dhc_visit'));
  if (!visit) {
    const q = new URLSearchParams(location.search);
    const outside = document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : '';
    visit = { landing_page: location.pathname + location.search, referrer: outside };
    for (const k of UTM) if (q.get(k)) visit[k] = q.get(k).slice(0, 200);
    visit.landing_page = visit.landing_page.slice(0, 500);
    visit.referrer = visit.referrer.slice(0, 500);
    store(() => sessionStorage.setItem('dhc_visit', JSON.stringify(visit)));
  }
  const cookie = document.cookie.split('; ').find((c) => c.startsWith('dhc_first='));
  let first = cookie && read(() => decodeURIComponent(cookie.slice(10)));
  if (!first) {
    first = visit;
    store(() => { document.cookie = `dhc_first=${encodeURIComponent(JSON.stringify(first))}; Max-Age=${90 * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; });
  }
  // Use this visit if it came from somewhere we can name. Otherwise use the first visit in the last 90 days.
  const source = visit.referrer || UTM.some((k) => visit[k]) ? visit : first;
  const device = () => (matchMedia('(max-width: 639px)').matches ? 'mobile' : matchMedia('(max-width: 1023px)').matches ? 'tablet' : 'desktop');

  // ---------------------------------------------------------------- Clicks
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    const d = link.dataset;
    if (d.track) {
      const params = { location_id: d.locationId, inquiry_type: d.inquiryType };
      if (d.track === 'location_select') Object.assign(params, { location_name: d.locationName, source: 'store_card' });
      else params.cta_location = d.ctaLocation;
      if (d.track === 'order_online_click') params.outbound_url = link.href;
      push(d.track, params);
    } else if (/^https?:$/.test(link.protocol) && link.host !== location.host) push('outbound_link_click', { outbound_url: link.href });
  });

  // ---------------------------------------------------------------- Menu
  const button = $('.menu-button');
  const menu = $('#menu');
  if (button && menu) {
    const set = (open) => { menu.classList.toggle('open', open); button.setAttribute('aria-expanded', String(open)); };
    button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); button.focus(); } });
    document.addEventListener('click', (e) => { if (!e.target.closest('.site-top')) set(false); });
  }

  // ---------------------------------------------------------------- Family journey map on the home page
  const journey = $('[data-journey]');
  if (journey) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stops = $$('.stop', journey);
    const legs = $$('.leg', journey).map((g) => ({ g, line: $('.leg-line', g), head: $('.leg-head', g) }));
    const buttons = $$('button[data-text]', journey);
    let run = 0; // a new tap cancels whatever is still playing
    const draw = ({ g, line, head }, part) => {
      const length = line.getTotalLength();
      const tip = length * part;
      const a = line.getPointAtLength(Math.max(tip - 2, 0));
      const b = line.getPointAtLength(Math.max(tip, 2));
      g.style.visibility = part ? 'visible' : 'hidden';
      line.style.strokeDasharray = `${Math.max(tip - 14, 0)} ${length * 2}`;
      head.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const travel = (leg, ms, mine) => new Promise((done) => {
      const start = performance.now();
      const frame = (now) => {
        if (mine !== run) return done();
        const t = Math.min(Math.max((now - start) / ms, 0), 1);
        draw(leg, t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
        return t < 1 ? requestAnimationFrame(frame) : done();
      };
      requestAnimationFrame(frame);
    });
    const arrive = (n) => {
      stops[n].classList.add('on');
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
      $('.journey-text', journey).textContent = buttons[n].dataset.text;
    };
    // Everything before the stop is already drawn, then the arrow moves to it.
    const go = async (n, mine) => {
      stops.forEach((s, i) => s.classList.toggle('on', i < n));
      legs.forEach((leg, i) => draw(leg, i < n - 1 ? 1 : 0));
      if (n) { if (still) draw(legs[n - 1], 1); else await travel(legs[n - 1], n === 1 ? 1300 : 900, mine); }
      if (mine === run) arrive(n);
    };
    const play = async () => {
      const mine = ++run;
      for (let n = 0; n < stops.length && mine === run; n++) { await go(n, mine); await wait(600); }
    };
    buttons.forEach((b, n) => b.addEventListener('click', () => go(n, ++run)));
    $('[data-replay]', journey).addEventListener('click', play);
    if (still) $('[data-replay]', journey).hidden = true;
    else if ('IntersectionObserver' in window) {
      stops.forEach((s) => s.classList.remove('on'));
      legs.forEach((leg) => draw(leg, 0));
      const seen = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { seen.disconnect(); if (!run) play(); } }, { threshold: 0.5 });
      seen.observe($('svg', journey));
    }
  }

  // ---------------------------------------------------------------- Forms
  const form = $('form[data-form]');
  if (!form) return;
  const kind = form.dataset.form;
  const isPartner = kind === 'partner';
  const place = form.elements.location_id;
  const errorBox = $('.form-error', form);
  const submit = $('button[type="submit"]', form);
  const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  let key = newKey(); // the same key on a retry means it can never be saved twice
  let started = false;
  const type = () => form.elements.inquiry_type.value;
  const locationId = () => place.value;
  const locationName = () => place.selectedOptions[0]?.dataset.name;

  const pickType = (id, from) => {
    const fields = $(`.type-fields[data-type="${CSS.escape(id)}"]`, form);
    if (!fields) return;
    form.elements.inquiry_type.value = id;
    $$('input[name="type_choice"]', form).forEach((r) => { r.checked = r.value === id; });
    $$('.type-fields', form).forEach((f) => { f.hidden = f.disabled = f !== fields; });
    $$('.explainer', form).forEach((x) => { x.hidden = x.dataset.type !== id; });
    $('[data-field="name"] .label-text', form).textContent = fields.dataset.nameLabel;
    $('[data-field="organization"] .label-text', form).textContent = fields.dataset.orgLabel;
    $('#details').hidden = false;
    $('#type-error').hidden = true;
    push('partner_type_select', { inquiry_type: id, location_id: locationId(), source: from });
    if (id === 'catering') push('catering_click', { location_id: locationId(), cta_location: 'partner_hub' });
  };

  const q = new URLSearchParams(location.search);
  const wanted = (q.get('location') || '').toLowerCase();
  if ([...place.options].some((o) => o.value && o.value === wanted)) {
    place.value = wanted;
    if (isPartner) push('location_select', { location_id: wanted, location_name: locationName(), source: 'link' });
  }
  if (isPartner) {
    $$('input[name="type_choice"]', form).forEach((r) => r.addEventListener('change', () => pickType(r.value, 'form')));
    if (q.get('type')) pickType(q.get('type').toLowerCase().replaceAll('-', '_'), 'link');
    place.addEventListener('change', () => { if (place.value) push('location_select', { location_id: place.value, location_name: locationName(), source: 'partner_form' }); });
  }
  const begin = () => { if (isPartner && !started) { started = true; push('partner_form_start', { inquiry_type: type(), location_id: locationId() }); } };
  form.addEventListener('input', begin);
  form.addEventListener('change', begin);

  const say = (control, message) => {
    const note = document.getElementById(`${control.id}-error`);
    control.toggleAttribute('aria-invalid', false);
    if (message) control.setAttribute('aria-invalid', 'true');
    if (note) { note.textContent = message; note.hidden = !message; }
  };
  const problem = (c) => {
    const v = c.validity;
    if (v.valid && !(c.required && !c.value.trim())) return '';
    if (v.valueMissing || !c.value.trim()) return c.tagName === 'SELECT' ? 'Please choose one.' : v.badInput ? 'Please check this.' : 'Please fill this in.';
    if (v.typeMismatch) return c.type === 'email' ? 'Please enter a full email, like name@example.com.' : 'Please enter a full link, starting with https://.';
    return 'Please check this.';
  };
  const controls = () => $$('.field input, .field select, .field textarea', form).filter((c) => !c.matches(':disabled') && !c.closest('[hidden]'));
  form.addEventListener('focusout', (e) => { if (e.target.matches('.field input, .field select, .field textarea') && (e.target.value || e.target.getAttribute('aria-invalid'))) say(e.target, problem(e.target)); });

  const fail = (message, errorType) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
    errorBox.focus();
    if (isPartner) push('partner_form_error', { error_type: errorType, inquiry_type: type(), location_id: locationId() });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    const bad = controls().filter((c) => { const m = problem(c); say(c, m); return m; });
    if (isPartner && !type()) { const note = $('#type-error'); note.textContent = 'Please choose one.'; note.hidden = false; }
    if (bad.length) {
      if (isPartner) push('partner_form_error', { error_type: 'validation', inquiry_type: type(), location_id: locationId() });
      bad[0].focus();
      return;
    }
    if (isPartner && !type()) return;
    form.elements.page_url.value = location.href;
    form.elements.device_type.value = device();
    for (const k of ['landing_page', 'referrer', ...UTM]) form.elements[k].value = source[k] || '';
    const data = Object.fromEntries(new FormData(form));
    data.submission_key = key;
    const label = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Sending…';
    try {
      let res;
      try { res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); } catch { fail('We could not reach the server. Nothing you typed was lost. Please check your connection and try again.', 'network'); return; }
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.inquiry_id) {
        for (const [name, message] of Object.entries(out.fields || {})) { const c = controls().find((x) => x.name === name); if (c) say(c, message); }
        fail(out.error || 'Something went wrong on our end. Nothing you typed was lost. Please try again.', res.status === 400 ? 'validation' : 'server');
        window.turnstile?.reset?.();
        return;
      }
      if (isPartner) push('partner_form_submit', { inquiry_type: type(), location_id: locationId(), inquiry_id: out.inquiry_id });
      else push('contact_form_submit', { topic: form.elements.topic.value, location_id: locationId(), inquiry_id: out.inquiry_id });
      $('#thanks-text').textContent = isPartner ? `Your ${out.type_label} request for ${out.location_name} was received.` : 'Your message was received.';
      $('#thanks-id').textContent = out.inquiry_id;
      $('#thanks-test').hidden = !out.test;
      form.hidden = true;
      $('#thanks').hidden = false;
      $('#thanks').focus();
      $('#thanks').scrollIntoView({ block: 'center' });
      key = newKey();
    } finally { submit.disabled = false; submit.textContent = label; }
  });
})();
