/* Ada — front end. One guided flow: Start → What I owe → Already given → Giving cart → When to give → Done.
 * Vanilla JS, no build step. Everything the person enters stays in this browser (localStorage). */
(function () {
  const R = window.SettledRules;
  const P = window.SettledPlanner;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  // Prices per currency. Rates are units per 1 USD, mid-market, 6 Dec 2026. Everyone can edit them.
  const CURRENCIES = {
    USD: { label: 'US dollar', sym: '$', rate: 1, goldPerGram: '120.11', silverPerGram: '1.43', fitrPerPerson: '10', fidyaPerDay: '15' },
    GBP: { label: 'British pound', sym: '£', rate: 0.7685, goldPerGram: '92.31', silverPerGram: '1.10', fitrPerPerson: '5', fidyaPerDay: '5' },
    EUR: { label: 'Euro', sym: '€', rate: 0.92, goldPerGram: '110.50', silverPerGram: '1.32', fitrPerPerson: '7', fidyaPerDay: '5' },
    PKR: { label: 'Pakistani rupee', sym: 'Rs', rate: 279.225, goldPerGram: '33538', silverPerGram: '399', fitrPerPerson: '300', fidyaPerDay: '300' },
  };
  const PRICE_KEYS = ['goldPerGram', 'silverPerGram', 'fitrPerPerson', 'fidyaPerDay'];
  const cur = () => (CURRENCIES[state && state.settings.currency] ? state.settings.currency : 'USD');
  const C = () => CURRENCIES[cur()];
  function fmtIn(n, code) {
    const c = CURRENCIES[code] || CURRENCIES.USD;
    const whole = code === 'PKR';
    const v = Number(n) || 0;
    const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
    const out = (v < 0 ? '−' : '') + (c.sym === 'Rs' ? 'Rs ' : c.sym) + s;
    // In Arabic and Urdu, keep the symbol and number together, left to right.
    return document.documentElement.dir === 'rtl' ? `\u2066${out}\u2069` : out;
  }
  const fmt = (n) => (state && state.hideAmounts ? '••••' : fmtIn(n, cur()));
  function applyHide() {
    document.body.classList.toggle('hide-amounts', !!state.hideAmounts);
    const b = $('#hide-btn'); if (b) { b.textContent = state.hideAmounts ? 'Show amounts' : 'Hide amounts'; b.setAttribute('aria-pressed', String(!!state.hideAmounts)); }
  }
  // About how much a gift is in a campaign's own currency.
  function inCampaignCurrency(amount, code) {
    if (!code || code === cur() || !CURRENCIES[code] || state.hideAmounts) return '';
    const v = (num(amount) / C().rate) * CURRENCIES[code].rate;
    if (!(v >= 1)) return '';
    const unit = v >= 1000 ? 10 : 1;
    return 'about ' + fmtIn(Math.round(v / unit) * unit, code).replace(/\.00(\u2069?)$/, '$1');
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => {
    const n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const r2 = (n) => Math.round(n * 100) / 100;
  // Money rounded for the current currency: whole rupees (rounded up so a gift never falls short), else cents.
  const roundCur = (n, code) => ((code || cur()) === 'PKR' ? Math.ceil(Number(n) - 1e-9) : r2(Number(n)));
  // Amount shown in an input box: thousands separators, decimals only when needed.
  function fmtAmt(n, code) {
    const v = Number(n) || 0;
    const whole = (code || cur()) === 'PKR' || Number.isInteger(v);
    return v.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  // Link a campaign's name to its LaunchGood page (opens in a new tab).
  function campLink(c) {
    return `<a class="t camp-link" translate="no" href="${esc(safeLink(c.url))}" target="_blank" rel="noopener" title="Open on LaunchGood">${esc(c.title)}<svg class="ext" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3h7v7M13 3L6 10M11 9v4H3V5h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sr">(opens LaunchGood in a new tab)</span></a>`;
  }

  const STORE_KEY = 'settled.v2';
  const SETTINGS_VERSION = '2026-12-10';
  const PRICES_DATE = '10 Dec 2026'; // the day the default gold and silver prices were set
  const TYPES = ['zakat', 'fitr', 'fidya', 'kaffarah'];
  const I18N = window.AdaI18n;
  const loc = () => (I18N ? I18N.locale() : 'en-GB');
  const tx = (s) => (I18N ? I18N.t(s) : s);
  const LABEL = { zakat: 'Zakat', fitr: 'Zakat al-Fitr', fidya: 'Fidya', kaffarah: 'Kaffarah', sadaqah: 'Sadaqah' };
  const STEPS = ['start', 'owe', 'given', 'cart', 'schedule', 'done'];
  // Three steps the donor sees: Tell Ada -> Your plan -> Give. The detail screens belong to "Your plan".
  const VIEWS = ['start', 'plan', 'owe', 'given', 'cart', 'schedule', 'tonight', 'done'];
  const FLOW = ['start', 'plan', 'give'];
  const stepOf = (v) => (v === 'start' ? 0 : v === 'tonight' || v === 'done' ? 2 : v === 'family' ? -1 : 1);
  const DETAIL = ['owe', 'given', 'cart', 'schedule'];
  const SETTINGS = {
    school: 'unsure', goldPerGram: '120.11', silverPerGram: '1.43', fitrPerPerson: '10', fidyaPerDay: '15',
    nisabBasis: 'silver', ramadanStart: '2027-02-08', eidDate: '2027-03-10', currency: 'USD',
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
    schedule: { mode: 'every', oddBoost: true, place: '' },
    swaps: [],
    family: { rows: [] },
    familyGiven: {},
    welcomed: false,
    hideAmounts: false,
  };

  // ---------- state ----------
  let state = load();
  function load() {
    let s = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) s = deepMerge(s, JSON.parse(raw));
      else {
        // First visit: pick the currency from the phone's region (it can be changed).
        const langs = (navigator.languages || [navigator.language || '']).join(' ');
        const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
        const code = /-PK\b/i.test(langs) || /Karachi/.test(tz) ? 'PKR'
          : /-GB\b/i.test(langs) || /London/.test(tz) ? 'GBP'
          : /-(DE|FR|NL|BE|ES|IT|IE|AT|FI|PT)\b/i.test(langs) || /^Europe\/(Paris|Berlin|Amsterdam|Brussels|Madrid|Rome|Dublin|Vienna|Helsinki|Lisbon)/.test(tz) ? 'EUR' : 'USD';
        s.settings.currency = code;
        PRICE_KEYS.forEach((k) => { s.settings[k] = CURRENCIES[code][k]; });
      }
    } catch (e) { /* storage unavailable: run in memory */ }
    // New default prices and amounts reach people who haven't changed them themselves.
    if (s.settingsVersion !== SETTINGS_VERSION) {
      const cd = CURRENCIES[s.settings.currency] || CURRENCIES.USD;
      Object.keys(SETTINGS).forEach((k) => { if (!s.touched[k]) s.settings[k] = PRICE_KEYS.includes(k) ? cd[k] : SETTINGS[k]; });
      s.settingsVersion = SETTINGS_VERSION;
    }
    if (s.schedule.mode === 'nights') s.schedule.mode = 'every';
    // Cart gifts remember their currency. Older carts didn't: a rupee gift under Rs 100 was almost
    // certainly a dollar amount left over from before a currency change, so convert it once.
    const code = CURRENCIES[s.settings.currency] ? s.settings.currency : 'USD';
    (s.cart || []).forEach((i) => {
      if (i.cur && i.cur !== code && CURRENCIES[i.cur]) i.amount = roundCur(num(i.amount) * (CURRENCIES[code].rate / CURRENCIES[i.cur].rate), code);
      else if (!i.cur && code === 'PKR' && num(i.amount) > 0 && num(i.amount) < 100) { i.amount = roundCur(num(i.amount) * CURRENCIES.PKR.rate, code); i.fixLeftover = true; }
      else if (code === 'PKR') i.amount = roundCur(num(i.amount), code);
      i.cur = code;
    });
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
  function current() {
    const v = (location.hash || '#start').slice(1);
    if (v.startsWith('family=')) return 'family';
    return VIEWS.includes(v) ? v : 'start';
  }
  function route() {
    const view = current();
    const idx = stepOf(view);
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
    $$('.progress a').forEach((a) => {
      const i = FLOW.indexOf(a.dataset.step);
      a.classList.toggle('active', i === idx);
      a.classList.toggle('done', i < idx);
      if (i === idx) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    if (view === 'plan') renderPlan();
    if (view === 'start') renderStart();
    if (view === 'owe') renderOwe(true);
    if (view === 'given') renderGiven();
    if (view === 'cart') renderCart(true);
    if (view === 'schedule') renderSchedule();
    if (view === 'done') renderDone();
    if (view === 'tonight') renderTonight();
    if (view === 'family') renderFamilyView();
    if (['plan', 'cart', 'schedule', 'tonight', 'done'].includes(view)) checkClosed();
    syncSym();
    document.body.classList.toggle('is-family', view === 'family');
    document.body.classList.toggle('no-bar', ['start', 'tonight', 'family', 'done'].includes(view));
    document.body.classList.toggle('is-start', view === 'start');
    document.body.classList.toggle('is-detail', DETAIL.includes(view));
    requestAnimationFrame(() => { countUp(); reveal(); });
    renderBar();
    window.scrollTo(0, 0);
  }
  function go(step) { location.hash = '#' + step; }

  function renderBar() {
    const view = current();
    if (view !== 'plan' && !DETAIL.includes(view)) return;
    const back = $('#bar-back'); const next = $('#bar-next');
    const o = owed(); const left = leftBy(true);
    back.style.visibility = 'visible';
    next.hidden = false;
    if (view === 'plan') {
      back.style.visibility = 'hidden';
      next.textContent = 'Save my plan';
      $('#bar-mid').innerHTML = sum(o) ? `Left to give<b>${fmt(sum(left))}</b>` : '';
      next.disabled = !state.cart.length;
      return;
    }
    next.disabled = false;
    back.textContent = '← My plan';
    next.textContent = 'Done';
    let mid = '';
    if (view === 'owe') mid = `You owe<b>${fmt(sum(o))}</b>`;
    if (view === 'given' || view === 'schedule') mid = `Left to give<b>${fmt(sum(left))}</b>`;
    if (view === 'cart') { const c = cartBy(); mid = `In your cart<b>${fmt(r2(sum(c) + c.sadaqah))}</b>`; }
    $('#bar-mid').innerHTML = mid;
  }

  // ---------- events ----------
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.path) {
      if (el.type === 'radio' && !el.checked) return;
      const before = el.dataset.path === 'settings.currency' ? { code: cur(), owed: owed() } : null;
      setPath(el.dataset.path, el.type === 'checkbox' ? el.checked : el.value);
      save();
      if (el.dataset.path.startsWith('settings.school')) renderStart();
      if (el.dataset.path === 'settings.currency') {
        PRICE_KEYS.forEach((k) => { state.settings[k] = C()[k]; delete state.touched[k]; });
        if (before && before.code !== cur()) rescaleGiving(before);
        save(); hydrate();
        toast(`Now in ${C().label}s. Today’s prices and your giving cart were updated. Amounts you typed stay as they are.`, 4500);
      }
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
    if (el.dataset.boost !== undefined) {
      state.schedule.boost = Number(el.value); save();
      const host = el.closest('.boost'); if (host) { const t = document.createElement('div'); t.innerHTML = boostHtml(); const fresh = t.firstElementChild; host.querySelector('.boost-word').textContent = fresh.querySelector('.boost-word').textContent; const bb = host.querySelector('.boost-bars'); const nb = fresh.querySelector('.boost-bars'); if (bb && nb) bb.innerHTML = nb.innerHTML; }
      if (current() === 'schedule') { renderSchedule(); const r = $('[data-boost]'); if (r) r.focus(); }
      return;
    }
    if (el.dataset.place !== undefined) { state.schedule.place = el.value; save(); if (current() === 'plan') renderPlan(); else renderSchedule(); return; }
    if (el.dataset.fam !== undefined) {
      const row = famRows()[Number(el.dataset.i)];
      if (row) { row[el.dataset.fam] = el.dataset.fam === 'people' ? Math.max(0, Math.min(40, Math.round(Number(el.value) || 0))) : el.value.slice(0, 40); save(); renderFamilySummary(); }
      return;
    }
    if (el.id === 'pref-text') { state.prefs.text = el.value; save(); return; }
    if (el.id === 'browse-q') { clearTimeout(browseTimer); browseTimer = setTimeout(() => browse(true), 400); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'q-fast-reason' || el.dataset.path === 'settings.school') syncKaff();
    if (el.tagName === 'SELECT' && el.dataset.path) { el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (el.type === 'checkbox' && (el.dataset.path || el.dataset.gold !== undefined)) { el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (el.dataset.cartAmount !== undefined) {
      const item = state.cart.find((x) => x.id === el.dataset.cartAmount);
      if (item) { item.amount = cur() === 'PKR' ? Math.round(num(el.value)) : r2(num(el.value)); el.value = fmtAmt(item.amount); save(); renderCover(); renderBar(); }
      return;
    }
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
    if (a === 'next') { if (current() === 'plan') savePlan(); else go('plan'); }
    else if (a === 'back') go('plan');
    else if (a === 'quick-go') quickGo();
    else if (a === 'q-kaff') { state.fasts.cannotFast60 = btn.dataset.v === 'feed'; save(); syncKaff(); }
    else if (a === 'example') { $('#talk-text').value = btn.dataset.text; talkGo(); }
    else if (a === 'swap-item') swapItem(btn.dataset.id, btn);
    else if (a === 'save-plan') savePlan();
    else if (a === 'applies') { state.applies[btn.dataset.key] = btn.dataset.value; save(); renderStart(); }
    else if (a === 'people') {
      state.fitr.people = Math.max(0, Math.min(40, (Number(state.fitr.people) || 0) + Number(btn.dataset.step)));
      save(); renderPeople(); if (current() === 'owe') renderOwe(false); renderBar();
    }
    else if (a === 'add-gold') { state.zakat.goldItems.push({ grams: '', karat: '22', worn: true }); save(); renderGoldList(); renderOwe(false); }
    else if (a === 'remove-gold') { state.zakat.goldItems.splice(Number(btn.closest('[data-index]').dataset.index), 1); save(); renderGoldList(); renderOwe(false); renderBar(); }
    else if (a === 'ret-full' || a === 'ret-after') { state.zakat.retirementMethod = a === 'ret-full' ? 'full' : 'accessible'; save(); renderOwe(true); renderBar(); }
    else if (a === 'jewellery') { state.zakat.jewelleryRule = state.zakat.jewelleryRule === 'cautious' ? 'school' : 'cautious'; save(); renderOwe(false); renderBar(); }
    else if (a === 'nisab') { state.settings.nisabBasis = btn.dataset.basis; state.touched.nisabBasis = true; save(); renderOwe(false); renderBar(); }
    else if (a === 'add-fast') {
      const days = Math.floor(num($('#fast-days').value));
      if (!days) { toast('Enter how many days you missed, then tap Add.'); return; }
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
      save(); if (current() === 'plan') renderPlan(); else renderPrefs();
    }
    else if (a === 'suggest') suggest();
    else if (a === 'plan-ask') { askOpen = true; renderPlan(); }
    else if (a === 'plan-ask-close') { askOpen = false; renderPlan(); }
    else if (a === 'plan-pick') { if (btn.dataset.again) state.cart = []; askOpen = false; autoTried = true; save(); suggest(true); renderPlan(); }
    else if (a === 'add-campaign') addCampaign(btn.dataset.id);
    else if (a === 'remove-item') { state.cart = state.cart.filter((x) => x.id !== btn.dataset.id); save(); if (current() === 'plan') { autoTried = true; renderPlan(); } else { renderCartList(); renderCover(); renderResults(); renderBar(); } }
    else if (a === 'browse-more') browse(false);
    else if (a === 'browse-retry') browse(true);
    else if (a === 'mode') { state.schedule.mode = btn.dataset.value; state.schedule.respreadFrom = null; save(); if (current() === 'plan') renderPlan(); else renderSchedule(); }
    else if (a === 'gift-done') giftDone(btn.dataset.key);
    else if (a === 'gift-undo') giftUndo(btn.dataset.key);
    else if (a === 'copy') copyAmount(Number(btn.dataset.amount));
    else if (a === 'copy-fam') { const v = Number(btn.dataset.amount); const code = btn.dataset.code; const txt = code === 'PKR' ? String(Math.round(v)) : v.toFixed(2); navigator.clipboard.writeText(txt).then(() => toast(`Copied ${fmtIn(v, code)}.`), () => toast(fmtIn(v, code))); }
    else if (a === 'talk-open') { state.welcomed = true; save(); route(); setTimeout(() => { const t = $('#talk'); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#talk-text').focus(); } }, 50); }
    else if (a === 'mic') toggleMic();
    else if (a === 'talk-go') talkGo();
    else if (a === 'talk-drop') { if (heard) { dropFact(btn.dataset.k); showHeard(); } }
    else if (a === 'talk-apply') talkApply(btn.dataset.next);
    else if (a === 'talk-reset') { heard = null; $('#talk-result').innerHTML = ''; $('#talk-text').value = ''; $('#talk-text').focus(); }
    else if (a === 'swaps-ok') { state.swaps.forEach((x) => { x.seen = true; }); save(); route(); }
    else if (a === 'locate') locate();
    else if (a === 'fam-add') { famRows().push({ name: '', people: 1 }); save(); renderFamilyCard(); }
    else if (a === 'fam-remove') { famRows().splice(Number(btn.dataset.i), 1); save(); renderFamilyCard(); }
    else if (a === 'fam-share') shareFamily();
    else if (a === 'fam-me') { famMe = Number(btn.dataset.i); renderFamilyView(); }
    else if (a === 'fam-given') { const k = btn.dataset.k; state.familyGiven[k] = !state.familyGiven[k]; save(); renderFamilyView(); }
    else if (a === 'respread') respread();
    else if (a === 'hide') { state.hideAmounts = !state.hideAmounts; save(); applyHide(); route(); }
    else if (a === 'welcome') { state.welcomed = true; save(); route(); }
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
    syncSym();
  }
  function syncSym() { $$('.sym, .money > span:first-child:not(:only-child)').forEach((el) => { if (el.nextElementSibling && el.nextElementSibling.tagName === 'INPUT') el.textContent = C().sym; }); }

  // ---------- 1. start ----------
  function renderPeople() { $$('.people-out').forEach((o) => { o.textContent = Number(state.fitr.people) || 0; }); }
  // Quick form: when a fast was broken on purpose, ask right there: fast 60 days (the default) or feed 60 people.
  function syncKaff() {
    const box = $('#q-kaff'); if (!box) return;
    const reason = $('#q-fast-reason').value;
    const sch = state.settings.school;
    box.hidden = !(reason === 'intercourse' || (reason === 'ateDeliberately' && sch !== 'shafii' && sch !== 'hanbali'));
    $$('#q-kaff [data-action="q-kaff"]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'feed') === !!state.fasts.cannotFast60)));
  }
  function renderStart() {
    const st = $('#start-status');
    st.innerHTML = state.cart.length ? `<div class="welcome-back"><span>Welcome back. Your plan is saved.</span><a class="btn small primary" href="#plan">Open my plan</a></div>` : '';
    const sel = $('#q-fast-reason');
    if (!sel.options.length) sel.innerHTML = Object.keys(R.FAST_REASONS).map((k) => `<option value="${k}">${esc(SHORT_REASON[k][0].toUpperCase() + SHORT_REASON[k].slice(1))}</option>`).join('');
    const g = state.zakat.goldItems[0];
    if (g && document.activeElement !== $('#q-gold')) { $('#q-gold').value = g.grams; $('#q-gold-unit').value = 'gram'; $('#q-gold-karat').value = String(g.karat); }
    const fg = state.fasts.groups[0];
    if (fg && document.activeElement !== $('#q-fast-days')) { $('#q-fast-days').value = fg.days; sel.value = fg.reason; }
    renderPeople();
    syncKaff();
  }
  // "Prefer to tap?": the four quick answers become the plan.
  function quickGo() {
    const grams = num($('#q-gold').value) * (Lsn.UNIT_GRAMS[$('#q-gold-unit').value] || 1);
    const others = state.zakat.goldItems.slice(1);
    if (grams > 0) {
      state.zakat.goldItems = [{ grams: String(r2(grams)), karat: Number($('#q-gold-karat').value) || 22, worn: (state.zakat.goldItems[0] || {}).worn || false }].concat(others);
    } else state.zakat.goldItems = others;
    const days = Math.round(num($('#q-fast-days').value));
    const reason = $('#q-fast-reason').value || 'temporary';
    if (days > 0) { state.fasts.groups = [{ days: String(days), reason }].concat(state.fasts.groups.slice(1)); state.applies.fasts = 'yes'; }
    else { state.fasts.groups = state.fasts.groups.slice(1); if (!state.fasts.groups.length) state.applies.fasts = 'no'; }
    const z = state.zakat;
    const hasWealth = ['cash', 'owedToYou', 'crypto', 'businessStock', 'shares', 'retirement', 'silverGrams'].some((k) => num(z[k]) > 0) || z.goldItems.length;
    state.applies.wealth = hasWealth ? 'yes' : 'no';
    state.welcomed = true;
    if (!sum(owed())) { save(); toast('Nothing is owed from those answers. Add your savings, people for Zakat al-Fitr, or missed fasts.', 4500); return; }
    save(); go('plan');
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
  // Where a price comes from: Ada's default (with its date) or the one you typed.
  function priceNote(metal) {
    const k = metal === 'gold' ? 'goldPerGram' : 'silverPerGram';
    const p = `${fmt(state.settings[k])}/g`;
    const name = metal === 'gold' ? 'Gold (24k)' : 'Silver';
    return state.touched[k] ? `${name} ${p}, your price` : `${name} ${p}, price as of ${PRICES_DATE}`;
  }
  // A short note under some lines of the Zakat working.
  function lineNote(label) {
    if (label === 'Gold') return `<li class="note">${priceNote('gold')}</li>`;
    if (label === 'Silver') return `<li class="note">${priceNote('silver')}</li>`;
    if (label === 'Retirement accounts') {
      const m = state.zakat.retirementMethod;
      if (m === 'accessible') return `<li class="note">Counted after withdrawal penalty. Some scholars count the full value. <button class="link" data-action="ret-full">Count the full value</button></li>`;
      if (m === 'full') return `<li class="note">Counted at full value. Others count only what you could take out after penalty. <button class="link" data-action="ret-after">Count after penalty</button></li>`;
    }
    return '';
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
      `<button class="nisab-opt ${z.basis === k ? 'on' : ''}" data-action="nisab" data-basis="${k}" aria-pressed="${z.basis === k}"><b>${t}: ${fmt(v)}</b>${s}</button>`).join('') +
      `<p class="muted small price-note"><span>${priceNote('gold')}</span> · <span>${priceNote('silver')}</span></p>`;
    let res;
    if (!z.net && !z.lines.length) res = '<p class="muted">Add what you own above to see your Zakat.</p>';
    else if (!z.meetsNisab) res = `<div class="big">No Zakat due</div><p class="muted small">What you own (${fmt(z.net)}) is below the nisab of ${fmt(z.threshold)}.</p>`;
    else res = `<div class="big">${fmt(z.due)}</div><p class="muted small">2.5% of ${fmt(z.net)}</p>`;
    const lines = z.lines.map((l) => `<li><span>${esc(l.label)}</span><span>${fmt(l.amount)}</span></li>` + lineNote(l.label))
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
      if (r.kaffarahDays) parts.push(state.fasts.cannotFast60 ? `Kaffarah: feed 60 people${r.kaffarahDays > 1 ? ` for each of the ${r.kaffarahDays} fasts` : ''} (${fmt(r.kaffarah)})` : `Kaffarah: fast 60 days in a row${r.kaffarahDays > 1 ? ` for each of the ${r.kaffarahDays} fasts` : ''}`);
      if (!r.kaffarahDays && (r.reason === 'ateDeliberately' || r.reason === 'intercourse') && f.kaffarahDays) parts.push('this is covered by the one Kaffarah above');
      if (!parts.length) parts.push('Nothing to do');
      const verdict = parts.join(', and ');
      return `<div class="fast-item">
        <div><span class="muted small">${r.days} day${r.days > 1 ? 's' : ''} · ${esc(R.FAST_REASONS[r.reason] || '')}</span><div class="verdict">${esc(verdict.charAt(0).toUpperCase() + verdict.slice(1))}</div></div>
        <span class="why">${r.notes.map(esc).join('<br>')}</span>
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
      (f.kaffarahDays ? `<label class="check"><input type="checkbox" data-action="cannot-fast" ${state.fasts.cannotFast60 ? 'checked' : ''} /> <span>I truly can’t fast 60 days in a row (for example, health), so I’ll feed 60 people instead${f.kaffarahDays > 1 ? ' for each' : ''} (${fmt(f.kaffarah)}). Only then is there anything to pay.</span></label>` : '') +
      (f.makeUp ? counter('Make-up fasts done', 'madeUp', state.fasts.madeUp, f.makeUp) : '') +
      (kDays && !state.fasts.cannotFast60 ? counter('Kaffarah days fasted', 'kaffarahDone', state.fasts.kaffarahDone, kDays) : '') +
      (o.fidya + o.kaffarah ? `<p class="fast-sum"><b>To pay for missed fasts: ${fmt(o.fidya + o.kaffarah)}</b></p>`
        : `<p class="fast-sum"><b>Nothing to pay.</b> ${f.kaffarahDays || f.makeUp ? 'You fast instead: that’s what’s asked of you here.' : ''}</p>`);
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
    const when = eid.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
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
    if (!amount) { toast('Enter the amount you gave, then tap Add.'); return; }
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
    return { type: 'sadaqah', amount: roundNice(25 * C().rate) };
  }
  function roundNice(v) { const u = v >= 1000 ? 100 : v >= 100 ? 5 : 1; return Math.round(v / u) * u; }
  function addToCart(c, type, amount, why) {
    const existing = state.cart.find((x) => x.campaign.id === String(c.id) && x.type === type);
    if (existing) existing.amount = roundCur(num(existing.amount) + amount);
    else state.cart.push({ id: uid(), campaign: slim(c), type, amount: roundCur(amount), why: why || '', cur: cur() });
  }
  // After a currency change, keep each cart gift (and gifts marked given from the plan) the same share of what is owed.
  function rescaleGiving(before) {
    const now = owed();
    const fx = C().rate / (CURRENCIES[before.code] || CURRENCIES.USD).rate;
    const factor = (t) => (TYPES.includes(t) && before.owed[t] > 0 && now[t] > 0 ? now[t] / before.owed[t] : fx);
    state.cart.forEach((i) => { i.amount = roundCur(num(i.amount) * factor(i.type)); i.cur = cur(); });
    state.payments.forEach((p) => { if (p.scheduled) p.amount = roundCur(num(p.amount) * factor(p.type)); });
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
        <div>${campLink(i.campaign)}<div class="o" translate="no">${esc(i.campaign.org)}</div>${i.why ? `<div class="why">${esc(i.why)}</div>` : ''}</div>
        <select data-cart-type="${esc(i.id)}" aria-label="Counts as">${allowed.map((t) => `<option value="${t}" ${t === i.type ? 'selected' : ''}>${LABEL[t]}</option>`).join('')}</select>
        <div class="money"><span class="sym">${esc(C().sym)}</span><input inputmode="decimal" data-cart-amount="${esc(i.id)}" value="${esc(fmtAmt(num(i.amount)))}" aria-label="Amount" /></div>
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
    const sn = $('#cart-swaps'); if (sn) sn.innerHTML = swapNoticeHtml();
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
        <div class="org" translate="no">${esc(c.org)}</div>
        ${campLink(c)}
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
    else if (browseState.error) html += '<p class="error">Campaigns couldn’t load. If Ada was asleep, it can take a minute to wake up. <button class="link" data-action="browse-retry">Try again</button></p>';
    else if (!browseState.items.length) html += '<p class="error">No campaigns match. ' + ($('#browse-zakat').checked ? 'Try a different search, or untick “Zakat-eligible only” to see campaigns for Sadaqah.' : 'Try a different search.') + '</p>';
    el.innerHTML = html;
    $('#browse-more').hidden = browseState.loading || browseState.error || !browseState.hasMore;
  }

  let suggesting = false;
  async function suggest(quiet) {
    if (suggesting) return;
    suggesting = true;
    try { await suggestInner(quiet); } finally { suggesting = false; if (current() === 'plan') renderPlan(); }
  }
  async function suggestInner(quiet) {
    if (state.prefs.text) {
      const parsed = P.parseIntentKeywords(state.prefs.text);
      parsed.causes.forEach((c) => { if (!state.prefs.causes.includes(c)) state.prefs.causes.push(c); });
      parsed.countries.forEach((c) => { if (!state.prefs.countries.includes(c)) state.prefs.countries.push(c); });
      renderPrefs();
    }
    const todo = TYPES.filter((t) => uncovered(t) > 0);
    if (!todo.length) { if (quiet) return; toast(sum(owed()) > 0 ? 'Your cart already covers everything you owe. Tap Continue to choose your nights.' : 'Nothing to give yet. Go back to What I owe and fill in what applies.', 4500); return; }
    const btn = $('[data-action="suggest"]') || document.createElement('button');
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
        const plan = P.buildPlan({ amount: uncovered(t), type: t, prefs: state.prefs, campaigns: pool, currency: cur(), rate: C().rate });
        plan.picks.forEach((p) => { addToCart(p.campaign, t, p.amount, p.reasons.join(' · ')); added++; });
      } catch (e) { failed = true; }
    }
    btn.disabled = false; btn.textContent = 'Suggest campaigns';
    save(); renderCartList(); renderCover(); renderResults(); renderBar();
    if (added) toast(quiet ? `Ada picked ${added} campaign${added > 1 ? 's' : ''} for you` : `Added ${added} campaign${added > 1 ? 's' : ''} to your cart`);
    else toast(failed ? 'Campaigns couldn’t load. Check your connection, wait a moment, then tap Suggest campaigns again.' : 'No campaigns match those choices. Untick a cause or place, then tap Suggest campaigns again.', 5000);
  }

  // ---------- 5. when to give ----------
  const DAY = 86400000;
  function nightDate(n) {
    const start = localDate(state.settings.ramadanStart);
    if (!start) return null;
    const d = new Date(start); d.setDate(d.getDate() + n - 2); // night n begins the evening before fast n
    return d;
  }
  const dayLabel = (d) => (d ? d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }) : '');
  // The giving night we are in now: after midnight still counts as the night before.
  function nightNow() {
    const t = new Date(); if (t.getHours() < 5) t.setDate(t.getDate() - 1);
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    for (const n of P.NIGHTS) { const nd = nightDate(n); if (nd && nd.getTime() === d.getTime()) return n; }
    return null;
  }
  function giveNights() { return state.schedule.mode === 'now' ? [] : P.nightsFor(state.schedule.mode); }
  function plannedGifts() {
    // { night -> [{ key, itemId, campaign, type, amount }] }
    const nights = giveNights();
    const map = {}; nights.forEach((n) => { map[n] = []; });
    if (!nights.length) return map;
    const items = state.cart.filter((i) => num(i.amount) > 0);
    const byId = {}; items.forEach((i) => { byId[i.id] = i; });
    const gift = (n, id, amount) => ({ key: `gift-${n}-${id}`, itemId: id, campaign: byId[id].campaign, type: byId[id].type, amount: r2(amount) });
    // Zakat al-Fitr goes whole on the first night, well before Eid.
    items.filter((i) => i.type === 'fitr').forEach((i) => map[nights[0]].push(gift(nights[0], i.id, num(i.amount))));
    const spread = P.assignNights(items.filter((i) => i.type !== 'fitr').map((i) => ({ id: i.id, amount: num(i.amount) })),
      { mode: state.schedule.mode, boost: boostLvl(), minPiece: 5 * C().rate });
    nights.forEach((n) => (spread[n] || []).forEach((g) => map[n].push(gift(n, g.id, g.amount))));
    // Missed nights moved forward: undone gifts before `from` are spread over the nights left.
    const from = state.schedule.respreadFrom;
    if (from && nights.some((n) => n >= from)) {
      const done = givenKeys();
      const carry = {};
      const fitrCarry = {};
      nights.filter((n) => n < from).forEach((n) => {
        map[n] = map[n].filter((g) => {
          if (done.has(g.key)) return true;
          const bucket = g.type === 'fitr' ? fitrCarry : carry;
          bucket[g.itemId] = r2((bucket[g.itemId] || 0) + g.amount); return false;
        });
      });
      // Missed Zakat al-Fitr never waits: it goes whole on the first night left.
      const firstLeft = nights.find((n) => n >= from);
      Object.keys(fitrCarry).forEach((id) => map[firstLeft].unshift({ key: `gift-r${from}-${firstLeft}-${id}`, itemId: id, campaign: byId[id].campaign, type: 'fitr', amount: fitrCarry[id], moved: true }));
      const moved = P.assignNights(Object.keys(carry).map((id) => ({ id, amount: carry[id] })),
        { mode: state.schedule.mode, boost: boostLvl(), minPiece: 5 * C().rate, from });
      Object.keys(moved).forEach((n) => moved[n].forEach((g) => {
        const k = `gift-r${from}-${n}-${g.id}`;
        map[n].push({ key: k, itemId: g.id, campaign: byId[g.id].campaign, type: byId[g.id].type, amount: r2(g.amount), moved: true });
      }));
    }
    return map;
  }
  function respread() {
    const tn = nightNow();
    const nights = giveNights();
    const from = nights.find((n) => n >= (tn || 0) && nightDate(n) >= today()) || nights[nights.length - 1];
    state.schedule.respreadFrom = from; save(); rerenderGiving();
    toast(`Done. What you missed is now spread over night ${from} onwards.`, 3500);
  }
  function givenKeys() { return new Set(state.payments.filter((p) => p.scheduled).map((p) => p.scheduled)); }
  function planStats() {
    const map = plannedGifts();
    const given = givenKeys();
    const nights = giveNights().filter((n) => map[n].length);
    const doneNights = nights.filter((n) => map[n].every((g) => given.has(g.key)));
    return { map, given, nights, doneNights };
  }
  function giftRow(g, given, big) {
    const done = given.has(g.key);
    const other = inCampaignCurrency(g.amount, g.campaign.currency);
    const pay = done ? state.payments.find((p) => p.scheduled === g.key) : null;
    const shown = pay && pay.campaign && pay.campaign.title ? pay.campaign : g.campaign; // what it was actually given to
    const due = g.type === 'fitr' && !done ? `<span class="due-tag">Due before Eid${eidLabel() ? ` (${esc(eidLabel())})` : ''}</span>` : '';
    return `<div class="gift ${done ? 'is-done' : ''} ${big ? 'big' : ''}">
      <div class="gift-main">${campLink(shown)}
        <div class="k">${LABEL[g.type]}${due ? ' ' + due : ''}${other && !done ? ` · ${esc(other)} on the campaign page` : ''}</div></div>
      <span class="a">${fmt(g.amount)}</span>
      <div class="gift-actions">${done
        ? `<span class="done-tag">Given ✓</span> <button class="link" data-action="gift-undo" data-key="${esc(g.key)}">Undo</button>`
        : `<a class="btn small primary" href="${esc(safeLink(g.campaign.url))}" target="_blank" rel="noopener">Give</a>
           <button class="btn small" data-action="copy" data-amount="${g.amount}">Copy amount</button>
           <button class="btn small" data-action="gift-done" data-key="${esc(g.key)}">Done</button>`}</div>
    </div>`;
  }
  function renderSchedule() {
    const mode = state.schedule.mode;
    const opt = (v, t, d) => `<button class="${mode === v ? 'on' : ''}" data-action="mode" data-value="${v}" aria-pressed="${mode === v}"><b>${t}</b>${d}</button>`;
    const first = giveNights()[0];
    const fd = first ? nightDate(first) : null;
    const days = fd ? Math.round((fd - today()) / DAY) : null;
    $('#schedule-head').innerHTML = `<h2>When do you want to give?</h2>
      <div class="mode three">
        ${opt('every', 'Every night', 'Nights 21 to 29')}
        ${opt('odd', 'Odd nights', '21, 23, 25, 27 and 29')}
        ${opt('now', 'All at once', 'Give everything now')}
      </div>
      ${mode !== 'now' ? boostHtml() : ''}
      <details class="tip"><summary>Why the last 10 nights?</summary><p>Laylat al-Qadr, the Night of Power, is better than a thousand months. The Prophet ﷺ told us to seek it in the odd nights of the last ten. Giving a little every night means you don't miss it.</p></details>
      ${mode !== 'now' && state.cart.length ? `<div class="remind">
        <div class="remind-text"><b>A reminder at Maghrib</b><span class="muted small">${days > 0 ? `Your first giving night is in <b>${days} day${days === 1 ? '' : 's'}</b>. ` : ''}Each giving night your calendar says, for example, “Night 23 tonight: 2 gifts”, right at sunset.</span></div>
        <div class="remind-row"><label class="field slim"><span>Where you’ll be</span><select data-place aria-label="Your city, for Maghrib time">${placeOptions()}</select></label>
          <button class="link" data-action="locate">Use my location</button></div>
        ${maghribPreview()}
        <button class="btn small primary" data-action="calendar">Add reminders to my calendar</button>
      </div>` : ''}`;
    if (!state.cart.length) {
      $('#schedule-list').innerHTML = '<div class="card empty-card"><p>Your giving cart is empty, so there’s nothing to plan yet.</p><a class="btn primary" href="#cart">Go to my cart</a></div>';
      return;
    }
    const given = givenKeys();
    const notes = swapNoticeHtml() + fitrWarningHtml();
    if (mode !== 'now') {
      const { map } = planStats();
      const tn = nightNow();
      $('#schedule-list').innerHTML = notes + `<p class="muted small how">Each night: tap Give, give on LaunchGood, then come back and tap Done. One or two gifts a night.</p>` +
        giveNights().filter((n) => map[n].length).map((n) => {
          const total = r2(map[n].reduce((s, g) => s + g.amount, 0));
          const done = map[n].every((g) => given.has(g.key));
          return `<div class="card night ${done ? 'given' : ''} ${tn === n ? 'tonight' : ''}">
            <div class="night-head"><h2>Night ${n}</h2>${tn === n ? '<span class="star">Tonight</span>' : n % 2 ? '<span class="star">Odd night ★</span>' : ''}<span class="when">${esc(dayLabel(nightDate(n)))} evening (expected)</span></div>
            ${map[n].map((g) => giftRow(g, given)).join('')}
            <div class="night-foot"><b>${fmt(total)}</b>${done ? '<span class="done-tag">Night done ✓</span>' : `<span class="muted small">${map[n].length} gift${map[n].length > 1 ? 's' : ''}</span>`}</div>
          </div>`;
        }).join('');
    } else {
      const rows = state.cart.filter((i) => num(i.amount)).map((i) => giftRow({ key: 'item-' + i.id, itemId: i.id, campaign: i.campaign, type: i.type, amount: num(i.amount) }, given));
      $('#schedule-list').innerHTML = notes + `<p class="muted small how">Tap <b>Give</b>, give on LaunchGood, then come back and tap <b>Done</b>.</p><div class="card">${rows.join('')}</div>`;
    }
  }
  function findGift(key) {
    if (key.startsWith('item-')) { const i = state.cart.find((x) => 'item-' + x.id === key); return i && { key, type: i.type, amount: num(i.amount), campaign: i.campaign }; }
    const { map } = planStats();
    for (const n of Object.keys(map)) { const g = map[n].find((x) => x.key === key); if (g) return g; }
    return null;
  }
  function giftDone(key) {
    const g = findGift(key);
    if (!g || givenKeys().has(key)) return;
    state.payments.push({ id: uid(), type: g.type, amount: g.amount, where: 'LaunchGood', scheduled: key, date: new Date().toISOString().slice(0, 10),
      campaign: g.campaign ? { title: g.campaign.title, url: g.campaign.url } : undefined });
    save(); rerenderGiving(); renderBar(); toast('Given. May Allah accept it from you.');
  }
  function giftUndo(key) { state.payments = state.payments.filter((p) => p.scheduled !== key); save(); rerenderGiving(); renderBar(); }
  function rerenderGiving() { if (current() === 'schedule') renderSchedule(); if (current() === 'tonight') renderTonight(); if (current() === 'done') renderDone(); }
  async function copyAmount(v) {
    const text = cur() === 'PKR' ? String(Math.round(v)) : Number(v).toFixed(2);
    try { await navigator.clipboard.writeText(text); toast(`Copied ${fmt(v)}. Paste it on LaunchGood.`); }
    catch (e) { toast(`Amount: ${fmt(v)}`); }
  }

  function appUrl(hash) { return location.origin + location.pathname + (hash || ''); }
  function downloadCalendar() {
    if (!nightDate(21)) { toast('Add the first day of Ramadan under “Today’s prices and amounts” in What I owe, then try again.', 5000); return; }
    const map = plannedGifts();
    const pad = (x) => String(x).padStart(2, '0');
    const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const now = new Date();
    const utc = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
    const link = appUrl('#tonight');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ada//Ramadan giving//EN', 'CALSCALE:GREGORIAN'];
    Object.keys(map).map(Number).filter((n) => map[n].length).forEach((n) => {
      const d = nightDate(n); if (!d) return;
      const m = maghribAt(d);
      let start; let end;
      if (m) { start = utcStamp(m); end = utcStamp(new Date(m.getTime() + 30 * 60000)); }
      else { d.setHours(20, 0, 0, 0); const e = new Date(d); e.setHours(21); start = stamp(d); end = stamp(e); }
      const total = r2(map[n].reduce((s, g) => s + g.amount, 0));
      const k = map[n].length;
      const hasFitr = map[n].some((g) => g.type === 'fitr');
      const desc = [`Open tonight's list: ${link}`, ''].concat(map[n].map((g) => `${fmt(g.amount)} · ${g.campaign.title} (${LABEL[g.type]}${g.type === 'fitr' ? ', due before Eid' : ''})`)).join('\n');
      lines.push('BEGIN:VEVENT', `UID:settled-night-${n}-${utc}@settled`, `DTSTAMP:${utc}`, `DTSTART:${start}`, `DTEND:${end}`,
        `SUMMARY:${icsEsc(tx(`Night ${n} tonight: ${k} gift${k > 1 ? 's' : ''}${state.hideAmounts ? '' : ' · ' + fmt(total)}${hasFitr ? ' (incl. Zakat al-Fitr)' : ''}`))}`, `DESCRIPTION:${icsEsc(desc)}`, `URL:${link}`,
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(`Night ${n} giving`)}`, 'END:VALARM', 'END:VEVENT');
    });
    // A last check for Zakat al-Fitr, two days before Eid.
    const eid = localDate(state.settings.eidDate);
    if (eid && owed().fitr > 0) {
      const d = new Date(eid); d.setDate(d.getDate() - 2);
      const m = maghribAt(d) || new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20);
      lines.push('BEGIN:VEVENT', `UID:settled-fitr-${utc}@settled`, `DTSTAMP:${utc}`, `DTSTART:${utcStamp(m)}`, `DTEND:${utcStamp(new Date(m.getTime() + 30 * 60000))}`,
        `SUMMARY:${icsEsc('Zakat al-Fitr: is it given? It’s due before Eid prayer')}`, `DESCRIPTION:${icsEsc(`Check in Ada: ${link}`)}`, `URL:${link}`,
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Zakat al-Fitr due before Eid', 'END:VALARM', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'ada-giving-nights.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Open the file to add the reminders to your calendar', 3500);
  }

  // ---------- tonight ----------
  const NIGHT_SCENE = `<svg class="scene" viewBox="0 0 600 180" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F2E21"/><stop offset="1" stop-color="#1D4B35"/></linearGradient><mask id="m1"><rect width="600" height="180" fill="#fff"/><circle cx="494" cy="50" r="26" fill="#000"/></mask></defs><rect width="600" height="180" fill="url(#g1)"/><circle cx="480" cy="58" r="30" fill="#F3E7C4" mask="url(#m1)"/><g fill="#F3E7C4"><path d='M70 33l2.0 5.0 5.0 2.0-5.0 2.0-2.0 5.0-2.0-5.0-5.0-2.0 5.0-2.0z' opacity='0.9'/><path d='M150 66l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z' opacity='0.6'/><path d='M250 25l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z' opacity='0.8'/><path d='M330 58.5l1.0 2.5 2.5 1.0-2.5 1.0-1.0 2.5-1.0-2.5-2.5-1.0 2.5-1.0z' opacity='0.5'/><path d='M400 22l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z' opacity='0.7'/><path d='M560 86l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z' opacity='0.6'/><path d='M205 92l0.8 2.2 2.2 0.8-2.2 0.8-0.8 2.2-0.8-2.2-2.2-0.8 2.2-0.8z' opacity='0.45'/></g><path d="M0 180V140h40v-20a20 20 0 0 1 40 0v20h30V96l6-12 6 12v44h40v-30a34 34 0 0 1 68 0v30h30v-16a16 16 0 0 1 32 0v16h40V90l6-12 6 12v50h44v-22a24 24 0 0 1 48 0v22h40v-14a14 14 0 0 1 28 0v14h40V100l6-12 6 12v40h36v40z" fill="#0A2017" opacity=".35"/><path d="M0 180v-22h60a26 26 0 0 1 52 0h70v-34l5-10 5 10v34h60a44 44 0 0 1 88 0h60v-28l5-10 5 10v28h70a24 24 0 0 1 48 0h72v22z" fill="#0A2017" opacity=".6"/></svg>`;
  function renderTonight() {
    const el = $('#tonight-body');
    if (!state.cart.length || state.schedule.mode === 'now') {
      el.innerHTML = `<div class="card empty-card"><h1>Tonight’s giving</h1><p>${state.cart.length ? 'You chose to give all at once.' : 'You don’t have a giving plan yet.'}</p><a class="btn primary" href="${state.cart.length ? '#schedule' : '#start'}">${state.cart.length ? 'See my list' : 'Make my plan'}</a></div>`;
      return;
    }
    const { map, given, nights, doneNights } = planStats();
    const tn = nightNow();
    const first = nights[0];
    const fd = first ? nightDate(first) : null;
    const days = fd ? Math.round((fd - today()) / DAY) : 0;
    let focus = tn && map[tn] && map[tn].length ? tn : null;
    let head;
    if (focus) head = `<span class="eyebrow">Tonight · ${esc(dayLabel(nightDate(focus)))}</span><h1>Night ${focus}</h1>`;
    else if (days > 0) { focus = first; head = `<span class="eyebrow">Your first giving night is in ${days} day${days === 1 ? '' : 's'}</span><h1>Night ${first}: a preview</h1>`; }
    else {
      const next = nights.find((n) => nightDate(n) > today() && !map[n].every((g) => given.has(g.key)));
      focus = next || null;
      head = next ? `<span class="eyebrow">Nothing planned tonight · Next: ${esc(dayLabel(nightDate(next)))}</span><h1>Night ${next}</h1>` : '<h1>Your nights are over</h1>';
    }
    const missed = nights.filter((n) => n !== focus && nightDate(n) < today() && !map[n].every((g) => given.has(g.key)));
    const total = focus ? r2(map[focus].reduce((s, g) => s + g.amount, 0)) : 0;
    el.innerHTML = `${statusCardHtml().replace('<a class="btn primary" href="#tonight">Give tonight</a>', '').replace('<a class="btn primary" href="#tonight">See my nights</a>', '').replace('<a class="btn primary" href="#tonight">Give now</a>', '')}<div class="card tonight-card"><div class="night-sky">${NIGHT_SCENE}<div class="night-sky-text">${head}</div></div>
        ${focus ? `<p class="lede">${map[focus].length} gift${map[focus].length > 1 ? 's' : ''} · <b>${fmt(total)}</b>. Tap Give, give on LaunchGood, then come back and tap Done.</p>
        ${map[focus].map((g) => giftRow(g, given, true)).join('')}
        ${map[focus].every((g) => given.has(g.key)) ? '<p class="next-step"><span>Done</span> That’s tonight given. May Allah accept it from you.</p>' : ''}` : ''}
        <div class="nights-progress"><div class="bar-track"><i style="width:${nights.length ? Math.round((doneNights.length / nights.length) * 100) : 0}%"></i></div>
        <span class="muted small">${doneNights.length} of ${nights.length} nights done</span></div>
      </div>
      ${missed.length ? `<div class="card"><h2>Missed a night?</h2><p class="muted small">It’s not too late. Give them now, or spread them over the nights you have left.</p><div class="done-actions left"><button class="btn small primary" data-action="respread">Spread over the nights left</button></div>${missed.map((n) => map[n].filter((g) => !given.has(g.key)).map((g) => giftRow(g, given)).join('')).join('')}</div>` : ''}
      <div class="center"><a class="btn" href="#schedule">See all nights</a> <a class="btn ghost" href="#done">My progress</a></div>
      <p class="muted small center">Tip: add Ada to your home screen. Your plan is saved on this phone.</p>`;
  }

  // ---------- status card (top of Done, Tonight and Start) ----------
  function nextNightInfo() {
    if (!state.cart.length || state.schedule.mode === 'now') return null;
    const st = planStats();
    const n = st.nights.find((x) => !st.map[x].every((g) => st.given.has(g.key)) && nightDate(x) >= today()) ||
              st.nights.find((x) => !st.map[x].every((g) => st.given.has(g.key)));
    if (!n) return null;
    const days = Math.round((nightDate(n) - today()) / DAY);
    const amount = r2(st.map[n].reduce((s2, g) => s2 + (st.given.has(g.key) ? 0 : g.amount), 0));
    return { n, days, amount, tonight: nightNow() === n };
  }
  function statusCardHtml() {
    const totalOwed = sum(owed());
    if (!totalOwed) return '';
    const left = sum(leftBy(true));
    let line; let btn;
    if (left === 0) { line = 'Everything is given. Alhamdulillah.'; btn = '<a class="btn primary" href="#done">See my Ada card</a>'; }
    else if (!state.cart.length) { line = 'Next: choose where your giving goes.'; btn = '<a class="btn primary" href="#cart">Choose campaigns</a>'; }
    else if (state.schedule.mode === 'now') { line = 'Next: give the rest, all at once.'; btn = '<a class="btn primary" href="#schedule">Give now</a>'; }
    else {
      const nx = nextNightInfo();
      if (!nx) { line = 'Next: see your list.'; btn = '<a class="btn primary" href="#schedule">See my list</a>'; }
      else if (nx.tonight) { line = `Tonight is night ${nx.n}: <b>${fmt(nx.amount)}</b>.`; btn = '<a class="btn primary" href="#tonight">Give tonight</a>'; }
      else if (nx.days > 0) { line = `Next: night ${nx.n}, in ${nx.days} day${nx.days === 1 ? '' : 's'} (${esc(dayLabel(nightDate(nx.n)))}): <b>${fmt(nx.amount)}</b>.`; btn = '<a class="btn primary" href="#tonight">See my nights</a>'; }
      else { line = `Night ${nx.n} is waiting: <b>${fmt(nx.amount)}</b>.`; btn = '<a class="btn primary" href="#tonight">Give now</a>'; }
    }
    const pct = Math.min(100, Math.round(((totalOwed - left) / totalOwed) * 100));
    return (current() === 'schedule' ? '' : swapNoticeHtml() + fitrWarningHtml()) + `<div class="card status-card">
      <div class="status-top"><div><span class="muted small">Left to give</span><div class="big-amount">${fmt(left)}</div></div>
        <div class="ring" style="--p:${pct}"><span>${pct}%</span></div></div>
      <p class="status-line">${line}</p>${btn}</div>`;
  }

  // ---------- 6. done: the Ada card ----------
  const HIJRI_YEAR = 1448; // Ramadan 2027
  function obligationRows() {
    const o = owed(); const p = paid(true); const c = cartBy();
    return TYPES.filter((t) => o[t] > 0).map((t) => {
      const left = Math.max(0, r2(o[t] - p[t]));
      const state2 = left === 0 ? 'ok' : p[t] > 0 ? 'part' : c[t] > 0 ? 'plan' : 'calc';
      const word = { ok: 'Settled', part: 'Partly given', plan: 'Planned', calc: 'Worked out' }[state2];
      return { t, label: LABEL[t], state: state2, word, owed: o[t], paid: p[t] };
    });
  }
  function renderDone() {
    const totalOwed = sum(owed());
    const left = sum(leftBy(true));
    const p = paid(true);
    if (!totalOwed) {
      $('#done-body').innerHTML = `<div class="card done-hero"><h1>Nothing owed yet</h1><p class="lede">Start by working out what you owe. It takes about 5 minutes.</p><div class="done-actions"><a class="btn primary" href="#start">Start</a></div></div>`;
      return;
    }
    const rows = obligationRows();
    const settled = left === 0;
    const tick = (ok) => ok ? '<span class="tick on" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7"/></svg></span>' : '<span class="tick" aria-hidden="true"></span>';
    const card = `<div class="card settled-card ${settled ? 'is-settled' : ''}">
      <div class="sc-head"><span class="brand-mark ${settled ? '' : 'pending'}" aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="15"/><path d="M10 16.5l4 4 8-9"/></svg></span>
        <div><b>${settled ? 'All settled' : 'My Ramadan giving'}</b><span>Ramadan ${HIJRI_YEAR}</span></div></div>
      <ul class="sc-rows">${rows.map((r) => `<li>${tick(r.state === 'ok')}<span class="sc-name">${r.label}</span><span class="status ${r.state}">${r.word}</span>
        <span class="sc-amt">${fmt(r.paid)} of ${fmt(r.owed)}</span></li>`).join('')}</ul>
      ${settled
        ? `<p class="sc-foot">Your Ramadan dues are settled. May Allah accept it from you.${p.sadaqah ? ` Plus ${fmt(p.sadaqah)} of extra charity.` : ''}</p>
`
        : `<p class="sc-foot">${rows.filter((r) => r.state === 'ok').length} of ${rows.length} settled. Each tick turns green once it’s all given.</p>`}
    </div>`;
    const next = settled ? '' : `<div class="card"><h2>What happens next</h2><ol class="next-list">
        <li>Add the reminders to your calendar, so you get a nudge each giving night. ${state.cart.length && state.schedule.mode !== 'now' ? '<button class="link" data-action="calendar">Add reminders</button>' : ''}</li>
        <li>On each night, open Ada. It opens straight to that night’s list.</li>
        <li>Tap Give, give on LaunchGood, come back and tap Done. About a minute.</li>
        <li>When every tick is green, your Ramadan giving is settled.</li>
      </ol></div>`;
    const verse = `<figure class="verse card">
        <p class="ar" lang="ar" dir="rtl">ٱلَّذِينَ يُنفِقُونَ أَمْوَٰلَهُم بِٱلَّيْلِ وَٱلنَّهَارِ سِرًّا وَعَلَانِيَةً فَلَهُمْ أَجْرُهُمْ عِندَ رَبِّهِمْ وَلَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ</p>
        <blockquote class="verse-en" translate="no">“Those who spend their wealth by night and day, by stealth and openly, verily their reward is with their Lord, and no fear shall come upon them neither shall they grieve.”</blockquote>
        <figcaption>Al-Baqarah 2:274</figcaption>
      </figure>`;
    $('#done-body').innerHTML = (settled ? '' : statusCardHtml()) + card + (owed().fitr > 0 ? '<div id="family-card"></div>' : '') + verse + next;
    renderFamilyCard();
  }



  async function share() {
    const text = 'My Ramadan dues are settled ✓ Zakat, Zakat al-Fitr and missed fasts, all worked out and given. Work out yours:';
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title: 'Ada', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast('Copied. Paste it anywhere.');
    } catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t share from this browser. Take a screenshot of your Ada card instead.', 4500); }
  }


  // ---------- how to share it out: the slider ----------
  function boostLvl() {
    const b = state.schedule.boost;
    if (b !== undefined && b !== null && b !== '') return Math.max(0, Math.min(3, Number(b) || 0));
    return state.schedule.oddBoost === false ? 0 : 2; // older plans: the "double on odd nights" tick
  }
  const BOOST_LABELS = {
    every: ['The same every night', 'A bit more on odd nights', 'Double on odd nights', 'Most on the 27th'],
    odd: ['The same each night', 'A bit more on the 27th', 'More on the 27th', 'Most on the 27th'],
  };
  // Short amount for a small label: $174, £1.2k, 7.1k (rupees, no room for "Rs").
  function shortAmt(v) {
    if (state.hideAmounts) return '•';
    const sym = C().sym.length === 1 ? C().sym : '';
    const n = Number(v) || 0;
    const t = n >= 1e6 ? `${+(n / 1e6).toFixed(1)}m` : n >= 1000 ? `${+(n / 1000).toFixed(n >= 1e4 ? 0 : 1)}k` : String(Math.round(n));
    return sym + t;
  }
  function boostHtml() {
    const mode = state.schedule.mode;
    const lvl = boostLvl();
    const { map } = planStats();
    const nights = giveNights();
    const tot = nights.map((n) => r2((map[n] || []).reduce((t, g) => t + g.amount, 0)));
    const max = Math.max(1, ...tot);
    const bars = nights.map((n, i) => `<div class="bb ${n % 2 ? 'odd' : ''} ${n === 27 ? 'n27' : ''}" title="Night ${n}: ${esc(fmt(tot[i]))}"><div class="bw"><b class="bv">${shortAmt(tot[i])}</b><i style="height:${Math.max(4, Math.round((tot[i] / max) * 78))}%"></i></div><span>${n}</span></div>`).join('');
    return `<div class="boost">
      <label for="boost-range"><b>How to share it out</b> <span class="boost-word">${BOOST_LABELS[mode === 'odd' ? 'odd' : 'every'][lvl]}</span></label>
      <input id="boost-range" type="range" min="0" max="3" step="1" value="${lvl}" data-boost aria-valuetext="${esc(BOOST_LABELS[mode === 'odd' ? 'odd' : 'every'][lvl])}" />
      <div class="boost-ends muted small"><span>Even</span><span>More on odd nights</span><span>Most on the 27th</span></div>
      ${state.cart.length ? `<div class="boost-bars" aria-hidden="true">${bars}</div>` : ''}
    </div>`;
  }

  // ---------- Maghrib reminders ----------
  // Sunset is worked out on the phone (NOAA method), so no keys or paid service are needed.
  const CITIES = {
    karachi: ['Karachi', 24.86, 67.01, 'Asia/Karachi'], lahore: ['Lahore', 31.55, 74.34, 'Asia/Karachi'], islamabad: ['Islamabad', 33.68, 73.05, 'Asia/Karachi'],
    london: ['London', 51.51, -0.13, 'Europe/London'], birmingham: ['Birmingham', 52.49, -1.89, 'Europe/London'], manchester: ['Manchester', 53.48, -2.24, 'Europe/London'],
    paris: ['Paris', 48.86, 2.35, 'Europe/Paris'], berlin: ['Berlin', 52.52, 13.40, 'Europe/Berlin'], amsterdam: ['Amsterdam', 52.37, 4.90, 'Europe/Amsterdam'],
    newyork: ['New York', 40.71, -74.01, 'America/New_York'], chicago: ['Chicago', 41.88, -87.63, 'America/Chicago'], houston: ['Houston', 29.76, -95.37, 'America/Chicago'],
    losangeles: ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], toronto: ['Toronto', 43.65, -79.38, 'America/Toronto'], dubai: ['Dubai', 25.20, 55.27, 'Asia/Dubai'],
    riyadh: ['Riyadh', 24.71, 46.68, 'Asia/Riyadh'], cairo: ['Cairo', 30.04, 31.24, 'Africa/Cairo'], istanbul: ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'],
    kualalumpur: ['Kuala Lumpur', 3.14, 101.69, 'Asia/Kuala_Lumpur'], jakarta: ['Jakarta', -6.21, 106.85, 'Asia/Jakarta'], sydney: ['Sydney', -33.87, 151.21, 'Australia/Sydney'],
  };
  const DEFAULT_CITY = { PKR: 'karachi', GBP: 'london', EUR: 'paris', USD: 'newyork' };
  function place() {
    const p = state.schedule.place;
    if (p && typeof p === 'string' && p.startsWith('geo:')) {
      const [lat, lng] = p.slice(4).split(',').map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { name: 'My location', lat, lng };
    }
    const key = CITIES[p] ? p : DEFAULT_CITY[cur()];
    return { key, name: CITIES[key][0], lat: CITIES[key][1], lng: CITIES[key][2], tz: CITIES[key][3] };
  }
  function placeOptions() {
    const p = place();
    const geo = String(state.schedule.place || '').startsWith('geo:');
    return (geo ? `<option value="${esc(state.schedule.place)}" selected>My location</option>` : '') +
      Object.keys(CITIES).map((k) => `<option value="${k}" ${!geo && p.key === k ? 'selected' : ''}>${esc(CITIES[k][0])}</option>`).join('');
  }
  function locate() {
    if (!navigator.geolocation) { toast('This browser can’t share your location. Pick the nearest city instead.', 4000); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      state.schedule.place = `geo:${pos.coords.latitude.toFixed(2)},${pos.coords.longitude.toFixed(2)}`;
      save(); renderSchedule(); toast('Got it. Reminders will be at sunset where you are.');
    }, () => toast('Couldn’t get your location. Pick the nearest city instead.', 4000), { timeout: 10000, maximumAge: 3600000 });
  }
  // Sunset (Maghrib) for a calendar date at lat/lng, as an absolute time. Null near the poles.
  function sunsetUTC(date, lat, lng) {
    const rad = Math.PI / 180;
    const N = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / DAY);
    const lngHour = lng / 15;
    const t = N + ((18 - lngHour) / 24);
    const M = 0.9856 * t - 3.289;
    let L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634; L = ((L % 360) + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad; RA = ((RA % 360) + 360) % 360;
    RA = (RA + (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90)) / 15;
    const sinDec = 0.39782 * Math.sin(L * rad);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
    if (cosH < -1 || cosH > 1) return null;
    const H = Math.acos(cosH) / rad / 15;
    const T = H + RA - 0.06571 * t - 6.622;
    const UT = (((T - lngHour) % 24) + 24) % 24;
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + UT * 3600000);
  }
  function maghribAt(d) {
    const p = place();
    const t = sunsetUTC(d, p.lat, p.lng);
    if (!t) return null;
    const m = new Date(t.getTime() + 2 * 60000); m.setUTCSeconds(0, 0); return m; // a couple of minutes after sunset
  }
  const utcStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function maghribPreview() {
    const first = giveNights()[0];
    const d = first ? nightDate(first) : null;
    const m = d ? maghribAt(d) : null;
    if (!m) return '';
    const p = place();
    // Show the time in the city's own clock, worked out from its longitude only when it isn't the phone's own place.
    const o = { hour: '2-digit', minute: '2-digit', hour12: false };
    let t; try { t = m.toLocaleTimeString(loc(), p.tz ? Object.assign({ timeZone: p.tz }, o) : o); } catch (e) { t = m.toLocaleTimeString(loc(), o); }
    return `<p class="muted small">Night ${first} (${esc(dayLabel(d))}): Maghrib in ${esc(p.name)} is about <b>${t}</b> local time.</p>`;
  }

  // ---------- Zakat al-Fitr guard ----------
  function eidLabel() { const e = localDate(state.settings.eidDate); return e ? dayLabel(e) : ''; }
  function fitrWarningHtml() {
    const o = owed();
    if (!o.fitr) return '';
    const left = leftBy(true).fitr;
    if (left <= 0) return '';
    const eid = localDate(state.settings.eidDate);
    const daysToEid = eid ? Math.round((eid - today()) / DAY) : null;
    if (daysToEid !== null && daysToEid < 0) return '';
    const given = givenKeys();
    let gifts = [];
    let late = false;
    if (state.schedule.mode === 'now') gifts = state.cart.filter((i) => i.type === 'fitr' && num(i.amount)).map((i) => ({ key: 'item-' + i.id, itemId: i.id, campaign: i.campaign, type: 'fitr', amount: num(i.amount) }));
    else {
      const { map } = planStats();
      Object.keys(map).map(Number).forEach((n) => map[n].forEach((g) => {
        if (g.type === 'fitr' && !given.has(g.key)) { gifts.push(g); if (nightDate(n) && nightDate(n) < today()) late = true; }
      }));
    }
    const soon = daysToEid !== null && daysToEid <= 3;
    if (!late && !soon) return '';
    const when = daysToEid === 0 ? 'today, before Eid prayer' : daysToEid === 1 ? 'tomorrow morning, before Eid prayer' : `before Eid prayer (Eid is in ${daysToEid} days)`;
    return `<div class="card fitr-guard" role="alert"><h2>Zakat al-Fitr is still to give</h2>
      <p>${fmt(left)} is due ${when}. Give it now so it reaches families in time for Eid.</p>
      ${gifts.length ? gifts.map((g) => giftRow(g, given)).join('') : '<a class="btn primary small" href="#cart">Choose a campaign for it</a>'}</div>`;
  }

  // ---------- campaigns that end or fill up: swap in a similar one ----------
  let lastCheck = 0;
  function swapNoticeHtml() {
    const fresh = (state.swaps || []).filter((x) => !x.seen);
    if (!fresh.length) return '';
    return `<div class="card swap-note" role="status"><h2>We changed ${fresh.length === 1 ? 'a campaign' : `${fresh.length} campaigns`} in your plan</h2>
      <ul>${fresh.map((x) => `<li>“${esc(x.from.title)}” ${x.reason === 'funded' ? 'is fully funded' : 'has ended'}, so Ada put in a similar ${x.type === 'zakat' || x.type === 'fitr' ? 'Zakat-verified ' : ''}campaign: ${campLink(x.to)}. Same amount, same nights.</li>`).join('')}</ul>
      <div class="done-actions left"><button class="btn small primary" data-action="swaps-ok">OK</button> <a class="btn small" href="#cart">Choose a different one</a></div></div>`;
  }
  async function checkClosed() {
    if (Date.now() - lastCheck < 30 * 60000 || !state.cart.length) return;
    lastCheck = Date.now();
    // Only campaigns that still have something left to give.
    const givenFor = (id) => state.payments.filter((p) => p.scheduled && (p.scheduled.endsWith('-' + id) || p.scheduled === 'item-' + id)).reduce((t, p) => t + num(p.amount), 0);
    const pending = state.cart.filter((i) => num(i.amount) > 0 && givenFor(i.id) < num(i.amount) - 0.005);
    const ids = [...new Map(pending.map((i) => [i.campaign.id, { id: i.campaign.id, title: i.campaign.title }])).values()].slice(0, 12);
    if (!ids.length) return;
    let states;
    try { states = (await getJSON(`/api/check?items=${encodeURIComponent(JSON.stringify(ids))}`)).states || {}; } catch (e) { return; }
    const bad = pending.filter((i) => states[i.campaign.id] === 'ended' || states[i.campaign.id] === 'funded');
    if (!bad.length) return;
    let swapped = 0;
    const pools = {};
    for (const item of bad) {
      try {
        const old = item.campaign;
        const key = `${item.type}|${(old.categories || [])[0] || ''}|${old.country || ''}`;
        if (!pools[key]) {
          const qs = new URLSearchParams({ type: item.type, pool: '1', causes: (old.categories || []).slice(0, 1).join(','), countries: old.country || '' });
          const data = await getJSON(`/api/campaigns?${qs}`);
          pools[key] = data.source === 'launchgood' ? data.campaigns : [];
        }
        const inCart = new Set(state.cart.map((x) => x.campaign.id));
        const score = (c) => ((c.categories || []).some((k) => (old.categories || []).includes(k)) ? 2 : 0) + (c.country && c.country === old.country ? 2 : 0) + (c.zakatVerified ? 1 : 0);
        const pick = pools[key]
          .filter((c) => !inCart.has(String(c.id)) && (Number(c.fundedPercentage) || 0) < 100 && states[String(c.id)] !== 'ended')
          .filter((c) => allowedTypes(c).includes(item.type) || item.type === 'sadaqah')
          .sort((a, b) => score(b) - score(a))[0];
        if (!pick) continue;
        item.campaign = slim(pick);
        state.swaps = [{ id: uid(), type: item.type, reason: states[old.id], from: { title: old.title, url: old.url }, to: { title: pick.title, url: pick.url }, at: new Date().toISOString(), seen: false }]
          .concat(state.swaps || []).slice(0, 20);
        swapped++;
      } catch (e) { /* leave it as it is */ }
    }
    if (!swapped) return;
    save(); route();
    toast(swapped === 1 ? 'A campaign in your plan ended, so Ada swapped in a similar one.' : `${swapped} campaigns in your plan ended, so Ada swapped in similar ones.`, 4500);
  }

  // ---------- family Fitr by link ----------
  let famMe = null;
  function famRows() {
    if (!state.family || !Array.isArray(state.family.rows)) state.family = { rows: [] };
    if (!state.family.rows.length) state.family.rows.push({ name: 'Me', people: Number(state.fitr.people) || 1 });
    return state.family.rows;
  }
  function famTotals() {
    const per = num(state.settings.fitrPerPerson);
    const people = famRows().reduce((t, r) => t + (Number(r.people) || 0), 0);
    return { per, people, total: roundCur(per * people) };
  }
  function renderFamilySummary() {
    const el = $('#fam-sum'); if (!el) return;
    const t = famTotals();
    const planned = Number(state.fitr.people) || 0;
    el.innerHTML = `<b>${t.people} ${t.people === 1 ? 'person' : 'people'} · ${fmt(t.total)}</b> <span class="muted small">(${fmt(t.per)} each)</span>` +
      (t.people !== planned ? `<p class="muted small">Your own plan counts ${planned}. That’s fine if others are paying for some of them.</p>` : '');
  }
  function renderFamilyCard() {
    const el = $('#family-card'); if (!el) return;
    const rows = famRows();
    el.className = 'card family-card';
    el.innerHTML = `<h2>Paying Zakat al-Fitr as a family?</h2>
      <p class="muted small">Send one link to your family. They see what’s due for everyone and who pays for whom. No app or account needed.</p>
      <div class="fam-rows">${rows.map((r, i) => `<div class="fam-row">
        <label class="field slim"><span>Who pays</span><input data-fam="name" data-i="${i}" value="${esc(r.name)}" placeholder="Name" maxlength="40" /></label>
        <label class="field slim narrow"><span>For how many</span><input data-fam="people" data-i="${i}" inputmode="numeric" value="${esc(r.people)}" /></label>
        ${rows.length > 1 ? `<button class="icon-btn" data-action="fam-remove" data-i="${i}" aria-label="Remove">✕</button>` : ''}</div>`).join('')}</div>
      <button class="link" data-action="fam-add">+ Add someone who pays</button>
      <div id="fam-sum" class="fam-sum"></div>
      <div class="done-actions left"><button class="btn primary small" data-action="fam-share">Share family link</button></div>
      <p class="muted small">Names stay in the link itself. Ada doesn’t store them anywhere.</p>`;
    renderFamilySummary();
  }
  const b64u = {
    enc: (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))),
  };
  async function shareFamily() {
    const t = famTotals();
    if (!t.people || !t.per) { toast('Add how many people each person pays for, then try again.', 3500); return; }
    const fc = state.cart.find((i) => i.type === 'fitr');
    const data = { v: 1, c: cur(), per: t.per, eid: state.settings.eidDate,
      rows: famRows().filter((r) => Number(r.people) > 0).map((r) => [String(r.name || '').trim().slice(0, 40), Number(r.people)]).slice(0, 12),
      camp: fc ? { t: fc.campaign.title, u: fc.campaign.url } : null };
    const url = appUrl('#family=' + b64u.enc(data));
    const text = `Your Fitr for ${t.people} is ready: ${fmtIn(t.total, cur())} (${fmtIn(t.per, cur())} each). Please give before Eid prayer.`;
    try {
      if (navigator.share) { await navigator.share({ title: tx('Zakat al-Fitr for the family'), text: tx(text), url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${tx(text)}\n${url}`); toast('Link copied. Paste it into your family chat.', 3500); }
    catch (e) { prompt('Copy this link', url); }
  }
  function readFamily() {
    const raw = (location.hash || '').replace(/^#family=/, '');
    try {
      const d = b64u.dec(raw);
      const code = CURRENCIES[d.c] ? d.c : 'USD';
      const per = Math.max(0, Math.min(1e7, Number(d.per) || 0));
      const rows = (Array.isArray(d.rows) ? d.rows : []).slice(0, 12)
        .map((r) => ({ name: String((r && r[0]) || '').slice(0, 40) || 'Someone', people: Math.max(0, Math.min(40, Math.round(Number(r && r[1]) || 0))) }))
        .filter((r) => r.people > 0);
      if (!per || !rows.length) return null;
      const camp = d.camp && d.camp.u ? { title: String(d.camp.t || 'Zakat al-Fitr campaign').slice(0, 140), url: d.camp.u } : null;
      return { code, per, rows, eid: localDate(d.eid), camp, key: raw.slice(-24) };
    } catch (e) { return null; }
  }
  function renderFamilyView() {
    const el = $('#family-body');
    const f = readFamily();
    if (!f) { el.innerHTML = '<div class="card empty-card"><h1>This link didn’t open</h1><p>It may have been cut short when it was copied. Ask for it to be sent again.</p><a class="btn primary" href="#start">Open Ada</a></div>'; return; }
    const people = f.rows.reduce((t, r) => t + r.people, 0);
    const money = (n) => fmtIn(f.code === 'PKR' ? Math.round(n) : r2(n), f.code);
    const days = f.eid ? Math.round((f.eid - today()) / DAY) : null;
    const eidLine = f.eid ? `Due before Eid prayer${days !== null && days >= 0 ? ` · Eid is ${days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`} (${esc(dayLabel(f.eid))})` : ''}` : 'Due before Eid prayer';
    const give = f.camp ? `<a class="btn small primary" href="${esc(safeLink(f.camp.url))}" target="_blank" rel="noopener">Give</a>` : '<a class="btn small primary" href="https://www.launchgood.com" target="_blank" rel="noopener">Give on LaunchGood</a>';
    el.innerHTML = `<div class="card tonight-card"><div class="night-sky">${NIGHT_SCENE}<div class="night-sky-text"><span class="eyebrow">Zakat al-Fitr · shared with Ada</span><h1>Your Fitr for ${people} is ready</h1></div></div>
      <p class="lede"><b>${money(f.per * people)}</b> in all · ${money(f.per)} for each person. ${eidLine}.</p>
      ${f.camp ? `<p class="muted small">Campaign: ${campLink(f.camp)}</p>` : ''}
      ${f.rows.length > 1 || famMe === null ? '<h2 class="fam-h">Who pays for whom</h2>' : ''}
      <div class="fam-list">${f.rows.map((r, i) => {
        const k = `${f.key}-${i}`; const done = !!state.familyGiven[k]; const me = famMe === i;
        return `<div class="gift ${done ? 'is-done' : ''} ${me ? 'me' : ''}"><div class="gift-main"><div class="t">${esc(r.name)}${me ? ' <span class="due-tag">You</span>' : ''}</div>
          <div class="k">For ${r.people} ${r.people === 1 ? 'person' : 'people'}</div></div><span class="a">${money(f.per * r.people)}</span>
          <div class="gift-actions">${done ? `<span class="done-tag">Given ✓</span> <button class="link" data-action="fam-given" data-k="${esc(k)}">Undo</button>`
            : me ? `${give} <button class="btn small" data-action="copy-fam" data-amount="${f.per * r.people}" data-code="${f.code}">Copy amount</button> <button class="btn small" data-action="fam-given" data-k="${esc(k)}">Done</button>`
            : `<button class="btn small" data-action="fam-me" data-i="${i}">This is me</button>`}</div></div>`;
      }).join('')}</div>
      <p class="muted small">Ticks are saved on this phone only.</p></div>
      <div class="center"><a class="btn" href="#start">Work out my own with Ada</a></div>`;
  }


  // ---------- just tell Ada: speak or type, Ada fills everything in ----------
  // The built-in reader (listen.js) only picks out facts. The tested rules engine does every sum.
  const Lsn = window.AdaListen;
  let heard = null;
  let rec = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function talkHint(msg) { const h = $('#talk-hint'); if (h) h.textContent = msg || ''; }
  function initTalk() {
    const mic = $('[data-action="mic"]');
    if (!SR && mic) { mic.hidden = true; talkHint('Type it in. Speaking works in Chrome, Edge and Safari.'); }
    else talkHint('Tap the mic and speak, or type. English for now.');
  }
  function toggleMic() {
    if (!SR) return;
    if (rec) { rec.stop(); return; }
    const box = $('#talk-text');
    const base = box.value.trim() ? box.value.trim() + ' ' : '';
    rec = new SR();
    rec.lang = /^en/i.test(navigator.language || '') ? navigator.language : 'en-GB';
    rec.interimResults = true; rec.continuous = true;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' ';
        else interim += e.results[i][0].transcript;
      }
      box.value = (base + finalText + interim).trim();
    };
    rec.onerror = (e) => { talkHint(e.error === 'not-allowed' ? 'Allow the microphone in your browser, or type instead.' : 'Couldn’t hear that. Try again, or type instead.'); };
    rec.onend = () => {
      rec = null; setMic(false);
      if (box.value.trim()) talkGo();
    };
    try { rec.start(); setMic(true); talkHint('Listening… tap the mic again when you’re done.'); }
    catch (e) { rec = null; setMic(false); talkHint('Couldn’t start the microphone. Type instead.'); }
  }
  function setMic(on) { const m = $('[data-action="mic"]'); if (m) { m.classList.toggle('on', on); m.setAttribute('aria-pressed', String(on)); m.setAttribute('aria-label', on ? 'Stop listening' : 'Speak'); } }

  function talkGo() {
    const text = $('#talk-text').value.trim();
    if (!text) { talkHint('Say or type a sentence first.'); return; }
    const f = Lsn.clean(Lsn.parse(text));
    const intent = P.parseIntentKeywords(text.replace(/\b(hanafi|shafi'?i|maliki|hanbali)\s+school\b|\bschool of thought\b/gi, ' '));
    f.causes = intent.causes; f.countries = intent.countries;
    heard = f;
    if (Lsn.isEmpty(f) && !f.causes.length && !f.countries.length) {
      heard = null;
      $('#talk-result').innerHTML = `<div class="heard empty"><p><b>I didn’t catch any amounts.</b> Try something like “I have 50,000 dollars in savings, we’re 4 people”. Say the amount and what it is: bank, gold, shares, debts.</p></div>`;
      return;
    }
    showHeard();
  }
  const UNIT_WORD = { gram: 'g', tola: 'tola', ounce: 'oz' };
  const FIELD_LABEL = { cash: 'Cash and bank', owedToYou: 'Money owed to you', crypto: 'Crypto', businessStock: 'Business stock', shares: 'Shares and funds', retirement: 'Pension', debtsDueNow: 'Debts due now' };
  const SHORT_REASON = { temporary: 'illness, travel or period', permanent: 'can’t make them up', pregnancy: 'pregnant or breastfeeding', delayed: 'from last Ramadan, not made up', ateDeliberately: 'broke on purpose', intercourse: 'broke through intercourse' };
  function heardRows(f) {
    const code = f.currency || cur();
    const money = (n) => fmtIn(n, code);
    const rows = [];
    if (f.currency && f.currency !== cur()) rows.push(['currency', 'Currency', CURRENCIES[f.currency].label]);
    Lsn.MONEY_FIELDS.forEach((k) => { if (f[k]) rows.push([k, FIELD_LABEL[k], money(f[k])]); });
    f.gold.forEach((g, i) => rows.push([`gold.${i}`, 'Gold', `${g.qty} ${UNIT_WORD[g.unit]}${g.unit === 'gram' ? '' : g.qty === 1 ? '' : 's'}${g.unit !== 'gram' ? ` (${r2(g.qty * Lsn.UNIT_GRAMS[g.unit])} g)` : ''}${g.karat ? `, ${g.karat} karat` : ', karat not said (I’ll use 22k)'}${g.worn ? ', worn' : ''}`]));
    if (f.silver) rows.push(['silver', 'Silver', `${f.silver.qty} ${UNIT_WORD[f.silver.unit]}${f.silver.unit !== 'gram' ? ` (${r2(f.silver.qty * Lsn.UNIT_GRAMS[f.silver.unit])} g)` : ''}`]);
    if (f.people) rows.push(['people', 'People you pay Zakat al-Fitr for', String(f.people)]);
    f.fasts.forEach((x, i) => rows.push([`fasts.${i}`, 'Missed fasts', `${x.days} (${SHORT_REASON[x.reason]})`]));
    if (f.school) rows.push(['school', 'School of thought', f.school === 'shafii' ? 'Shafi’i' : f.school[0].toUpperCase() + f.school.slice(1)]);
    if (f.causes.length) rows.push(['causes', 'Causes you care about', f.causes.map((c) => P.CAUSES[c] || c).join(', ')]);
    if (f.countries.length) rows.push(['countries', 'Places', f.countries.map((c) => (P.COUNTRY_NAMES[c] || c).replace(/^the /, '')).join(', ')]);
    if (f.mode) rows.push(['mode', 'When to give', { every: 'Every night of the last 10', odd: 'Odd nights', now: 'All at once' }[f.mode]]);
    return rows;
  }
  function dropFact(k) {
    const f = heard;
    if (k.startsWith('gold.')) f.gold.splice(Number(k.slice(5)), 1);
    else if (k.startsWith('fasts.')) f.fasts.splice(Number(k.slice(6)), 1);
    else if (k === 'causes' || k === 'countries') f[k] = [];
    else f[k] = null;
  }
  // Put the facts into a copy of the plan (or the real one).
  function applyFacts(target, f) {
    const s = target;
    if (f.currency && f.currency !== s.settings.currency) {
      s.settings.currency = f.currency;
      PRICE_KEYS.forEach((k) => { s.settings[k] = CURRENCIES[f.currency][k]; delete s.touched[k]; });
    }
    let wealth = false;
    Lsn.MONEY_FIELDS.forEach((k) => { if (f[k]) { s.zakat[k] = String(f[k]); if (k !== 'debtsDueNow') wealth = true; } });
    if (f.gold.length) { s.zakat.goldItems = f.gold.map((g) => ({ grams: String(r2(g.qty * Lsn.UNIT_GRAMS[g.unit])), karat: g.karat || 22, worn: !!g.worn })); wealth = true; }
    if (f.silver) { s.zakat.silverGrams = String(r2(f.silver.qty * Lsn.UNIT_GRAMS[f.silver.unit])); wealth = true; }
    if (wealth) s.applies.wealth = 'yes';
    if (f.people) s.fitr.people = f.people;
    if (f.fasts.length) { s.fasts.groups = f.fasts.map((x) => ({ days: String(x.days), reason: x.reason })); s.applies.fasts = 'yes'; }
    if (f.cannotFast60 !== null) s.fasts.cannotFast60 = f.cannotFast60;
    if (f.school) s.settings.school = f.school;
    f.causes.forEach((c) => { if (!s.prefs.causes.includes(c)) s.prefs.causes.push(c); });
    f.countries.forEach((c) => { if (!s.prefs.countries.includes(c)) s.prefs.countries.push(c); });
    if (f.mode) s.schedule.mode = f.mode;
    return s;
  }
  function previewOwed(f) {
    const real = state;
    try { state = applyFacts(clone(real), f); return { o: owed(), code: cur(), z: zakatResult() }; }
    finally { state = real; }
  }
  function showHeard() {
    const f = heard;
    const rows = heardRows(f);
    const pv = previewOwed(f);
    const money = (n) => (state.hideAmounts ? '••••' : fmtIn(n, pv.code));
    const owedRows = TYPES.filter((t) => pv.o[t] > 0).map((t) => `<li><span>${LABEL[t]}</span><b>${money(pv.o[t])}</b></li>`).join('');
    const total = TYPES.reduce((t, k) => t + pv.o[k], 0);
    const wealthNote = (Lsn.MONEY_FIELDS.some((k) => f[k]) || f.gold.length || f.silver) && !pv.o.zakat
      ? '<p class="muted small">No Zakat is due on what you said: it’s below the nisab (the minimum amount).</p>' : '';
    $('#talk-result').innerHTML = `<div class="heard">
      <h3>Here’s what I heard</h3>
      <ul class="heard-list">${rows.map(([k, label, v]) => `<li><span class="hl">${esc(label)}</span><span class="hv">${esc(v)}</span><button class="icon-btn" data-action="talk-drop" data-k="${esc(k)}" aria-label="Remove ${esc(label)}">✕</button></li>`).join('')}</ul>
      <p class="muted small">Wrong? Tap ✕ to drop it, or change the words above and tap Work it out again.</p>
      ${total ? `<h3>What you owe</h3><ul class="owe-mini">${owedRows}<li class="tot"><span>In all</span><b>${money(total)}</b></li></ul>` : '<p class="muted small">Nothing owed from what you said yet.</p>'}
      ${wealthNote}
      <div class="done-actions left">
        ${total ? '<button class="btn primary" data-action="talk-apply" data-next="plan">Looks right: plan my giving</button>' : ''}
        <button class="btn" data-action="talk-apply" data-next="owe">Check the details</button>
        <button class="link" data-action="talk-reset">Start again</button>
      </div>
      <p class="muted small">This assumes you’ve had your savings for a full lunar year. You can change anything on the next screens.</p>
    </div>`;
  }
  async function talkApply(next) {
    if (!heard) return;
    const before = { code: cur(), owed: owed() };
    applyFacts(state, heard);
    if (before.code !== cur() && state.cart.length) rescaleGiving(before);
    state.welcomed = true;
    heard = null;
    save(); hydrate();
    $('#talk-result').innerHTML = '';
    if (next === 'owe') { go('owe'); toast('Filled in from what you said. Check each part.', 3500); return; }
    go('plan');
  }


  // ---------- your plan: one screen ----------
  let autoTried = false;
  const ICON = { zakat: '◆', fitr: '☾', fidya: '🍲', kaffarah: '🤲', sadaqah: '♡' };
  function obligationTiles() {
    const o = owed();
    const z = zakatResult();
    const fr = fitrResult();
    const fa = fastsResult();
    const p = paid(true);
    const tiles = [];
    const tile = (t, amount, line, extra) => {
      const given = p[t] || 0;
      return `<a class="otile reveal" href="#owe" data-type="${t}"><span class="oicon" aria-hidden="true">${ICON[t]}</span>
        <span class="olabel">${LABEL[t]}${extra || ''}</span>
        <span class="oamt">${fmt(amount)}</span>
        <span class="oline">${line}</span>
        ${given ? `<span class="ogiven">${fmt(Math.min(given, amount))} given</span>` : ''}</a>`;
    };
    const SHORT = { 'Cash and bank savings': 'Cash', Gold: 'Gold', Silver: 'Silver', Crypto: 'Crypto', 'Business stock for sale': 'Business stock', 'Retirement accounts': 'Pension' };
    const parts = z.lines.map((l) => `<span>${esc(SHORT[l.label] || (/^Shares/.test(l.label) ? 'Shares' : /^Money owed/.test(l.label) ? 'Money owed to you' : l.label))} ${fmt(l.amount)}</span>`)
    const debtPart = z.debts ? ` − <span>Debts ${fmt(z.debts)}</span>` : '';
    if (o.zakat) tiles.push(tile('zakat', o.zakat, `2.5% of the ${fmt(z.net)} you have` + (parts.length > 1 || debtPart ? `<span class="obreak">${parts.join(' + ')}${debtPart}</span>` : '')));
    else if (state.applies.wealth === 'yes' && z.gross > 0) tiles.push(`<a class="otile soft reveal" href="#owe"><span class="oicon" aria-hidden="true">${ICON.zakat}</span><span class="olabel">Zakat</span><span class="oamt">Nothing due</span><span class="oline">What you have is below the nisab (the minimum)</span></a>`);
    if (o.fitr) tiles.push(tile('fitr', o.fitr, `${fr.people} ${fr.people === 1 ? 'person' : 'people'} × ${fmt(fr.perPerson)}`, ' <span class="due-tag">Before Eid</span>'));
    if (o.fidya) tiles.push(tile('fidya', o.fidya, 'One meal for each day you can’t make up'));
    if (o.kaffarah) tiles.push(tile('kaffarah', o.kaffarah, `Feeding 60 people${fa.kaffarahDays > 1 ? ` × ${fa.kaffarahDays}` : ''}, as you can’t fast`));
    if (fa.kaffarahDays && !state.fasts.cannotFast60) tiles.push(`<a class="otile soft reveal" href="#owe"><span class="oicon" aria-hidden="true">${ICON.kaffarah}</span><span class="olabel">Kaffarah</span><span class="oamt">Nothing to pay</span><span class="oline"><span>${kaffLine(fa)}</span> <span>Can’t? Tap to change.</span></span></a>`);
    if (fa.makeUp) tiles.push(`<a class="otile soft reveal" href="#owe"><span class="oicon" aria-hidden="true">☪</span><span class="olabel">Make-up fasts</span><span class="oamt">${fa.makeUp} to fast</span><span class="oline">${fa.kaffarahDays ? `Kaffarah doesn’t replace these: still make up the ${fa.makeUp} days before next Ramadan.` : 'Nothing to pay. Fast them before next Ramadan.'}</span></a>`);
    return tiles.join('');
  }
  function planCard(i) {
    const img = safeImg(i.campaign.image);
    const other = inCampaignCurrency(num(i.amount), i.campaign.currency);
    return `<article class="pcard" data-id="${esc(i.id)}">
      <div class="pimg" ${img ? `style="background-image:url('${esc(img)}'), linear-gradient(135deg, #1D4B35, #4AA567)"` : ''}><span class="ptype t-${esc(i.type)}">${LABEL[i.type]}</span></div>
      <div class="pbody">
        ${campLink(i.campaign)}
        <span class="porg" translate="no">${esc(i.campaign.org || '')}</span>
        <div class="pfoot"><span class="pamt">${fmt(num(i.amount))}${other ? `<small>${esc(other)}</small>` : ''}</span>
          <span class="pacts"><button class="icon-btn" data-action="swap-item" data-id="${esc(i.id)}" aria-label="Swap for another campaign" title="Swap for another campaign">↻</button>
          <button class="icon-btn" data-action="remove-item" data-id="${esc(i.id)}" aria-label="Remove" title="Remove">✕</button></span></div>
      </div></article>`;
  }
  // Kaffarah tile wording, by school. Hanafi: one Kaffarah covers several days broken in the same Ramadan.
  function kaffLine(fa) {
    const broken = fa.results.filter((r) => r.reason === 'ateDeliberately' || r.reason === 'intercourse').reduce((t, r) => t + r.days, 0);
    if (fa.kaffarahDays > 1) return `Fast 60 days in a row, once for each of the ${fa.kaffarahDays} days broken. Hanafi scholars say once covers them all.`;
    if (broken > 1 && fa.kaffarahDays === 1) return `Fast 60 days in a row, once. In the Hanafi school one Kaffarah covers all ${broken} days.`;
    return 'Fast 60 days in a row.';
  }
  // Before Ada picks campaigns, the donor says what to support and where.
  let askOpen = false;
  function pickedFor() {
    const c = state.prefs.causes.map((k) => P.CAUSES[k] || k);
    const w = state.prefs.countries.map((k) => P.COUNTRY_NAMES[k] || k);
    return `Picked for: ${c.length ? c.join(', ') : 'Any cause'} · ${w.length ? w.join(', ') : 'Anywhere'}`;
  }
  function askHtml(again) {
    const chip = (kind, k, label, on) => `<button class="chip ${on ? 'on' : ''}" data-action="pref" data-kind="${kind}" data-value="${esc(k)}" aria-pressed="${on}">${esc(label)}</button>`;
    const places = QUICK_PLACES.concat(state.prefs.countries.filter((c) => !QUICK_PLACES.includes(c)));
    return `<div class="ask-card">
      <h3>What should your giving support?</h3>
      <p class="muted small">Pick any that matter to you, or none. Ada then finds trusted campaigns for them.</p>
      <div class="chips">${Object.keys(P.CAUSES).map((k) => chip('cause', k, P.CAUSES[k], state.prefs.causes.includes(k))).join('')}</div>
      <h3>Where?</h3>
      <div class="chips">${places.map((k) => chip('place', k, P.COUNTRY_NAMES[k] || k, state.prefs.countries.includes(k))).join('')}</div>
      <div class="done-actions left"><button class="btn primary" data-action="plan-pick" data-again="${again ? '1' : ''}">Pick campaigns for me</button> <a class="btn" href="#cart">I’ll choose myself</a>${again ? ' <button class="link" data-action="plan-ask-close">Keep my campaigns</button>' : ''}</div>
    </div>`;
  }
  function renderPlan() {
    const el = $('#plan-body');
    const o = owed();
    const total = sum(o);
    const left = leftBy(true);
    const p = paid(true);
    const paidTotal = TYPES.reduce((t, k) => t + Math.min(p[k], o[k]), 0);
    if (!total) {
      el.innerHTML = `<div class="band plan-hero"><div class="plan-head"><span class="eyebrow">Your plan</span><h1>Nothing is owed yet</h1>
        <p class="lede">Tell Ada about your savings, your household and any missed fasts.</p>
        <div class="done-actions left"><a class="btn primary big" href="#start">Tell Ada</a> <a class="btn" href="#owe">Fill in the details</a></div></div>
        <div class="otiles">${obligationTiles()}</div></div>`;
      renderBar();
      return;
    }
    const c = cartBy();
    const uncoveredTotal = TYPES.reduce((t, k) => t + Math.max(0, r2(leftBy(false)[k] - c[k])), 0);
    const items = state.cart.filter((i) => num(i.amount) > 0);
    const asking = !suggesting && (askOpen || (!items.length && uncoveredTotal > 0.5));
    const cards = suggesting && !items.length
      ? '<article class="pcard skel"></article><article class="pcard skel"></article><article class="pcard skel"></article>'
      : items.map(planCard).join('');
    const coverage = uncoveredTotal > 0.5
      ? `<span class="pill warn">${fmt(uncoveredTotal)} still to place</span>`
      : '<span class="pill ok">Everything is placed ✓</span>';
    const mode = state.schedule.mode;
    const opt = (v, t, d) => `<button class="${mode === v ? 'on' : ''}" data-action="mode" data-value="${v}" aria-pressed="${mode === v}"><b>${t}</b>${d}</button>`;
    const first = giveNights()[0];
    const fd = first ? nightDate(first) : null;
    const days = fd ? Math.round((fd - today()) / DAY) : null;
    el.innerHTML = `${swapNoticeHtml()}${fitrWarningHtml()}
      <div class="band plan-hero">
        <div class="plan-head reveal"><span class="eyebrow">Your plan · Ramadan 1448</span>
          <h1>You owe <span class="count" data-to="${total}">${fmt(total)}</span></h1>
          <p class="lede">${paidTotal ? `${fmt(paidTotal)} already given, so <b>${fmt(sum(left))}</b> is left. ` : ''}Tap any part to see how it was worked out.</p></div>
        <div class="otiles">${obligationTiles()}</div>
        <p class="plan-links"><a href="#given">Already given some? Add it</a><a href="#owe">Change the details</a></p>
      </div>
      <div class="band where-band">
        <div class="band-head reveal"><div><h2>Where it goes</h2><p class="muted small">Zakat and Zakat al-Fitr only go to Zakat-verified campaigns. Tap a name to see it on LaunchGood.</p></div>${coverage}</div>
        ${asking ? askHtml(items.length > 0) : `<div class="carousel" tabindex="0" aria-label="Campaigns in your plan">${cards}
          <a class="pcard addcard" href="#cart"><span aria-hidden="true">＋</span><b>Add or browse campaigns</b><span class="muted small">Choose your own, or change amounts</span></a></div>
          ${items.length && !suggesting ? `<p class="picked-for muted small"><span>${esc(pickedFor())}</span> <button class="link" data-action="plan-ask">Change and pick again</button></p>` : ''}`}
        ${suggesting ? '<p class="muted small">Ada is picking campaigns for you…</p>' : ''}
      </div>
      <div class="band when-band">
        <div class="band-head reveal"><div><h2>When you give</h2><p class="muted small">${mode === 'now' ? 'All at once, whenever you’re ready.' : `One or two gifts a night.${days > 0 ? ` Your first night is in <b>${days} day${days === 1 ? '' : 's'}</b>.` : ''}`}</p></div></div>
        <div class="mode three">${opt('every', 'Every night', 'Nights 21 to 29')}${opt('odd', 'Odd nights', '21, 23, 25, 27, 29')}${opt('now', 'All at once', 'Give it all now')}</div>
        ${mode !== 'now' && items.length ? boostHtml() : ''}
        ${mode !== 'now' && items.length ? `<div class="remind-inline"><span class="muted small">A reminder at Maghrib on each giving night, in your calendar.</span><button class="btn small" data-action="calendar">Add reminders</button></div>` : ''}
      </div>`;
    renderBar();
    requestAnimationFrame(() => { countUp(); reveal(); });
  }
  function savePlan() {
    if (!state.cart.length) { toast('Add at least one campaign first.'); return; }
    state.planSaved = true; save();
    go(state.schedule.mode === 'now' ? 'schedule' : 'tonight');
    setTimeout(() => toast('Plan saved. Ada will be here each night.', 3500), 300);
  }
  const poolCache = {};
  async function swapItem(id, btn) {
    const item = state.cart.find((x) => x.id === id);
    if (!item) return;
    const card = btn && btn.closest('.pcard'); if (card) card.classList.add('swapping');
    try {
      const key = item.type;
      if (!poolCache[key]) {
        const qs = new URLSearchParams({ type: key === 'sadaqah' ? 'sadaqah' : key, pool: '1', causes: state.prefs.causes.join(','), countries: state.prefs.countries.join(',') });
        const data = await getJSON(`/api/campaigns?${qs}`);
        if (data.source !== 'launchgood') throw new Error('unavailable');
        poolCache[key] = data.campaigns;
      }
      const inCart = new Set(state.cart.map((x) => x.campaign.id));
      const options = poolCache[key].filter((c) => !inCart.has(String(c.id)) && (key === 'sadaqah' || allowedTypes(c).includes(key)));
      if (!options.length) { toast('No other campaigns match right now. Tap “Add or browse campaigns” to choose one.', 4000); if (card) card.classList.remove('swapping'); return; }
      const pick = options[Math.floor(Math.random() * Math.min(options.length, 6))];
      item.campaign = slim(pick); item.why = '';
      save(); renderPlan();
      const fresh = $(`.pcard[data-id="${CSS.escape(id)}"]`); if (fresh) fresh.classList.add('swapped');
      toast(`Swapped in “${pick.title}”`);
    } catch (e) {
      if (card) card.classList.remove('swapping');
      toast('Campaigns couldn’t load. If Ada was asleep, it can take a minute to wake up. Try again.', 4000);
    }
  }
  // Numbers that count up, and sections that rise in as they appear.
  function countUp() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $$('.count[data-to]').forEach((el) => {
      if (el.dataset.done === el.dataset.to || state.hideAmounts) return;
      el.dataset.done = el.dataset.to;
      const to = Number(el.dataset.to); if (reduce || !to) { el.textContent = fmt(to); return; }
      const t0 = performance.now(); const dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(cur() === 'PKR' ? Math.round(to * e) : r2(to * e)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  let io;
  function reveal() {
    const els = $$('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    if (!io) io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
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
  document.addEventListener('ada:lang', () => route());
  // A converted leftover gift shouldn't cover more than is owed for its type.
  if (state.cart.some((i) => i.fixLeftover)) {
    const left = leftBy(false);
    state.cart.filter((i) => i.fixLeftover).forEach((i) => {
      if (TYPES.includes(i.type)) {
        const others = state.cart.filter((x) => x !== i && x.type === i.type).reduce((n, x) => n + num(x.amount), 0);
        const room = Math.max(0, left[i.type] - others);
        if (room > 0) i.amount = roundCur(Math.min(num(i.amount), room));
      }
      delete i.fixLeftover;
    });
    save();
  }
  hydrate();
  initTalk();
  applyHide();
  // Coming back with a plan: open tonight's list during the nights, or your progress otherwise.
  if (!location.hash && state.cart.length) {
    location.replace('#' + (state.planSaved ? (nightNow() && state.schedule.mode !== 'now' ? 'tonight' : 'done') : 'plan'));
  }
  route();
})();
