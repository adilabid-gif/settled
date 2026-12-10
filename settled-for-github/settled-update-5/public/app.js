/* Settled — front end. One guided flow: Start → What I owe → Already given → Giving cart → When to give → Done.
 * Vanilla JS, no build step. Everything the person enters stays in this browser (localStorage). */
(function () {
  const R = window.SettledRules;
  const P = window.SettledPlanner;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const fmt = (n) => R.fmt(n);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => {
    const n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const r2 = (n) => Math.round(n * 100) / 100;

  const STORE_KEY = 'settled.v2';
  const SETTINGS_VERSION = '2026-12-10';
  const TYPES = ['zakat', 'fitr', 'fidya', 'kaffarah'];
  const LABEL = { zakat: 'Zakat', fitr: 'Zakat al-Fitr', fidya: 'Fidya', kaffarah: 'Kaffarah', sadaqah: 'Sadaqah' };
  const STEPS = ['start', 'owe', 'given', 'cart', 'schedule', 'done'];
  const SETTINGS = {
    school: 'unsure', goldPerGram: '120.11', silverPerGram: '1.43', fitrPerPerson: '10', fidyaPerDay: '15',
    nisabBasis: 'silver', ramadanStart: '2027-02-08', eidDate: '2027-03-10',
  };
  const DEFAULTS = {
    settings: Object.assign({}, SETTINGS),
    settingsVersion: SETTINGS_VERSION,
    touched: {},
    applies: { wealth: '', fasts: '' },
    zakat: {
      cash: '', owedToYou: '', crypto: '', businessStock: '', silverGrams: '', shares: '', sharesMethod: 'full',
      retirement: '', retirementPenaltyPct: '30', retirementMethod: 'accessible', debtsDueNow: '', hawlNotYet: false,
      jewelleryRule: 'school', goldItems: [],
    },
    fitr: { people: 1 },
    fasts: { groups: [], cannotFast60: false, madeUp: 0, kaffarahDone: 0 },
    payments: [],
    cart: [],
    prefs: { text: '', causes: [], countries: [] },
    schedule: { mode: 'nights' },
  };

  // ---------- state ----------
  let state = load();
  function load() {
    let s = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) s = deepMerge(s, JSON.parse(raw));
    } catch (e) { /* storage unavailable: run in memory */ }
    // New default prices and amounts reach people who haven't changed them themselves.
    if (s.settingsVersion !== SETTINGS_VERSION) {
      Object.keys(SETTINGS).forEach((k) => { if (!s.touched[k]) s.settings[k] = SETTINGS[k]; });
      s.settingsVersion = SETTINGS_VERSION;
    }
    return s;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function deepMerge(a, b) {
    Object.keys(b || {}).forEach((k) => {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deepMerge(a[k], b[k]);
      else a[k] = b[k];
    });
    return a;
  }
  function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), state); }
  function setPath(path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((o, k) => (o[k] = o[k] || {}), state)[last] = value;
    if (keys[0] === 'settings') state.touched[last] = true;
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- numbers ----------
  const prices = () => ({ goldPerGram: state.settings.goldPerGram, silverPerGram: state.settings.silverPerGram });
  function zakatResult() {
    const z = state.zakat;
    return R.calculateZakat({
      prices: prices(), school: state.settings.school, nisabBasis: state.settings.nisabBasis,
      cash: z.cash, owedToYou: z.owedToYou, crypto: z.crypto, businessStock: z.businessStock,
      goldItems: z.goldItems, silverGrams: z.silverGrams, jewelleryRule: z.jewelleryRule,
      shares: z.shares, sharesMethod: z.sharesMethod,
      retirement: z.retirement, retirementPenaltyPct: z.retirementPenaltyPct, retirementMethod: z.retirementMethod,
      debtsDueNow: z.debtsDueNow, hawlComplete: !z.hawlNotYet,
    });
  }
  const fitrResult = () => R.calculateFitr(state.fitr.people, state.settings.fitrPerPerson);
  const fastsResult = () => R.calculateFasts(state.fasts.groups, state.settings.school, state.settings.fidyaPerDay);
  function owed() {
    const f = fastsResult();
    const fasts = state.applies.fasts !== 'no';
    return {
      zakat: state.applies.wealth !== 'no' ? zakatResult().due : 0,
      fitr: fitrResult().due,
      fidya: fasts ? f.fidya : 0,
      kaffarah: fasts && state.fasts.cannotFast60 ? f.kaffarah : 0,
    };
  }
  // scheduled: payments made from the schedule. Cart coverage is measured against what was left before them.
  function paid(includeScheduled) {
    const out = { zakat: 0, fitr: 0, fidya: 0, kaffarah: 0, sadaqah: 0 };
    state.payments.forEach((p) => {
      if (!includeScheduled && p.scheduled) return;
      out[out.hasOwnProperty(p.type) ? p.type : 'sadaqah'] += num(p.amount);
    });
    return out;
  }
  function leftBy(includeScheduled) {
    const o = owed();
    const p = paid(includeScheduled);
    const out = {};
    TYPES.forEach((t) => { out[t] = r2(Math.max(0, o[t] - p[t])); });
    return out;
  }
  function cartBy() {
    const out = { zakat: 0, fitr: 0, fidya: 0, kaffarah: 0, sadaqah: 0 };
    state.cart.forEach((i) => { out[i.type] = r2((out[i.type] || 0) + num(i.amount)); });
    return out;
  }
  function uncovered(t) { return r2(Math.max(0, leftBy(false)[t] - cartBy()[t])); }
  const sum = (o) => r2(TYPES.reduce((s, t) => s + (o[t] || 0), 0));

  // ---------- routing ----------
  function current() { const v = (location.hash || '#start').slice(1); return STEPS.includes(v) ? v : 'start'; }
  function route() {
    const view = current();
    const idx = STEPS.indexOf(view);
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
    $$('.progress a').forEach((a) => {
      const i = STEPS.indexOf(a.dataset.step);
      a.classList.toggle('active', i === idx);
      a.classList.toggle('done', i < idx);
      if (i === idx) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    if (view === 'start') renderStart();
    if (view === 'owe') renderOwe(true);
    if (view === 'given') renderGiven();
    if (view === 'cart') renderCart(true);
    if (view === 'schedule') renderSchedule();
    if (view === 'done') renderDone();
    renderBar();
    window.scrollTo(0, 0);
  }
  function go(step) { location.hash = '#' + step; }

  function renderBar() {
    const view = current();
    const idx = STEPS.indexOf(view);
    $('#bar-back').style.visibility = idx === 0 ? 'hidden' : 'visible';
    const next = $('#bar-next');
    next.hidden = view === 'done';
    next.textContent = view === 'schedule' ? 'Finish' : 'Continue';
    const o = owed();
    const left = leftBy(true);
    let mid = '';
    if (view === 'owe') mid = `You owe<b>${fmt(sum(o))}</b>`;
    if (view === 'given' || view === 'done') mid = `Left to give<b>${fmt(sum(left))}</b>`;
    if (view === 'cart') { const c = cartBy(); mid = `In your cart<b>${fmt(r2(sum(c) + c.sadaqah))}</b>`; }
    if (view === 'schedule') mid = `Left to give<b>${fmt(sum(left))}</b>`;
    $('#bar-mid').innerHTML = mid;
  }

  // ---------- events ----------
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.path) {
      if (el.type === 'radio' && !el.checked) return;
      setPath(el.dataset.path, el.type === 'checkbox' ? el.checked : el.value);
      save();
      if (el.dataset.path.startsWith('settings.school')) renderStart();
      if (current() === 'owe') renderOwe(false);
      renderBar();
      return;
    }
    if (el.dataset.gold !== undefined) {
      const i = Number(el.closest('[data-index]').dataset.index);
      state.zakat.goldItems[i][el.dataset.gold] = el.type === 'checkbox' ? el.checked : el.value;
      save(); renderOwe(false); renderBar();
      return;
    }
    if (el.dataset.cartAmount !== undefined) {
      const item = state.cart.find((x) => x.id === el.dataset.cartAmount);
      if (item) { item.amount = el.value; item.edited = true; save(); renderCover(); renderBar(); }
      return;
    }
    if (el.id === 'pref-text') { state.prefs.text = el.value; save(); return; }
    if (el.id === 'browse-q') { clearTimeout(browseTimer); browseTimer = setTimeout(() => browse(true), 400); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.tagName === 'SELECT' && el.dataset.path) { el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (el.type === 'checkbox' && (el.dataset.path || el.dataset.gold !== undefined)) { el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (el.dataset.cartType !== undefined) {
      const item = state.cart.find((x) => x.id === el.dataset.cartType);
      if (item) { item.type = el.value; save(); renderCartList(); renderCover(); renderBar(); }
      return;
    }
    if (['browse-cause', 'browse-place', 'browse-zakat'].includes(el.id)) browse(true);
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const a = btn.dataset.action;
    if (a === 'next') { const i = STEPS.indexOf(current()); go(STEPS[Math.min(STEPS.length - 1, i + 1)]); }
    else if (a === 'back') { const i = STEPS.indexOf(current()); go(STEPS[Math.max(0, i - 1)]); }
    else if (a === 'applies') { state.applies[btn.dataset.key] = btn.dataset.value; save(); renderStart(); }
    else if (a === 'people') {
      state.fitr.people = Math.max(0, Math.min(40, (Number(state.fitr.people) || 0) + Number(btn.dataset.step)));
      save(); renderPeople(); if (current() === 'owe') renderOwe(false); renderBar();
    }
    else if (a === 'add-gold') { state.zakat.goldItems.push({ grams: '', karat: '22', worn: true }); save(); renderGoldList(); renderOwe(false); }
    else if (a === 'remove-gold') { state.zakat.goldItems.splice(Number(btn.closest('[data-index]').dataset.index), 1); save(); renderGoldList(); renderOwe(false); renderBar(); }
    else if (a === 'jewellery') { state.zakat.jewelleryRule = state.zakat.jewelleryRule === 'cautious' ? 'school' : 'cautious'; save(); renderOwe(false); renderBar(); }
    else if (a === 'nisab') { state.settings.nisabBasis = btn.dataset.basis; state.touched.nisabBasis = true; save(); renderOwe(false); renderBar(); }
    else if (a === 'add-fast') {
      const days = Math.floor(num($('#fast-days').value));
      if (!days) { toast('Enter how many days'); return; }
      state.fasts.groups.push({ days: String(days), reason: $('#fast-reason').value });
      $('#fast-days').value = '1';
      save(); renderOwe(false); renderBar();
    }
    else if (a === 'remove-fast') { state.fasts.groups.splice(Number(btn.dataset.index), 1); save(); renderOwe(false); renderBar(); }
    else if (a === 'cannot-fast') { state.fasts.cannotFast60 = !state.fasts.cannotFast60; save(); renderOwe(false); renderBar(); }
    else if (a === 'count') {
      const f = fastsResult();
      const key = btn.dataset.key;
      const max = key === 'madeUp' ? f.makeUp : f.kaffarahDays * 60;
      state.fasts[key] = Math.max(0, Math.min(max, (Number(state.fasts[key]) || 0) + Number(btn.dataset.step)));
      save(); renderOwe(false);
    }
    else if (a === 'remove-payment') { state.payments = state.payments.filter((p) => p.id !== btn.dataset.id); save(); renderGiven(); renderBar(); }
    else if (a === 'pref') {
      const list = btn.dataset.kind === 'cause' ? state.prefs.causes : state.prefs.countries;
      const i = list.indexOf(btn.dataset.value);
      if (i >= 0) list.splice(i, 1); else list.push(btn.dataset.value);
      save(); renderPrefs();
    }
    else if (a === 'suggest') suggest();
    else if (a === 'add-campaign') addCampaign(btn.dataset.id);
    else if (a === 'remove-item') { state.cart = state.cart.filter((x) => x.id !== btn.dataset.id); save(); renderCartList(); renderCover(); renderResults(); renderBar(); }
    else if (a === 'browse-more') browse(false);
    else if (a === 'browse-retry') browse(true);
    else if (a === 'mode') { state.schedule.mode = btn.dataset.value; save(); renderSchedule(); }
    else if (a === 'night-given') markNight(Number(btn.dataset.night));
    else if (a === 'night-undo') undoNight(Number(btn.dataset.night));
    else if (a === 'item-given') markItem(btn.dataset.id);
    else if (a === 'item-undo') undoItem(btn.dataset.id);
    else if (a === 'calendar') downloadCalendar();
    else if (a === 'share') share();
    else if (a === 'reset') {
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1'; btn.textContent = 'Tap again to clear everything';
        setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'Clear my data'; }, 4000);
        return;
      }
      btn.dataset.armed = ''; btn.textContent = 'Clear my data';
      state = clone(DEFAULTS); save(); hydrate(); go('start'); route(); toast('Cleared');
    }
  });

  function hydrate() {
    $$('[data-path]').forEach((el) => {
      const v = getPath(el.dataset.path);
      if (el.type === 'checkbox') el.checked = Boolean(v);
      else if (v !== undefined && document.activeElement !== el) el.value = v;
    });
    $('#pref-text').value = state.prefs.text || '';
  }

  // ---------- 1. start ----------
  function renderPeople() { $$('.people-out').forEach((o) => { o.textContent = Number(state.fitr.people) || 0; }); }
  function renderStart() {
    $$('[data-action="applies"]').forEach((b) => {
      const on = state.applies[b.dataset.key] === b.dataset.value;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    renderPeople();
  }

  // ---------- 2. what I owe ----------
  function renderGoldList() {
    $('#gold-list').innerHTML = state.zakat.goldItems.map((g, i) => `
      <div class="gold-row" data-index="${i}">
        <label class="field"><span>Weight (grams)</span><input inputmode="decimal" data-gold="grams" value="${esc(g.grams)}" /></label>
        <label class="field"><span>Karat</span>
          <select data-gold="karat">${[24, 22, 21, 18, 14, 10].map((k) => `<option value="${k}" ${String(g.karat) === String(k) ? 'selected' : ''}>${k}k</option>`).join('')}</select>
        </label>
        <label class="check worn"><input type="checkbox" data-gold="worn" ${g.worn ? 'checked' : ''} /> <span>I wear it</span></label>
        <button class="icon-btn" data-action="remove-gold" aria-label="Remove this item">✕</button>
      </div>`).join('');
  }
  function renderOwe(full) {
    const showZakat = state.applies.wealth !== 'no';
    const showFasts = state.applies.fasts !== 'no';
    $('#zakat-card').hidden = !showZakat;
    $('#fasts-card').hidden = !showFasts;
    if (full) { hydrate(); renderGoldList(); }

    // Zakat
    const z = zakatResult();
    $('#penalty-field').hidden = state.zakat.retirementMethod !== 'accessible';
    const school = state.settings.school;
    const worn = state.zakat.goldItems.some((g) => g.worn && num(g.grams));
    let jn = '';
    if (worn) {
      if (school === 'hanafi') jn = 'Gold you wear is counted, as the Hanafi school teaches.';
      else if (school === 'unsure') jn = 'Gold you wear is counted. Hanafi scholars count it; the other schools don’t if it’s worn regularly. Counting it is the cautious choice.';
      else jn = state.zakat.jewelleryRule === 'cautious'
        ? `You’re counting gold you wear. <button class="link" data-action="jewellery">Follow my school instead</button>`
        : `Your school doesn’t count gold you wear regularly. <button class="link" data-action="jewellery">Count it anyway</button>`;
    }
    $('#jewellery-note').innerHTML = jn ? `<p class="note-line">${jn}</p>` : '';
    const n = z.nisab;
    $('#nisab-row').innerHTML = [['silver', 'Silver nisab', n.silver, 'Most common, better for the poor'], ['gold', 'Gold nisab', n.gold, 'Higher threshold']].map(([k, t, v, s]) =>
      `<button class="nisab-opt ${z.basis === k ? 'on' : ''}" data-action="nisab" data-basis="${k}" aria-pressed="${z.basis === k}"><b>${t}: ${fmt(v)}</b>${s}</button>`).join('');
    let res;
    if (!z.net && !z.lines.length) res = '<p class="muted">Add what you own above to see your Zakat.</p>';
    else if (!z.meetsNisab) res = `<div class="big">No Zakat due</div><p class="muted small">What you own (${fmt(z.net)}) is below the nisab of ${fmt(z.threshold)}.</p>`;
    else res = `<div class="big">${fmt(z.due)}</div><p class="muted small">2.5% of ${fmt(z.net)}</p>`;
    const lines = z.lines.map((l) => `<li><span>${esc(l.label)}</span><span>${fmt(l.amount)}</span></li>`)
      .concat(z.debts ? [`<li><span>Minus debts due now</span><span>−${fmt(z.debts)}</span></li>`] : [])
      .concat(z.notes.filter((t) => !/Enter today/.test(t)).map((t) => `<li class="note">${esc(t)}</li>`));
    $('#zakat-result').innerHTML = res + (lines.length ? `<ul>${lines.join('')}</ul>` : '');
    $('#zakat-tag').textContent = showZakat ? fmt(z.due) : '';

    // Fitr
    renderPeople();
    $('#fitr-tag').textContent = fmt(fitrResult().due);
    renderCountdown();

    // Fasts
    const sel = $('#fast-reason');
    if (!sel.options.length) sel.innerHTML = Object.keys(R.FAST_REASONS).map((k) => `<option value="${k}">${esc(R.FAST_REASONS[k])}</option>`).join('');
    const f = fastsResult();
    $('#fast-list').innerHTML = f.results.map((r, i) => {
      const parts = [];
      if (r.makeUp) parts.push(`Make up ${r.makeUp} fast${r.makeUp > 1 ? 's' : ''}`);
      if (r.fidya) parts.push(`pay Fidya ${fmt(r.fidya)}`);
      if (r.kaffarahDays) parts.push(state.fasts.cannotFast60 ? `Kaffarah: feed 60 people for each fast (${fmt(r.kaffarah)})` : `Kaffarah: fast 60 days in a row${r.kaffarahDays > 1 ? ` for each of the ${r.kaffarahDays} fasts` : ''}`);
      if (!parts.length) parts.push('Nothing to do');
      const verdict = parts.join(', and ');
      return `<div class="fast-item">
        <div><span class="muted small">${r.days} day${r.days > 1 ? 's' : ''} · ${esc(R.FAST_REASONS[r.reason] || '')}</span><div class="verdict">${esc(verdict.charAt(0).toUpperCase() + verdict.slice(1))}</div></div>
        <span class="why">${esc(r.notes[0] || '')}</span>
        <button class="icon-btn" data-action="remove-fast" data-index="${i}" aria-label="Remove">✕</button>
      </div>`;
    }).join('');
    const kDays = f.kaffarahDays * 60;
    state.fasts.madeUp = Math.min(Number(state.fasts.madeUp) || 0, f.makeUp);
    state.fasts.kaffarahDone = Math.min(Number(state.fasts.kaffarahDone) || 0, state.fasts.cannotFast60 ? 0 : kDays);
    const counter = (label, key, done, total) => `<div class="counter"><span>${label}</span><div class="stepper">
      <button class="round" data-action="count" data-key="${key}" data-step="-1" aria-label="One fewer">−</button>
      <output>${done} of ${total}</output>
      <button class="round" data-action="count" data-key="${key}" data-step="1" aria-label="One more done">+</button></div></div>`;
    const o = owed();
    $('#fast-summary').innerHTML = !f.results.length ? '' :
      (f.kaffarahDays ? `<label class="check"><input type="checkbox" data-action="cannot-fast" ${state.fasts.cannotFast60 ? 'checked' : ''} /> <span>I can’t fast 60 days in a row, so I’ll feed 60 people instead (${fmt(f.kaffarah)})</span></label>` : '') +
      (f.makeUp ? counter('Make-up fasts done', 'madeUp', state.fasts.madeUp, f.makeUp) : '') +
      (kDays && !state.fasts.cannotFast60 ? counter('Kaffarah days fasted', 'kaffarahDone', state.fasts.kaffarahDone, kDays) : '') +
      `<p class="fast-sum"><b>To pay for missed fasts: ${fmt(o.fidya + o.kaffarah)}</b></p>`;
    $('#fasts-tag').textContent = showFasts ? fmt(o.fidya + o.kaffarah) : '';
  }
  function localDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function renderCountdown() {
    const eid = localDate(state.settings.eidDate);
    const el = $('#fitr-countdown');
    if (!eid) { el.textContent = ''; return; }
    const days = Math.round((eid - today()) / 86400000);
    const when = eid.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    el.innerHTML = days > 0
      ? `<b>${days} day${days === 1 ? '' : 's'} until Eid</b> (expected ${esc(when)}). Give it before the Eid prayer.`
      : days === 0 ? '<b>Eid is expected today.</b> Give it before the Eid prayer.' : `Eid (${esc(when)}) has passed.`;
  }

  // ---------- 3. already given ----------
  function syncEligible() {
    const f = $('#pay-form');
    $('#eligible-check').hidden = !((f.type.value === 'zakat' || f.type.value === 'fitr') && f.where.value !== 'LaunchGood');
  }
  $('#pay-form').addEventListener('change', syncEligible);
  $('#pay-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const amount = num(f.amount.value);
    if (!amount) { toast('Enter an amount'); return; }
    let type = f.type.value;
    let moved = false;
    if ((type === 'zakat' || type === 'fitr') && f.where.value !== 'LaunchGood' && !f.eligible.checked) { type = 'sadaqah'; moved = true; }
    state.payments.unshift({ id: uid(), type, amount, where: f.where.value, date: new Date().toISOString().slice(0, 10) });
    save(); f.reset(); syncEligible(); renderGiven(); renderBar();
    toast(moved ? 'Counted as general charity. Tick “They can receive Zakat” if they can.' : `Added ${fmt(amount)} to ${LABEL[type]}`, moved ? 4500 : 2200);
  });
  function renderGiven() {
    syncEligible();
    const manual = state.payments.filter((p) => !p.scheduled);
    $('#payments').innerHTML = manual.map((p) => `<li><div><span class="tag">${LABEL[p.type] || 'Sadaqah'}</span>${fmt(p.amount)} · ${esc(p.where)}</div>
      <button class="icon-btn" data-action="remove-payment" data-id="${esc(p.id)}" aria-label="Remove">✕</button></li>`).join('');
    const o = owed();
    const p = paid(true);
    const rows = TYPES.filter((t) => o[t] > 0);
    $('#left-card').innerHTML = rows.length
      ? `<h2>What’s left to give</h2>` + rows.map((t) => {
          const left = Math.max(0, r2(o[t] - p[t]));
          const pct = Math.min(100, Math.round((p[t] / o[t]) * 100));
          return `<div class="left-row"><span>${LABEL[t]}</span><span class="amt">${left ? fmt(left) : 'Done ✓'}</span>
            <span class="sub">${fmt(o[t])} owed · ${fmt(p[t])} given</span><span></span>
            <div class="bar-track"><i style="width:${pct}%"></i></div></div>`;
        }).join('') + (p.sadaqah ? `<p class="note-line">Plus ${fmt(p.sadaqah)} of general charity.</p>` : '')
      : `<p class="muted">Nothing owed yet. <a href="#owe">Go back to What I owe</a>.</p>`;
  }

  // ---------- 4. giving cart ----------
  const QUICK_PLACES = ['PS', 'SD', 'SY', 'YE', 'AF', 'PK', 'BD', 'SO', 'LB', 'MM'];
  const browseState = { offset: 0, items: [], hasMore: false, loading: false, error: false };
  const seen = {}; // id -> campaign, from browse and suggestions
  let browseTimer;

  function safeLink(url) {
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' && (u.hostname === 'launchgood.com' || u.hostname.endsWith('.launchgood.com'))) return u.href;
    } catch (e) { /* fall through */ }
    return 'https://www.launchgood.com';
  }
  function safeImg(url) {
    return typeof url === 'string' && /^https:\/\/[a-z0-9.-]*launchgood\.com\/[^\s"'()<>\\]*$/i.test(url) ? url : '';
  }
  const slim = (c) => ({
    id: String(c.id), title: c.title, org: c.org, url: c.url, image: c.image, raised: c.raised, goal: c.goal,
    currency: c.currency || 'USD', fundedPercentage: c.fundedPercentage, zakatVerified: c.zakatVerified === true,
    categories: c.categories || [], country: c.country || '', daysLeft: c.daysLeft == null ? null : c.daysLeft,
  });
  function allowedTypes(c) {
    const o = owed();
    const out = [];
    if (c.zakatVerified) { if (o.zakat > 0) out.push('zakat'); if (o.fitr > 0) out.push('fitr'); }
    if ((c.categories || []).includes('food-water')) { if (o.kaffarah > 0) out.push('kaffarah'); if (o.fidya > 0) out.push('fidya'); }
    out.push('sadaqah');
    return out;
  }
  function suggestFor(c) {
    const allowed = allowedTypes(c);
    for (const t of ['zakat', 'fitr', 'kaffarah', 'fidya']) {
      if (allowed.includes(t) && uncovered(t) > 0) return { type: t, amount: uncovered(t) };
    }
    return { type: 'sadaqah', amount: 25 };
  }
  function addToCart(c, type, amount, why) {
    const existing = state.cart.find((x) => x.campaign.id === String(c.id) && x.type === type);
    if (existing) existing.amount = r2(num(existing.amount) + amount);
    else state.cart.push({ id: uid(), campaign: slim(c), type, amount: r2(amount), why: why || '' });
  }
  function addCampaign(id) {
    const c = seen[id];
    if (!c) return;
    const s = suggestFor(c);
    addToCart(c, s.type, s.amount, '');
    save(); renderCartList(); renderCover(); renderResults(); renderBar();
    toast(`Added as ${LABEL[s.type]}: ${fmt(s.amount)}. You can change both in your cart.`, 3200);
  }

  function renderCover() {
    const left = leftBy(false);
    const c = cartBy();
    const pills = TYPES.filter((t) => left[t] > 0).map((t) => {
      const ok = c[t] >= left[t] - 0.005;
      return `<span class="pill ${ok ? 'ok' : ''}">${LABEL[t]}: <b>${fmt(c[t])}</b> of ${fmt(left[t])}${ok ? ' ✓' : ''}</span>`;
    });
    $('#cover').innerHTML = pills.length ? pills.join('') : '<span class="pill ok">Nothing left to cover. You can still add general charity.</span>';
    $('#cart-total').textContent = fmt(r2(sum(c) + c.sadaqah));
  }
  function renderCartList() {
    $('#cart-list').innerHTML = state.cart.length ? state.cart.map((i) => {
      const allowed = allowedTypes(i.campaign);
      if (!allowed.includes(i.type)) allowed.unshift(i.type);
      return `<div class="cart-item">
        <div><div class="t">${esc(i.campaign.title)}</div><div class="o">${esc(i.campaign.org)}</div>${i.why ? `<div class="why">${esc(i.why)}</div>` : ''}</div>
        <select data-cart-type="${esc(i.id)}" aria-label="Counts as">${allowed.map((t) => `<option value="${t}" ${t === i.type ? 'selected' : ''}>${LABEL[t]}</option>`).join('')}</select>
        <div class="money"><span>$</span><input inputmode="decimal" data-cart-amount="${esc(i.id)}" value="${esc(i.amount)}" aria-label="Amount" /></div>
        <button class="icon-btn" data-action="remove-item" data-id="${esc(i.id)}" aria-label="Remove from cart">✕</button>
      </div>`;
    }).join('') : '<p class="empty">Your cart is empty. Tap “Suggest campaigns”, or add some from the list below.</p>';
  }
  function renderPrefs() {
    $('#pref-causes').innerHTML = Object.keys(P.CAUSES).map((k) =>
      `<button class="chip ${state.prefs.causes.includes(k) ? 'on' : ''}" data-action="pref" data-kind="cause" data-value="${k}" aria-pressed="${state.prefs.causes.includes(k)}">${esc(P.CAUSES[k])}</button>`).join('');
    const places = QUICK_PLACES.concat(state.prefs.countries.filter((c) => !QUICK_PLACES.includes(c)));
    $('#pref-places').innerHTML = places.map((k) =>
      `<button class="chip ${state.prefs.countries.includes(k) ? 'on' : ''}" data-action="pref" data-kind="place" data-value="${esc(k)}" aria-pressed="${state.prefs.countries.includes(k)}">${esc(P.COUNTRY_NAMES[k] || k)}</button>`).join('');
  }
  function renderCart(full) {
    if (full) {
      hydrate();
      if (!$('#browse-cause').options.length) {
        $('#browse-cause').innerHTML = '<option value="">All causes</option>' + Object.keys(P.CAUSES).map((k) => `<option value="${k}">${esc(P.CAUSES[k])}</option>`).join('');
        const names = Object.keys(P.COUNTRY_NAMES).sort((a, b) => P.COUNTRY_NAMES[a].replace(/^the /, '').localeCompare(P.COUNTRY_NAMES[b].replace(/^the /, '')));
        $('#browse-place').innerHTML = '<option value="">All places</option>' + names.map((k) => `<option value="${k}">${esc(P.COUNTRY_NAMES[k].replace(/^the /, ''))}</option>`).join('');
        $('#browse-zakat').checked = TYPES.some((t) => t === 'zakat' && leftBy(false).zakat > 0);
      }
      if (!browseState.items.length && !browseState.loading) browse(true);
    }
    renderPrefs(); renderCover(); renderCartList();
  }

  async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }
  async function browse(reset) {
    if (reset) { browseState.offset = 0; browseState.items = []; }
    browseState.loading = true; browseState.error = false;
    renderResults();
    const qs = new URLSearchParams({ browse: '1', offset: String(browseState.offset) });
    const q = $('#browse-q').value.trim(); if (q) qs.set('q', q);
    if ($('#browse-cause').value) qs.set('causes', $('#browse-cause').value);
    if ($('#browse-place').value) qs.set('countries', $('#browse-place').value);
    if ($('#browse-zakat').checked) qs.set('zakat', '1');
    try {
      const data = await getJSON(`/api/campaigns?${qs}`);
      if (data.source !== 'launchgood') throw new Error('unavailable');
      const fresh = data.campaigns.filter((c) => !browseState.items.some((x) => x.id === c.id));
      fresh.forEach((c) => { seen[c.id] = c; });
      browseState.items = browseState.items.concat(fresh);
      browseState.hasMore = Boolean(data.hasMore);
      browseState.offset += 24;
    } catch (e) {
      browseState.error = true;
    }
    browseState.loading = false;
    renderResults();
  }
  function campaignCard(c) {
    const inCart = state.cart.some((x) => x.campaign.id === String(c.id));
    const pct = c.goal ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;
    const img = safeImg(c.image);
    return `<article class="camp ${inCart ? 'in' : ''}">
      <div class="img" ${img ? `style="background-image:url('${esc(img)}')"` : ''} role="img" aria-label=""></div>
      <div class="body">
        <div class="org">${esc(c.org)}</div>
        <div class="t">${esc(c.title)}</div>
        ${c.goal ? `<div class="bar-track"><i style="width:${pct}%"></i></div><div class="raised"><b>${esc(R.fmt(c.raised, c.currency))}</b> raised of ${esc(R.fmt(c.goal, c.currency))}</div>` : ''}
        ${c.zakatVerified ? '<div class="zv">Zakat-verified</div>' : ''}
        <div class="actions">
          <button class="btn primary small" data-action="add-campaign" data-id="${esc(c.id)}">${inCart ? 'In cart ✓ Add more' : 'Add to cart'}</button>
          <a class="btn small" href="${esc(safeLink(c.url))}" target="_blank" rel="noopener">View</a>
        </div>
      </div>
    </article>`;
  }
  function renderResults() {
    const el = $('#browse-results');
    if (!el) return;
    let html = browseState.items.map(campaignCard).join('');
    if (browseState.loading) html += '<p class="loading">Loading campaigns…</p>';
    else if (browseState.error) html += '<p class="error">Campaigns couldn’t load. <button class="link" data-action="browse-retry">Try again</button></p>';
    else if (!browseState.items.length) html += '<p class="error">No campaigns match. ' + ($('#browse-zakat').checked ? 'Try a different search, or untick “Zakat-eligible only” to see campaigns for Sadaqah.' : 'Try a different search.') + '</p>';
    el.innerHTML = html;
    $('#browse-more').hidden = browseState.loading || browseState.error || !browseState.hasMore;
  }

  async function suggest() {
    if (state.prefs.text) {
      const parsed = P.parseIntentKeywords(state.prefs.text);
      parsed.causes.forEach((c) => { if (!state.prefs.causes.includes(c)) state.prefs.causes.push(c); });
      parsed.countries.forEach((c) => { if (!state.prefs.countries.includes(c)) state.prefs.countries.push(c); });
      renderPrefs();
    }
    const todo = TYPES.filter((t) => uncovered(t) > 0);
    if (!todo.length) { toast(owed() && sum(owed()) > 0 ? 'Your cart already covers everything you owe' : 'Work out what you owe first'); return; }
    const btn = $('[data-action="suggest"]');
    btn.disabled = true; btn.textContent = 'Finding campaigns…';
    let added = 0;
    let failed = false;
    for (const t of todo) {
      try {
        const qs = new URLSearchParams({ type: t, pool: '1', causes: state.prefs.causes.join(','), countries: state.prefs.countries.join(',') });
        const data = await getJSON(`/api/campaigns?${qs}`);
        if (data.source !== 'launchgood') throw new Error('unavailable');
        const inCart = new Set(state.cart.filter((x) => x.type === t).map((x) => x.campaign.id));
        const pool = data.campaigns.filter((c) => !inCart.has(String(c.id)));
        pool.forEach((c) => { seen[c.id] = c; });
        const plan = P.buildPlan({ amount: uncovered(t), type: t, prefs: state.prefs, campaigns: pool, currency: 'USD' });
        plan.picks.forEach((p) => { addToCart(p.campaign, t, p.amount, p.reasons.join(' · ')); added++; });
      } catch (e) { failed = true; }
    }
    btn.disabled = false; btn.textContent = 'Suggest campaigns';
    save(); renderCartList(); renderCover(); renderResults(); renderBar();
    if (added) toast(`Added ${added} campaign${added > 1 ? 's' : ''} to your cart`);
    else toast(failed ? 'Campaigns couldn’t load. Please try again.' : 'No matching campaigns right now. Try fewer filters.', 3500);
  }

  // ---------- 5. when to give ----------
  const NIGHTS = P.NIGHTS;
  function nightDate(n) {
    const start = localDate(state.settings.ramadanStart);
    if (!start) return null;
    const d = new Date(start); d.setDate(d.getDate() + n - 2); // night n begins the evening before fast n
    return d;
  }
  function plannedGifts() {
    // { night -> [{ itemId, campaign, type, amount }] }
    const map = {}; NIGHTS.forEach((n) => { map[n] = []; });
    state.cart.forEach((i) => {
      const amt = num(i.amount);
      if (!amt) return;
      if (i.type === 'fitr') { map[21].push({ itemId: i.id, campaign: i.campaign, type: i.type, amount: amt }); return; }
      P.nightSchedule(amt).forEach((row) => { if (row.amount > 0) map[row.night].push({ itemId: i.id, campaign: i.campaign, type: i.type, amount: row.amount }); });
    });
    return map;
  }
  function renderSchedule() {
    const nights = state.schedule.mode !== 'now';
    $('#schedule-head').innerHTML = `<h2>How would you like to give?</h2>
      <div class="mode">
        <button class="${nights ? 'on' : ''}" data-action="mode" data-value="nights" aria-pressed="${nights}"><b>Last 10 nights</b>Spread over nights 21 to 29</button>
        <button class="${nights ? '' : 'on'}" data-action="mode" data-value="now" aria-pressed="${!nights}"><b>All at once</b>Give everything in one go</button>
      </div>
      ${nights && state.cart.length ? '<div class="night-foot"><span class="muted small">Get a reminder on your phone each night.</span><button class="btn small" data-action="calendar">Add reminders to my calendar</button></div>' : ''}`;
    if (!state.cart.length) {
      $('#schedule-list').innerHTML = '<div class="card"><p class="muted">Your giving cart is empty.</p><a class="btn primary" href="#cart">Go to my cart</a></div>';
      return;
    }
    const given = new Set(state.payments.filter((p) => p.scheduled).map((p) => p.scheduled));
    if (nights) {
      const map = plannedGifts();
      $('#schedule-list').innerHTML = NIGHTS.filter((n) => map[n].length).map((n) => {
        const d = nightDate(n);
        const total = r2(map[n].reduce((s, g) => s + g.amount, 0));
        const done = given.has('night-' + n);
        return `<div class="card night ${done ? 'given' : ''}">
          <div class="night-head"><h2>Night ${n}</h2>${n % 2 ? '<span class="star">Odd night ★</span>' : ''}<span class="when">${d ? esc(d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })) + ' evening (expected)' : ''}</span></div>
          ${map[n].map((g) => `<div class="gift"><div><div class="t">${esc(g.campaign.title)}</div><div class="k">${LABEL[g.type]}</div></div><span class="a">${fmt(g.amount)}</span>
            <a class="btn small primary" href="${esc(safeLink(g.campaign.url))}" target="_blank" rel="noopener">Give</a></div>`).join('')}
          <div class="night-foot"><b>${fmt(total)}</b>${done
            ? `<span><span class="done-tag">Given ✓</span> <button class="link" data-action="night-undo" data-night="${n}">Undo</button></span>`
            : `<button class="btn small" data-action="night-given" data-night="${n}">Mark night ${n} as given</button>`}</div>
        </div>`;
      }).join('');
    } else {
      $('#schedule-list').innerHTML = `<div class="card">${state.cart.filter((i) => num(i.amount)).map((i) => {
        const done = given.has('item-' + i.id);
        return `<div class="gift"><div><div class="t">${esc(i.campaign.title)}</div><div class="k">${LABEL[i.type]}</div></div><span class="a">${fmt(num(i.amount))}</span>
          ${done ? `<span><span class="done-tag">Given ✓</span> <button class="link" data-action="item-undo" data-id="${esc(i.id)}">Undo</button></span>`
                 : `<span><a class="btn small primary" href="${esc(safeLink(i.campaign.url))}" target="_blank" rel="noopener">Give</a> <button class="btn small" data-action="item-given" data-id="${esc(i.id)}">Mark as given</button></span>`}</div>`;
      }).join('')}</div>`;
    }
  }
  function markNight(n) {
    const map = plannedGifts();
    (map[n] || []).forEach((g) => state.payments.push({ id: uid(), type: g.type, amount: g.amount, where: 'LaunchGood', scheduled: 'night-' + n, date: new Date().toISOString().slice(0, 10) }));
    save(); renderSchedule(); renderBar(); toast(`Night ${n} marked as given. May Allah accept it.`);
  }
  function undoNight(n) { state.payments = state.payments.filter((p) => p.scheduled !== 'night-' + n); save(); renderSchedule(); renderBar(); }
  function markItem(id) {
    const i = state.cart.find((x) => x.id === id);
    if (!i) return;
    state.payments.push({ id: uid(), type: i.type, amount: num(i.amount), where: 'LaunchGood', scheduled: 'item-' + id, date: new Date().toISOString().slice(0, 10) });
    save(); renderSchedule(); renderBar(); toast('Marked as given. May Allah accept it.');
  }
  function undoItem(id) { state.payments = state.payments.filter((p) => p.scheduled !== 'item-' + id); save(); renderSchedule(); renderBar(); }

  function downloadCalendar() {
    const map = plannedGifts();
    const pad = (x) => String(x).padStart(2, '0');
    const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const now = new Date();
    const utc = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Settled//Ramadan giving//EN', 'CALSCALE:GREGORIAN'];
    NIGHTS.filter((n) => map[n].length).forEach((n) => {
      const d = nightDate(n); if (!d) return;
      d.setHours(20, 0, 0, 0);
      const end = new Date(d); end.setHours(21);
      const total = r2(map[n].reduce((s, g) => s + g.amount, 0));
      const desc = map[n].map((g) => `${fmt(g.amount)} · ${g.campaign.title} (${LABEL[g.type]}) ${safeLink(g.campaign.url)}`).join('\n');
      lines.push('BEGIN:VEVENT', `UID:settled-night-${n}-${utc}@settled`, `DTSTAMP:${utc}`, `DTSTART:${stamp(d)}`, `DTEND:${stamp(end)}`,
        `SUMMARY:${icsEsc(`Night ${n} giving: ${fmt(total)}`)}`, `DESCRIPTION:${icsEsc(desc)}`,
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(`Night ${n} giving`)}`, 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'settled-last-10-nights.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Open the file to add the reminders to your calendar', 3500);
  }

  // ---------- 6. done ----------
  function renderDone() {
    const o = owed();
    const p = paid(true);
    const totalOwed = sum(o);
    const left = sum(leftBy(true));
    const given = r2(totalOwed - left);
    const mark = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#4AA567"/><path d="M10 16.5l4 4 8-9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    let html;
    if (!totalOwed) {
      html = `<div class="card done-hero"><h1>Nothing owed yet</h1><p class="lede">Start by working out what you owe.</p><div class="done-actions"><a class="btn primary" href="#start">Start</a></div></div>`;
    } else if (left === 0) {
      html = `<div class="card done-hero">${mark}<h1>Your Ramadan dues are settled</h1><p class="lede">May Allah accept it from you.${p.sadaqah ? ` Plus ${fmt(p.sadaqah)} of extra charity.` : ''}</p>
        <div class="done-actions"><button class="btn primary big" data-action="share">Share that I’m settled</button></div>
        <p class="muted small" style="margin-top:12px">Your share message has no amounts in it.</p></div>`;
    } else {
      const inCart = sum(cartBy());
      html = `<div class="card done-hero">${mark}<h1>Your giving plan is ready</h1>
        <p class="lede">${state.cart.length ? 'Give on each night in your schedule and tap “Mark as given”. You’ll see “Settled” when everything is given.' : 'Add campaigns to your cart to finish your plan.'}</p>
        <div class="sum-grid"><div><b>${fmt(totalOwed)}</b>Owed</div><div><b>${fmt(given)}</b>Given so far</div><div><b>${fmt(left)}</b>Still to give</div></div>
        ${inCart < sum(leftBy(false)) - 0.005 ? `<p class="note-line">Your cart covers ${fmt(inCart)} of ${fmt(sum(leftBy(false)))}. <a href="#cart">Add more</a></p>` : ''}
        <div class="done-actions"><a class="btn primary" href="#schedule">See my schedule</a>${state.cart.length ? '<button class="btn" data-action="calendar">Add reminders to my calendar</button>' : ''}</div></div>`;
    }
    $('#done-body').innerHTML = html;
  }

  async function share() {
    const text = 'My Ramadan dues are settled ✓ Zakat, Zakat al-Fitr and missed fasts, all worked out and given. Work out yours:';
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title: 'Settled', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast('Copied. Paste it anywhere.');
    } catch (e) { /* cancelled */ }
  }

  // ---------- misc ----------
  let toastTimer;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2400);
  }

  window.addEventListener('hashchange', route);
  hydrate();
  route();
})();
