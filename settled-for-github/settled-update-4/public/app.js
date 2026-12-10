/* Settled — front end. Vanilla JS, no build step. State is kept only in this browser. */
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

  const STORE_KEY = 'settled.v1';
  const TYPE_LABEL = { zakat: 'Zakat', fitr: 'Zakat al-Fitr', fidya: 'Fidya', kaffarah: 'Kaffarah', sadaqah: 'Sadaqah' };

  const DEFAULTS = {
    settings: { school: 'unsure', goldPerGram: '120.11', silverPerGram: '1.43', fitrPerPerson: '10', fidyaPerDay: '15', nisabBasis: 'silver', eidDate: '2027-03-10' },
    applies: { wealth: '', gold: '', fasts: '' },
    quick: { savings: '', extras: '', people: '' },
    zakat: {
      cash: '', owedToYou: '', crypto: '', businessStock: '', silverGrams: '', shares: '', sharesMethod: 'full',
      retirement: '', retirementPenaltyPct: '30', retirementMethod: 'accessible', debtsDueNow: '', hawl: 'yes',
      jewelleryRule: 'school', goldItems: [],
    },
    fitr: { people: 1 },
    fasts: { groups: [], cannotFast60: false, madeUp: 0, kaffarahDone: 0 },
    payments: [],
    plan: { text: '', causes: [], countries: [], timing: 'now', built: {} },
  };

  // ---------- state ----------
  let state = load();
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return deepMerge(clone(DEFAULTS), JSON.parse(raw));
    } catch (e) { /* storage unavailable: run in memory */ }
    return clone(DEFAULTS);
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function deepMerge(a, b) {
    Object.keys(b || {}).forEach((k) => {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]);
      else a[k] = b[k];
    });
    return a;
  }
  function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), state); }
  function setPath(path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    const target = keys.reduce((o, k) => (o[k] = o[k] || {}), state);
    target[last] = value;
  }

  // ---------- computed ----------
  function prices() { return { goldPerGram: state.settings.goldPerGram, silverPerGram: state.settings.silverPerGram }; }

  function zakatResult() {
    const z = state.zakat;
    return R.calculateZakat({
      prices: prices(),
      school: state.settings.school,
      nisabBasis: state.settings.nisabBasis,
      cash: z.cash, owedToYou: z.owedToYou, crypto: z.crypto, businessStock: z.businessStock,
      goldItems: z.goldItems, silverGrams: z.silverGrams, jewelleryRule: z.jewelleryRule,
      shares: z.shares, sharesMethod: z.sharesMethod,
      retirement: z.retirement, retirementPenaltyPct: z.retirementPenaltyPct, retirementMethod: z.retirementMethod,
      debtsDueNow: z.debtsDueNow, hawlComplete: z.hawl !== 'no',
    });
  }
  function fitrResult() { return R.calculateFitr(state.fitr.people, state.settings.fitrPerPerson); }
  function fastsResult() { return R.calculateFasts(state.fasts.groups, state.settings.school, state.settings.fidyaPerDay); }

  function owed() {
    const f = fastsResult();
    return {
      zakat: zakatResult().due,
      fitr: fitrResult().due,
      fidya: f.fidya,
      // Kaffarah only becomes a money obligation if the person can't fast 60 days.
      kaffarah: state.fasts.cannotFast60 ? f.kaffarah : 0,
    };
  }

  // ---------- routing ----------
  const VIEWS = ['start', 'zakat', 'fitr', 'fasts', 'ledger', 'plan'];
  function route() {
    const v = (location.hash || '#start').slice(1);
    const view = VIEWS.includes(v) ? v : 'start';
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
    $$('.steps a').forEach((a) => a.classList.toggle('active', a.dataset.step === view));
    document.body.dataset.view = view;
    if (view === 'ledger') renderPayRest();
    if (view === 'plan') renderPlan();
    window.scrollTo(0, 0);
  }

  // ---------- bind inputs ----------
  function hydrateInputs() {
    $$('[data-path]').forEach((el) => {
      const v = getPath(el.dataset.path);
      if (el.type === 'radio') el.checked = String(v) === el.value;
      else if (el.type === 'checkbox') el.checked = Boolean(v);
      else if (v !== undefined && document.activeElement !== el) el.value = v;
    });
  }

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.slider !== undefined) {
      const [type, idx] = el.dataset.slider.split(':');
      const plan = state.plan.built[type];
      if (!plan) return;
      state.plan.built[type] = Object.assign(P.rebalance(plan, Number(idx), Number(el.value)), { builtFor: plan.builtFor });
      save(); renderPlanCards();
      const again = document.querySelector(`[data-slider="${type}:${idx}"]`);
      if (again) again.focus();
      return;
    }
    if (el.id === 'plan-text') { state.plan.text = el.value; save(); return; }
    if (el.dataset && el.dataset.path) {
      const val = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'radio' && !el.checked) return;
      setPath(el.dataset.path, val);
      save();
      renderAll();
    }
    if (el.dataset && el.dataset.gold !== undefined) {
      const i = Number(el.closest('[data-index]').dataset.index);
      const key = el.dataset.gold;
      state.zakat.goldItems[i][key] = el.type === 'checkbox' ? el.checked : el.value;
      save();
      renderZakat();
      renderGoldValues();
      renderLedger();
    }
    if (el.dataset && el.dataset.fast !== undefined) {
      const i = Number(el.closest('[data-index]').dataset.index);
      state.fasts.groups[i][el.dataset.fast] = el.value;
      save();
      renderFastVerdicts();
      renderFastsResult();
      renderLedger();
    }
  });
  document.addEventListener('change', (e) => {
    // selects fire change; radios too — reuse the input handler
    if (e.target.tagName === 'SELECT' || e.target.type === 'radio' || e.target.type === 'checkbox') {
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'add-gold') {
      state.zakat.goldItems.push({ label: '', grams: '', karat: '22', worn: true });
      save(); renderGoldList(); renderZakat();
    } else if (action === 'remove-gold') {
      state.zakat.goldItems.splice(Number(btn.closest('[data-index]').dataset.index), 1);
      save(); renderGoldList(); renderZakat(); renderLedger();
    } else if (action === 'add-fast') {
      state.fasts.groups.push({ days: '1', reason: 'temporary' });
      save(); renderFastList(); renderFastsResult(); renderLedger();
    } else if (action === 'remove-fast') {
      state.fasts.groups.splice(Number(btn.closest('[data-index]').dataset.index), 1);
      save(); renderFastList(); renderFastsResult(); renderLedger();
    } else if (action === 'people-plus') {
      state.fitr.people = Math.min(40, (Number(state.fitr.people) || 0) + 1);
      save(); renderFitr(); renderApplies(); renderLedger();
    } else if (action === 'people-minus') {
      state.fitr.people = Math.max(0, (Number(state.fitr.people) || 0) - 1);
      save(); renderFitr(); renderApplies(); renderLedger();
    } else if (action === 'applies') {
      state.applies[btn.dataset.key] = btn.dataset.value;
      save(); renderApplies();
    } else if (action === 'makeup' || action === 'kaffarah-day') {
      const f = fastsResult();
      const key = action === 'makeup' ? 'madeUp' : 'kaffarahDone';
      const max = action === 'makeup' ? f.makeUp : f.kaffarahDays * 60;
      state.fasts[key] = Math.max(0, Math.min(max, (Number(state.fasts[key]) || 0) + Number(btn.dataset.step)));
      save(); renderMakeUp();
    } else if (action === 'nisab') {
      state.settings.nisabBasis = btn.dataset.basis;
      save(); renderZakat(); renderLedger();
    } else if (action === 'jewellery-cautious') {
      state.zakat.jewelleryRule = state.zakat.jewelleryRule === 'cautious' ? 'school' : 'cautious';
      save(); renderZakat(); renderLedger();
    } else if (action === 'remove-payment') {
      const id = btn.dataset.id;
      state.payments = state.payments.filter((p) => p.id !== id);
      save(); renderLedger();
    } else if (action === 'log-from-campaign') {
      const form = $('#pay-form');
      form.type.value = btn.dataset.type;
      form.amount.value = btn.dataset.amount || '';
      form.where.value = 'LaunchGood';
      form.note.value = btn.dataset.title || '';
      syncEligible();
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.amount.focus();
    } else if (action === 'share') {
      share();
    } else if (action === 'plan-cause' || action === 'plan-country') {
      const list = action === 'plan-cause' ? state.plan.causes : state.plan.countries;
      const v = btn.dataset.value;
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1); else list.push(v);
      save(); renderPlanPrefs();
    } else if (action === 'plan-read') {
      readPlanText();
    } else if (action === 'make-plan') {
      makePlan();
    } else if (action === 'plan-timing') {
      state.plan.timing = btn.dataset.value;
      save(); renderPlan();
    } else if (action === 'plan-swap') {
      swapPick(btn.dataset.type, Number(btn.dataset.index));
    } else if (action === 'plan-given') {
      markGiven(btn.dataset.type, Number(btn.dataset.index));
    } else if (action === 'reset') {
      // Two-step confirm without a browser dialog.
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1';
        btn.textContent = 'Tap again to clear everything';
        setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'Clear my data'; }, 4000);
        return;
      }
      btn.dataset.armed = '';
      btn.textContent = 'Clear my data';
      state = clone(DEFAULTS); save(); hydrateInputs(); renderAll(true); toast('Cleared');
    }
  });

  // ---------- quick estimate ----------
  function renderQuick() {
    const q = state.quick;
    const has = num(q.savings) || num(q.extras) || num(q.people);
    const el = $('#quick-result');
    if (!has) { el.innerHTML = ''; return; }
    const r = R.quickEstimate({ savings: q.savings, extras: q.extras, people: q.people, prices: prices(), fitrPerPerson: state.settings.fitrPerPerson });
    const below = num(q.savings) + num(q.extras) < r.nisabSilver;
    el.innerHTML = `
      <div class="quick-numbers">
        <div class="qn"><span>Zakat, roughly</span><b>${fmt(r.zakat)}</b></div>
        <div class="qn"><span>Zakat al-Fitr</span><b>${fmt(r.fitr)}</b></div>
        <div class="qn total"><span>About</span><b>${fmt(r.total)}</b></div>
      </div>
      <p class="note">${below ? `You may be below the nisab (${fmt(r.nisabSilver)} using silver), so no Zakat on wealth — Zakat al-Fitr still applies. ` : ''}A rough guide using the silver nisab. Gold jewellery, retirement accounts and debts can change it — the full check takes about 3 minutes.</p>`;
  }

  // ---------- zakat ----------
  function renderNisabCards() {
    const n = R.nisabValues(prices());
    const basis = state.settings.nisabBasis;
    $('#nisab-cards').innerHTML = ['silver', 'gold'].map((b) => `
      <button type="button" class="choice ${basis === b ? 'selected' : ''}" data-action="nisab" data-basis="${b}">
        <small>${b === 'silver' ? `Silver · ${R.NISAB_SILVER_GRAMS} g` : `Gold · ${R.NISAB_GOLD_GRAMS} g`}</small>
        <span class="amt">${fmt(n[b])}</span>
        <small>${b === 'silver' ? 'Lower threshold. Many scholars prefer it for cash, because it benefits the poor.' : 'Higher threshold. Used by some organisations.'}</small>
      </button>`).join('');
  }

  function renderGoldList() {
    const items = state.zakat.goldItems;
    $('#gold-list').innerHTML = items.length
      ? items.map((it, i) => `
        <div class="gold-row" data-index="${i}">
          <label class="field"><span>Weight (g)</span><input inputmode="decimal" data-gold="grams" value="${esc(it.grams)}" placeholder="e.g. 20" /></label>
          <label class="field"><span>Karat</span>
            <select data-gold="karat">${[24, 22, 21, 18, 14].map((k) => `<option value="${k}" ${String(it.karat) === String(k) ? 'selected' : ''}>${k}k</option>`).join('')}</select>
          </label>
          <label class="check"><input type="checkbox" data-gold="worn" ${it.worn ? 'checked' : ''}/> <span>I wear it regularly</span></label>
          <button class="icon-btn" data-action="remove-gold" aria-label="Remove item">✕</button>
          <span class="val" data-goldval="${i}"></span>
        </div>`).join('')
      : '<p class="muted small">No gold added.</p>';
    renderGoldValues();
  }
  function renderGoldValues() {
    state.zakat.goldItems.forEach((it, i) => {
      const el = $(`[data-goldval="${i}"]`);
      if (el) el.textContent = num(it.grams) ? `≈ ${fmt(R.goldItemValue(it, state.settings.goldPerGram))} of pure gold` : '';
    });
  }

  function renderJewelleryExplain() {
    const anyWorn = state.zakat.goldItems.some((it) => it.worn && num(it.grams));
    const el = $('#jewellery-explain');
    if (!anyWorn) { el.innerHTML = ''; return; }
    const school = state.settings.school;
    const cautious = state.zakat.jewelleryRule === 'cautious';
    const included = R.jewelleryIncluded(school, state.zakat.jewelleryRule);
    el.innerHTML = `<b>Worn jewellery:</b> Hanafi scholars count it; Shafi’i, Maliki and Hanbali scholars don’t, if it’s worn regularly and within what’s customary.
      Right now it is <b>${included ? 'counted' : 'not counted'}</b>${school === 'unsure' && !cautious ? ' (cautious option, because you haven’t picked a school)' : ''}.
      ${school !== 'hanafi' && school !== 'unsure' ? `<br><button class="btn small" data-action="jewellery-cautious" style="margin-top:8px">${cautious ? 'Follow my school instead' : 'Count it anyway (cautious)'}</button>` : ''}`;
  }

  function renderZakat() {
    renderNisabCards();
    renderJewelleryExplain();
    const r = zakatResult();
    const rows = r.lines.map((l) => `<li><span>${esc(l.label)}</span><span>${fmt(l.amount)}</span></li>`).join('');
    $('#zakat-result').innerHTML = `
      <h3>Your Zakat</h3>
      <ul class="rows">
        ${rows || '<li class="sub"><span>Add what you own on the left</span><span></span></li>'}
        ${r.debts ? `<li class="sub"><span>Minus debts due now</span><span>−${fmt(r.debts)}</span></li>` : ''}
        <li class="strong"><span>Net zakatable wealth</span><span>${fmt(r.net)}</span></li>
        <li class="sub"><span>Nisab (${r.basis})</span><span>${fmt(r.threshold)}</span></li>
      </ul>
      <span class="status ${r.meetsNisab ? 'ok' : 'no'}">${r.meetsNisab ? 'Above the nisab' : 'Below the nisab'}</span>
      <div class="due">${fmt(r.due)}</div>
      <div class="due-label">Zakat due · 2.5% of ${fmt(r.net)}</div>
      ${r.notes.length ? `<ul class="rnotes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`;
    $('#mobile-due').innerHTML = `<span>Zakat due</span><b>${fmt(r.due)}</b>`;
  }

  // ---------- fitr ----------
  function renderFitr() {
    const r = fitrResult();
    $('#people-out').textContent = r.people;
    $('#fitr-rate').textContent = `${fmt(r.perPerson)} per person · change it under “Today’s values” on the Start page`;
    $('#fitr-due').textContent = fmt(r.due);
    renderCountdown();
  }

  // ---------- Eid countdown ----------
  function localDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  function renderCountdown() {
    const el = $('#fitr-countdown');
    const eid = localDate(state.settings.eidDate);
    if (!eid) { el.innerHTML = ''; return; }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((eid - today) / 86400000);
    const when = eid.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    el.innerHTML = days > 0
      ? `<b>${days} day${days === 1 ? '' : 's'}</b> until Eid al-Fitr <span class="muted">(expected ${esc(when)})</span><br><span class="muted small">Pay before the Eid prayer, ideally a few days early so it reaches families in time.</span>`
      : days === 0
        ? '<b>Eid is expected today.</b> <span class="muted">Pay before the Eid prayer if you haven’t yet.</span>'
        : `<span class="muted">The Eid date (${esc(when)}) has passed. Update it under “Today’s values” on the Start page.</span>`;
  }

  // ---------- fasts ----------
  function renderFastList() {
    const groups = state.fasts.groups;
    $('#fast-empty').hidden = groups.length > 0;
    $('#fast-list').innerHTML = groups.map((g, i) => `
      <div class="fast-row" data-index="${i}">
        <label class="field"><span>Days</span><input inputmode="numeric" data-fast="days" value="${esc(g.days)}" /></label>
        <label class="field"><span>Why?</span>
          <select data-fast="reason">${Object.entries(R.FAST_REASONS).map(([k, label]) => `<option value="${k}" ${g.reason === k ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>
        </label>
        <button class="icon-btn" data-action="remove-fast" aria-label="Remove">✕</button>
        <div class="fast-verdict" data-verdict="${i}"></div>
      </div>`).join('');
    renderFastVerdicts();
  }
  function renderFastVerdicts() {
    const res = fastsResult().results;
    res.forEach((r, i) => {
      const el = $(`[data-verdict="${i}"]`);
      if (!el) return;
      const parts = [];
      if (r.makeUp) parts.push(`<b>Make up ${r.makeUp} day${r.makeUp > 1 ? 's' : ''}</b>`);
      if (r.fidya) parts.push(`<b>Fidya ${fmt(r.fidya)}</b>`);
      if (r.kaffarahDays) parts.push(`<b>Kaffarah for ${r.kaffarahDays} fast${r.kaffarahDays > 1 ? 's' : ''}</b>`);
      el.className = `fast-verdict ${r.kaffarahDays ? 'heavy' : r.fidya ? 'pay' : ''}`;
      el.innerHTML = `${parts.join(' · ') || 'Enter the number of days'}<br>${r.notes.map(esc).join(' ')}`;
    });
    $('#kaffarah-card').hidden = !res.some((r) => r.kaffarahDays);
  }
  function renderFastsResult() {
    const f = fastsResult();
    const o = owed();
    $('#fasts-result').innerHTML = `
      <h3>What this means</h3>
      <ul class="rows">
        <li><span>Fasts to make up</span><span>${f.makeUp}</span></li>
        <li><span>Fidya</span><span>${fmt(f.fidya)}</span></li>
        <li><span>Kaffarah fasts</span><span>${f.kaffarahDays ? `${f.kaffarahDays} × 60 days` : '—'}</span></li>
        ${f.kaffarahDays ? `<li class="sub"><span>${state.fasts.cannotFast60 ? 'Feeding 60 people instead' : 'If you can’t fast, feeding 60 people would be'}</span><span>${fmt(f.kaffarah)}</span></li>` : ''}
        <li class="strong"><span>To pay</span><span>${fmt(o.fidya + o.kaffarah)}</span></li>
      </ul>
      <ul class="rnotes"><li>Fidya is about one person’s meals a day. Kaffarah is 60 times that — it’s worth getting the reason right.</li></ul>`;
    renderMakeUp();
  }

  // ---------- make-up fasts counter ----------
  function counterHtml(title, done, total, action, note) {
    const pct = total ? Math.round((done / total) * 100) : 0;
    return `<div class="counter">
      <div class="counter-head"><h3>${title}</h3><span class="counter-num"><b>${done}</b> of ${total} done</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="counter-btns">
        <button class="round" data-action="${action}" data-step="-1" aria-label="One fewer">−</button>
        <button class="btn small primary" data-action="${action}" data-step="1">+1 fast done</button>
      </div>
      ${done >= total && total ? '<p class="done-tag">All done ✓ May Allah accept them.</p>' : `<p class="note">${note}</p>`}
    </div>`;
  }
  function renderMakeUp() {
    const f = fastsResult();
    const el = $('#makeup-card');
    const kDays = state.fasts.cannotFast60 ? 0 : f.kaffarahDays * 60;
    state.fasts.madeUp = Math.min(Number(state.fasts.madeUp) || 0, f.makeUp);
    state.fasts.kaffarahDone = Math.min(Number(state.fasts.kaffarahDone) || 0, kDays);
    el.hidden = !f.makeUp && !kDays;
    el.innerHTML =
      (f.makeUp ? counterHtml('Make-up fasts', state.fasts.madeUp, f.makeUp, 'makeup', 'Tap each time you make one up. Aim to finish before next Ramadan.') : '') +
      (kDays ? counterHtml('Kaffarah fasting', state.fasts.kaffarahDone, kDays, 'kaffarah-day', '60 days in a row for each fast. If the run is broken without a valid reason, it usually starts again — check with a scholar.') : '');
  }

  // ---------- ledger ----------
  function syncEligible() {
    const form = $('#pay-form');
    const show = (form.type.value === 'zakat' || form.type.value === 'fitr') && form.where.value !== 'LaunchGood';
    $('#eligible-check').hidden = !show;
  }
  $('#pay-form').addEventListener('change', syncEligible);
  $('#pay-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const amount = num(form.amount.value);
    if (!amount) { toast('Enter an amount'); return; }
    let type = form.type.value;
    const where = form.where.value;
    let movedToSadaqah = false;
    if ((type === 'zakat' || type === 'fitr') && where !== 'LaunchGood' && !form.eligible.checked) {
      // Zakat only counts if the recipient is eligible. Unconfirmed → counted as general charity.
      type = 'sadaqah';
      movedToSadaqah = true;
    }
    state.payments.unshift({ id: String(Date.now()), type, amount, where, note: form.note.value.trim(), date: new Date().toISOString().slice(0, 10) });
    save();
    form.reset();
    syncEligible();
    renderLedger();
    toast(movedToSadaqah
      ? `Logged as sadaqah — tick “can receive Zakat” to count it as Zakat`
      : `Added ${fmt(amount)} to ${TYPE_LABEL[type]}`, movedToSadaqah ? 4500 : 2200);
  });

  function renderLedger() {
    const sum = R.ledgerSummary(owed(), state.payments);
    const pct = sum.totalOwed ? Math.round(((sum.totalOwed - sum.totalRemaining) / sum.totalOwed) * 100) : 0;
    $('#nav-remaining').textContent = sum.totalRemaining > 0 ? fmt(sum.totalRemaining) : '';

    if (sum.settled) {
      $('#total-card').className = 'card total-card settled-card';
      $('#total-card').innerHTML = `
        <div style="width:100%">
          <h2>Your Ramadan dues are settled ✓</h2>
          <p>May Allah accept it from you.${sum.sadaqah ? ` Plus ${fmt(sum.sadaqah)} in extra charity.` : ''}</p>
          <button class="btn gold" data-action="share">Share that I’m settled (no amounts)</button>
        </div>`;
    } else {
      $('#total-card').className = 'card total-card';
      $('#total-card').innerHTML = sum.totalOwed
        ? `<div><div class="muted small">Still to give</div><div class="big">${fmt(sum.totalRemaining)}</div><div class="muted small">of ${fmt(sum.totalOwed)} owed · ${pct}% done</div></div>
           <div style="flex:1;min-width:200px"><div class="bar"><i style="width:${pct}%"></i></div></div>`
        : `<div><div class="big">Nothing owed yet</div><div class="muted small">Work through Zakat, Zakat al-Fitr and missed fasts first — or log a payment below.</div></div>
           <a class="btn primary" href="#zakat">Start with Zakat →</a>`;
    }

    $('#ledger-rows').innerHTML = sum.rows.map((r) => {
      const p = r.owed ? Math.min(100, Math.round((r.paid / r.owed) * 100)) : 0;
      const cls = !r.owed && !r.paid ? 'none' : r.owed && !r.remaining ? 'done' : '';
      return `<div class="lrow ${cls}">
        <h4>${TYPE_LABEL[r.type]}</h4>
        <div class="rem">${r.owed && !r.remaining ? 'Done ✓' : fmt(r.remaining)}</div>
        <div class="nums"><span>Owed ${fmt(r.owed)}</span><span>Paid ${fmt(r.paid)}</span></div>
        <div class="bar"><i style="width:${p}%"></i></div>
        ${r.extra ? `<div class="note">${fmt(r.extra)} more than owed — counts as extra reward.</div>` : ''}
      </div>`;
    }).join('');

    const list = $('#payments');
    list.innerHTML = state.payments.length
      ? state.payments.map((p) => `<li>
          <div><div class="tag">${TYPE_LABEL[p.type] || 'Sadaqah'}</div>${fmt(p.amount)} · ${esc(p.where)}${p.note ? ` · <span class="muted">${esc(p.note)}</span>` : ''}</div>
          <button class="icon-btn" data-action="remove-payment" data-id="${esc(p.id)}" aria-label="Remove payment">✕</button>
        </li>`).join('')
      : '<li class="empty">Nothing logged yet.</li>';

    if (location.hash === '#ledger') renderPayRest();
  }

  // ---------- pay the rest (LaunchGood campaigns) ----------
  const campaignCache = {};
  let payRestKey = '';
  async function fetchCampaigns(type) {
    if (campaignCache[type]) return campaignCache[type];
    try {
      const res = await fetch(`/api/campaigns?type=${encodeURIComponent(type)}`);
      if (!res.ok) throw new Error(String(res.status));
      campaignCache[type] = await res.json();
    } catch (e) {
      // No server (e.g. static preview): fall back to the bundled sample campaigns.
      try {
        const all = await (await fetch('sample-campaigns.json')).json();
        const needsZakat = type === 'zakat' || type === 'fitr';
        campaignCache[type] = { source: 'sample', campaigns: all.filter((c) => c.types.includes(type) && (!needsZakat || c.zakatVerified)) };
      } catch (e2) {
        campaignCache[type] = { source: 'offline', campaigns: [] };
      }
    }
    return campaignCache[type];
  }

  async function renderPayRest() {
    const sum = R.ledgerSummary(owed(), state.payments);
    const todo = sum.rows.filter((r) => r.remaining > 0);
    const key = todo.map((r) => `${r.type}:${r.remaining}`).join('|');
    if (key === payRestKey) return;
    payRestKey = key;
    const wrap = $('#pay-rest');
    if (!todo.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = '<div class="card"><h3>Pay the rest on LaunchGood</h3><p class="muted small">Loading campaigns…</p></div>';
    const groups = await Promise.all(todo.map(async (r) => ({ r, data: await fetchCampaigns(r.type) })));
    const anySample = groups.some((g) => g.data.source !== 'launchgood');
    wrap.innerHTML = `<div class="card">
      <h3>Pay the rest on LaunchGood</h3>
      <p class="muted small">Each obligation is matched to the right kind of campaign: Zakat and Zakat al-Fitr only to Zakat-verified campaigns, Fidya and Kaffarah to feeding campaigns.</p>
      ${groups.map(({ r, data }) => `
        <div class="pay-group">
          <h4>${TYPE_LABEL[r.type]} — ${fmt(r.remaining)} left</h4>
          ${data.campaigns.length ? `<div class="campaigns">${data.campaigns.map((c) => `
            <div class="camp">
              ${c.zakatVerified ? '<span class="badge">Zakat-verified</span>' : ''}
              <h4>${esc(c.title)}</h4>
              <div class="org">${esc(c.org)}</div>
              ${c.goal ? `<div class="bar"><i style="width:${Math.min(100, Math.round((c.raised / c.goal) * 100))}%"></i></div><div class="org">${esc(R.fmt(c.raised, c.currency))} of ${esc(R.fmt(c.goal, c.currency))}</div>` : ''}
              <a class="btn primary small" href="${esc(safeLink(c.url))}" target="_blank" rel="noopener">Give on LaunchGood ↗</a>
              <button class="link small" data-action="log-from-campaign" data-type="${r.type}" data-amount="${r.remaining}" data-title="${esc(c.title)}">I gave — log it</button>
            </div>`).join('')}</div>` : '<p class="muted small">No campaigns available right now.</p>'}
        </div>`).join('')}
      <div class="actions"><a class="btn gold" href="#plan">Make my giving plan →</a><span class="muted small">Split what's left across a few campaigns, with a reason for each.</span></div>
      ${anySample ? '<p class="source-note">Showing sample campaigns. Connect the LaunchGood API (see README) to show live, verified campaigns.</p>' : ''}
    </div>`;
  }


  // ---------- what applies to me ----------
  function hasZakatData() {
    const z = state.zakat;
    return ['cash', 'owedToYou', 'crypto', 'businessStock', 'silverGrams', 'shares', 'retirement'].some((k) => num(z[k]) > 0) || z.goldItems.length > 0;
  }
  function renderApplies() {
    const a = state.applies || {};
    $$('#applies [data-action="applies"]').forEach((b) => {
      const on = (a[b.dataset.key] || '') === b.dataset.value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('#applies-people').textContent = Number(state.fitr.people) || 0;
    const nisab = R.nisabValues(prices()).silver;
    if (nisab > 0) $('#q-wealth-text').textContent = `Do your cash, savings, gold and investments add up to more than ${fmt(nisab)} (the nisab)?`;

    const hideZakat = a.wealth === 'no' && !hasZakatData();
    const hideGold = a.gold === 'no' && !state.zakat.goldItems.length && !num(state.zakat.silverGrams);
    const hideFasts = a.fasts === 'no' && !state.fasts.groups.length;
    $('.steps a[data-step="zakat"]').hidden = hideZakat;
    $('.steps a[data-step="fasts"]').hidden = hideFasts;
    $('#gold-card').hidden = hideGold;
    $('#start-next').setAttribute('href', hideZakat ? '#fitr' : '#zakat');
    $('#start-fasts').hidden = hideFasts;
    const fn = $('#fitr-next');
    fn.setAttribute('href', hideFasts ? '#ledger' : '#fasts');
    fn.textContent = hideFasts ? 'Next: my ledger →' : 'Next: missed fasts →';

    const steps = [];
    if (!hideZakat) steps.push('Zakat');
    steps.push('Zakat al-Fitr');
    if (!hideFasts) steps.push('Missed fasts');
    steps.push('My ledger', 'My plan');
    const answered = ['wealth', 'gold', 'fasts'].some((k) => a[k]);
    $('#applies-sum').innerHTML = answered
      ? `Your steps: <b>${steps.join(' → ')}</b>${a.wealth === 'no' ? '<br><span class="muted small">Zakat isn’t due below the nisab. You can still give sadaqah.</span>' : ''}`
      : '';
  }

  // ---------- giving plan ----------
  const PLAN_TYPES = ['zakat', 'fitr', 'fidya', 'kaffarah'];
  const QUICK_COUNTRIES = ['PS', 'SD', 'SY', 'YE', 'AF', 'PK', 'BD', 'SO', 'LB', 'MM'];
  const poolCache = {};

  function safeLink(url) {
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' && (u.hostname === 'launchgood.com' || u.hostname.endsWith('.launchgood.com'))) return u.href;
    } catch (e) { /* fall through */ }
    return 'https://www.launchgood.com';
  }

  function remainingByType() {
    const sum = R.ledgerSummary(owed(), state.payments);
    const out = {};
    sum.rows.forEach((r) => { out[r.type] = r.remaining; });
    return out;
  }

  function readPlanText() {
    const parsed = P.parseIntentKeywords(state.plan.text);
    parsed.causes.forEach((c) => { if (!state.plan.causes.includes(c)) state.plan.causes.push(c); });
    parsed.countries.forEach((c) => { if (!state.plan.countries.includes(c)) state.plan.countries.push(c); });
    save(); renderPlanPrefs();
    if (!parsed.causes.length && !parsed.countries.length) toast('Couldn’t pick out a cause or place — tap the chips instead', 3500);
  }

  async function fetchPool(type) {
    const key = `${type}|${state.plan.causes.join(',')}|${state.plan.countries.join(',')}`;
    if (poolCache[key]) return poolCache[key];
    let data;
    try {
      const qs = new URLSearchParams({ type, pool: '1', causes: state.plan.causes.join(','), countries: state.plan.countries.join(',') });
      const res = await fetch(`/api/campaigns?${qs}`);
      if (!res.ok) throw new Error(String(res.status));
      data = await res.json();
    } catch (e) {
      try {
        const all = await (await fetch('sample-campaigns.json')).json();
        data = { source: 'sample', campaigns: all };
      } catch (e2) {
        data = { source: 'offline', campaigns: [] };
      }
    }
    poolCache[key] = data;
    return data;
  }

  const slim = (c) => ({
    id: c.id, title: c.title, org: c.org, url: c.url, raised: c.raised, goal: c.goal, currency: c.currency || 'USD',
    fundedPercentage: c.fundedPercentage, zakatVerified: c.zakatVerified, categories: c.categories || [], country: c.country || '',
    daysLeft: c.daysLeft == null ? null : c.daysLeft, sample: Boolean(c.sample), types: c.types,
  });

  async function makePlan() {
    if (state.plan.text && !state.plan.causes.length && !state.plan.countries.length) readPlanText();
    const rem = remainingByType();
    const todo = PLAN_TYPES.filter((t) => rem[t] > 0);
    if (!todo.length) { toast('Nothing left to give — check your ledger'); return; }
    $('#plan-cards').innerHTML = '<div class="card"><p class="muted">Finding campaigns on LaunchGood…</p></div>';
    const prefs = { causes: state.plan.causes, countries: state.plan.countries };
    const built = {};
    let anySample = false;
    for (const type of todo) {
      const pool = await fetchPool(type);
      if (pool.source !== 'launchgood') anySample = true;
      const plan = P.buildPlan({ amount: rem[type], type, prefs, campaigns: pool.campaigns, currency: 'USD' });
      plan.picks = plan.picks.map((p) => Object.assign({}, p, { campaign: slim(p.campaign), given: false }));
      plan.builtFor = rem[type];
      built[type] = plan;
    }
    state.plan.built = built;
    state.plan.sample = anySample;
    save(); renderPlan();
    const first = $('#plan-cards .plan-card');
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function swapPick(type, index) {
    const plan = state.plan.built[type];
    if (!plan || !plan.picks[index]) return;
    const pool = await fetchPool(type);
    const used = new Set(plan.picks.map((p) => p.campaign.id));
    const share = plan.picks[index].amount;
    const next = P.eligibleCampaigns(type, pool.campaigns)
      .filter((c) => !used.has(c.id))
      .map((c) => ({ c, s: P.scoreCampaign(c, state.plan, share, 'USD') }))
      .sort((a, b) => b.s.score - a.s.score || (b.c.fundedPercentage || 0) - (a.c.fundedPercentage || 0))[0];
    if (!next) { toast('No other matching campaigns right now'); return; }
    plan.picks[index] = Object.assign({}, plan.picks[index], { campaign: slim(next.c), reasons: next.s.reasons, finishes: false, given: false });
    save(); renderPlanCards();
  }

  function markGiven(type, index) {
    const plan = state.plan.built[type];
    const pick = plan && plan.picks[index];
    if (!pick || pick.given) return;
    pick.given = true;
    state.payments.unshift({ id: String(Date.now()), type, amount: pick.amount, where: 'LaunchGood', note: pick.campaign.title.slice(0, 80), date: new Date().toISOString().slice(0, 10) });
    save(); renderLedger(); renderPlanCards();
    toast(`Logged ${fmt(pick.amount)} to ${TYPE_LABEL[type]}`);
  }

  function renderPlanPrefs() {
    const ta = $('#plan-text');
    if (ta && document.activeElement !== ta) ta.value = state.plan.text || '';
    const countries = QUICK_COUNTRIES.concat(state.plan.countries.filter((c) => !QUICK_COUNTRIES.includes(c)));
    $('#plan-causes').innerHTML = Object.keys(P.CAUSES).map((k) =>
      `<button class="chip ${state.plan.causes.includes(k) ? 'on' : ''}" data-action="plan-cause" data-value="${k}" aria-pressed="${state.plan.causes.includes(k)}">${esc(P.CAUSES[k])}</button>`).join('');
    $('#plan-countries').innerHTML = countries.map((k) =>
      `<button class="chip ${state.plan.countries.includes(k) ? 'on' : ''}" data-action="plan-country" data-value="${esc(k)}" aria-pressed="${state.plan.countries.includes(k)}">${esc(P.COUNTRY_NAMES[k] || k)}</button>`).join('');
  }

  function renderPlanCards() {
    const wrap = $('#plan-cards');
    const rem = remainingByType();
    const built = state.plan.built || {};
    const types = PLAN_TYPES.filter((t) => built[t] && built[t].picks && (built[t].picks.length || built[t].note));
    if (!PLAN_TYPES.some((t) => rem[t] > 0) && !types.length) {
      wrap.innerHTML = `<div class="card"><h3>Nothing left to give</h3><p class="muted">Work out what you owe first, or check your ledger.</p><a class="btn primary" href="#ledger">Go to my ledger</a></div>`;
      $('#plan-timing').innerHTML = '';
      return;
    }
    if (!types.length) { wrap.innerHTML = ''; $('#plan-timing').innerHTML = ''; return; }

    const stale = types.some((t) => {
      const plan = built[t];
      const givenSum = plan.picks.filter((p) => p.given).reduce((s, p) => s + p.amount, 0);
      return Math.abs((rem[t] || 0) - (plan.amount - givenSum)) > 0.01;
    }) || PLAN_TYPES.some((t) => rem[t] > 0 && !built[t]);

    wrap.innerHTML = (stale ? `<div class="card stale"><b>Your amounts have changed since this plan.</b> <button class="btn small primary" data-action="make-plan">Make it again</button></div>` : '') +
      types.map((t) => {
        const plan = built[t];
        const locked = plan.picks.some((p) => p.given);
        return `<div class="card plan-card">
          <div class="card-head"><h3>${TYPE_LABEL[t]} · ${fmt(plan.amount)}</h3><span class="pill">${plan.picks.length} campaign${plan.picks.length === 1 ? '' : 's'}</span></div>
          <p class="muted small">${t === 'zakat' || t === 'fitr' ? 'Zakat-verified campaigns only.' : 'Feeding campaigns only.'}${t === 'fitr' ? ' Give it before the Eid prayer.' : ''}</p>
          ${plan.note ? `<p class="note">${esc(plan.note)}</p>` : ''}
          ${plan.picks.map((p, i) => {
            const c = p.campaign;
            const pct = c.goal ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;
            return `<div class="pick ${p.given ? 'given' : ''}">
              <div class="pick-main">
                <div class="pick-amt">${fmt(p.amount)}<span>${p.pct}%</span></div>
                <div>
                  <h4>${esc(c.title)}</h4>
                  <div class="org">${esc(c.org)}${c.currency && c.currency !== 'USD' ? ` · raises in ${esc(c.currency)}` : ''}</div>
                  <ul class="why">${p.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
                  ${c.goal ? `<div class="bar thin"><i style="width:${pct}%"></i></div><div class="org">${esc(R.fmt(c.raised, c.currency))} of ${esc(R.fmt(c.goal, c.currency))}</div>` : ''}
                </div>
              </div>
              ${plan.picks.length > 1 && !locked ? `<label class="slider"><span class="sr">Share for ${esc(c.title)}</span><input type="range" min="0" max="100" step="5" value="${Math.round(p.pct)}" data-slider="${t}:${i}" /></label>` : ''}
              <div class="pick-actions">
                ${p.given ? '<span class="done-tag">Given ✓ logged in your ledger</span>' : `
                <a class="btn primary small" href="${esc(safeLink(c.url))}" target="_blank" rel="noopener">Give ${fmt(p.amount)} on LaunchGood ↗</a>
                <button class="btn small" data-action="plan-given" data-type="${t}" data-index="${i}">Mark as given</button>
                ${locked ? '' : `<button class="link small" data-action="plan-swap" data-type="${t}" data-index="${i}">Swap campaign</button>`}`}
              </div>
            </div>`;
          }).join('')}
        </div>`;
      }).join('') +
      (state.plan.sample ? '<p class="source-note">Some plans use sample campaigns because LaunchGood couldn’t be reached.</p>' : '');
    renderPlanTiming();
  }

  function renderPlanTiming() {
    const built = state.plan.built || {};
    const spread = PLAN_TYPES.filter((t) => t !== 'fitr' && built[t] && built[t].picks.length);
    const el = $('#plan-timing');
    if (!PLAN_TYPES.some((t) => built[t] && built[t].picks.length)) { el.innerHTML = ''; return; }
    const nights = state.plan.timing === 'nights';
    let table = '';
    if (nights && spread.length) {
      const cols = spread.map((t) => ({ t, rows: P.nightSchedule(built[t].amount) }));
      table = `<div class="scroll"><table class="nights"><thead><tr><th>Night</th>${cols.map((c) => `<th>${TYPE_LABEL[c.t]}</th>`).join('')}<th>Total</th></tr></thead><tbody>
        ${P.NIGHTS.map((n, i) => {
          const total = cols.reduce((s, c) => s + c.rows[i].amount, 0);
          return `<tr class="${n % 2 ? 'odd' : ''}"><td>${n}${n % 2 ? ' ★' : ''}</td>${cols.map((c) => `<td>${fmt(c.rows[i].amount)}</td>`).join('')}<td><b>${fmt(total)}</b></td></tr>`;
        }).join('')}</tbody></table></div>
        <p class="note">★ Odd nights get double — Laylat al-Qadr is most likely on one of them. Each night, give to the same campaigns in the same shares as your plan. ${built.fitr ? 'Zakat al-Fitr isn’t spread: give it in one go, before the Eid prayer.' : ''} ${built.zakat ? 'Zakat that is already due shouldn’t wait long — spreading it over these nights is fine once Ramadan has started.' : ''} LaunchGood’s Ramadan Challenge can automate nightly giving.</p>`;
    }
    el.innerHTML = `<div class="card">
      <h3>When to give</h3>
      <div class="seg" role="group" aria-label="When to give">
        <button class="${nights ? '' : 'on'}" data-action="plan-timing" data-value="now" aria-pressed="${!nights}">Give now</button>
        <button class="${nights ? 'on' : ''}" data-action="plan-timing" data-value="nights" aria-pressed="${nights}">Spread over the last 10 nights</button>
      </div>
      ${nights ? (spread.length ? table : '<p class="note">Only Zakat al-Fitr is left, and it isn’t spread: give it before the Eid prayer.</p>') : '<p class="note">Give each amount now, with the buttons above.</p>'}
    </div>`;
  }

  function renderPlan() {
    renderPlanPrefs();
    renderPlanCards();
  }

  // ---------- share ----------
  async function share() {
    const text = 'My Ramadan dues are settled ✓ Zakat, Zakat al-Fitr and missed fasts — all worked out and paid. Work out yours in 3 minutes:';
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title: 'Settled', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast('Copied — paste it anywhere');
    } catch (e) { /* user cancelled */ }
  }

  // ---------- misc ----------
  let toastTimer;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }

  function renderAll(full) {
    if (full) { renderGoldList(); renderFastList(); }
    renderApplies();
    renderQuick();
    renderZakat();
    renderGoldValues();
    renderFitr();
    renderFastVerdicts();
    renderFastsResult();
    renderLedger();
  }

  window.addEventListener('hashchange', route);
  hydrateInputs();
  syncEligible();
  renderAll(true);
  route();
})();
