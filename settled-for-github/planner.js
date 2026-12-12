/*
 * Settled — Giving Plan engine. Pure functions, no DOM, no network.
 * Works in the browser (window.SettledPlanner) and in Node (module.exports).
 *
 * Turns "what's left to give" into a short, explainable split across LaunchGood campaigns:
 *  - Hard rules: Zakat and Zakat al-Fitr → Zakat-verified campaigns only. Fidya and Kaffarah → feeding
 *    (food-water) campaigns only. Sponsored or advertising status is never used.
 *  - Score (each point shown as a plain reason): cause match +3, region match +2, gift finishes the
 *    campaign +2, close to goal (90%+) +1, emergency or ending within 14 days +1.
 *  - Split: 1–5 campaigns depending on amount; max 40% each (3+ picks), min 10%; max 2 per cause where
 *    possible; a pick that only needs a little to finish gets exactly that; round to $5 (or $1 under $100);
 *    any rounding remainder goes to the top pick.
 *  - Timing: give now, or spread over nights 21–29 with odd nights weighted double.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SettledPlanner = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const CAUSES = {
    orphans: 'Orphans',
    'food-water': 'Food and water',
    education: 'Education',
    health: 'Health',
    refugee: 'Refugees',
    'emergency-relief': 'Emergency relief',
    'mosque-community': 'Masjid and community',
    women: 'Women and widows',
  };

  // Words people type → LaunchGood categories.
  const CAUSE_WORDS = [
    [/\b(orphans?|yatee?m|kids|children|child)\b/, 'orphans'],
    [/\b(food|water|hunger|hungry|meals?|iftars?|feed(ing)?|wells?|famine)\b/, 'food-water'],
    [/\b(education|schools?|students?|learning|quran|books?)\b/, 'education'],
    [/\b(health|medical|medicine|hospitals?|doctors?|surgery|clinics?)\b/, 'health'],
    [/\b(refugees?|displaced|camps?)\b/, 'refugee'],
    [/\b(emergency|emergencies|disasters?|earthquakes?|floods?|war|urgent|relief)\b/, 'emergency-relief'],
    [/\b(masjids?|mosques?|community)\b/, 'mosque-community'],
    [/\b(women|widows?|mothers?|girls)\b/, 'women'],
  ];

  // Place names → ISO country codes (the LaunchGood API uses two-letter codes).
  const COUNTRIES = {
    PS: ['palestine', 'gaza', 'west bank'], SD: ['sudan'], SY: ['syria'], YE: ['yemen'], AF: ['afghanistan'],
    PK: ['pakistan'], BD: ['bangladesh'], SO: ['somalia'], LB: ['lebanon'], JO: ['jordan'], EG: ['egypt'],
    TR: ['turkey', 'turkiye'], IN: ['india'], ID: ['indonesia'], KE: ['kenya'], ET: ['ethiopia'],
    NG: ['nigeria'], MM: ['myanmar', 'rohingya', 'burma'], IQ: ['iraq'], LY: ['libya'], MA: ['morocco'],
    MY: ['malaysia'], UG: ['uganda'], ML: ['mali'], NE: ['niger'], TD: ['chad'], US: ['usa', 'america', 'united states'],
    GB: ['uk', 'britain', 'united kingdom', 'england'], CA: ['canada'], BA: ['bosnia'], AL: ['albania'],
    GH: ['ghana'], SN: ['senegal'], TZ: ['tanzania'], MW: ['malawi'], GM: ['gambia'], SS: ['south sudan'],
  };
  const COUNTRY_NAMES = {
    PS: 'Palestine', SD: 'Sudan', SY: 'Syria', YE: 'Yemen', AF: 'Afghanistan', PK: 'Pakistan', BD: 'Bangladesh',
    SO: 'Somalia', LB: 'Lebanon', JO: 'Jordan', EG: 'Egypt', TR: 'Türkiye', IN: 'India', ID: 'Indonesia',
    KE: 'Kenya', ET: 'Ethiopia', NG: 'Nigeria', MM: 'Myanmar', IQ: 'Iraq', LY: 'Libya', MA: 'Morocco',
    MY: 'Malaysia', UG: 'Uganda', ML: 'Mali', NE: 'Niger', TD: 'Chad', US: 'the US', GB: 'the UK', CA: 'Canada',
    BA: 'Bosnia', AL: 'Albania', GH: 'Ghana', SN: 'Senegal', TZ: 'Tanzania', MW: 'Malawi', GM: 'Gambia', SS: 'South Sudan',
  };

  const NIGHTS = [21, 22, 23, 24, 25, 26, 27, 28, 29];
  const nightWeight = (n) => (n % 2 ? 2 : 1);

  const round2 = (n) => Math.round(n * 100) / 100;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  /** Free text → { causes: [...categories], countries: [...ISO codes] }. Works with no AI. */
  function parseIntentKeywords(text) {
    const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z\s']/g, ' ') + ' ';
    const causes = [];
    CAUSE_WORDS.forEach(([re, cat]) => { if (re.test(t) && !causes.includes(cat)) causes.push(cat); });
    const countries = [];
    // Longest names first so "south sudan" wins over "sudan".
    const pairs = [];
    Object.keys(COUNTRIES).forEach((code) => COUNTRIES[code].forEach((name) => pairs.push([name, code])));
    pairs.sort((a, b) => b[0].length - a[0].length);
    let rest = t;
    pairs.forEach(([name, code]) => {
      const re = new RegExp(`\\b${name}\\b`);
      if (re.test(rest)) {
        if (!countries.includes(code)) countries.push(code);
        rest = rest.replace(new RegExp(`\\b${name}\\b`, 'g'), ' ');
      }
    });
    return { causes, countries };
  }

  /** Hard rules: which campaigns may receive this obligation. */
  function eligibleCampaigns(type, all) {
    return (all || []).filter((c) => {
      if (!c) return false;
      const cats = Array.isArray(c.categories) ? c.categories : [];
      const sampleOk = Array.isArray(c.types) && c.types.includes(type);
      if (type === 'zakat' || type === 'fitr') return c.zakatVerified === true && (cats.length ? true : sampleOk || !c.sample);
      if (type === 'fidya' || type === 'kaffarah') return cats.includes('food-water') || (c.sample && sampleOk);
      return true;
    });
  }

  function gapToGoal(c) {
    const g = num(c.goal) - num(c.raised);
    return g > 0 ? g : 0;
  }

  /** Score one campaign. share = roughly what this pick would get. */
  function scoreCampaign(c, prefs, share, currency) {
    const p = prefs || {};
    const cats = Array.isArray(c.categories) ? c.categories : [];
    const reasons = [];
    let score = 0;
    const cause = cats.find((x) => (p.causes || []).includes(x));
    if (cause) { score += 3; reasons.push(`Matches your cause: ${CAUSES[cause] || cause}`); }
    if (c.country && (p.countries || []).includes(c.country)) {
      score += 2; reasons.push(`In ${COUNTRY_NAMES[c.country] || c.country}`);
    }
    const gap = gapToGoal(c);
    const sameCurrency = (c.currency || 'USD') === (currency || 'USD');
    if (sameCurrency && gap > 0 && share > 0 && gap <= share) {
      score += 2; reasons.push(`Your gift can finish it: it needs ${money(gap, c.currency)} more`);
    } else if (num(c.fundedPercentage) >= 90 || (num(c.goal) > 0 && num(c.raised) / num(c.goal) >= 0.9)) {
      score += 1;
      const pct = c.fundedPercentage ? Math.round(num(c.fundedPercentage)) : Math.round((num(c.raised) / num(c.goal)) * 100);
      reasons.push(`${pct}% funded, close to its goal`);
    }
    if (cats.includes('emergency-relief')) { score += 1; reasons.push('Emergency appeal'); }
    else if (typeof c.daysLeft === 'number' && c.daysLeft > 0 && c.daysLeft <= 14) {
      score += 1; reasons.push(`Ends in ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'}`);
    }
    if (!reasons.length) reasons.push(c.zakatVerified ? 'Zakat-verified on LaunchGood' : 'Feeding campaign on LaunchGood');
    return { score, reasons };
  }

  function pickCount(amount) {
    if (amount < 100) return 1;
    if (amount < 500) return 2;
    if (amount < 2000) return 3;
    if (amount < 5000) return 4;
    return 5;
  }

  /** Spread pcts so that each is within [floor, cap] and they add up to 1. */
  function clampPcts(raw, cap, floor) {
    let p = raw.slice();
    for (let k = 0; k < 20; k++) {
      const fixed = p.map((x) => x > cap || x < floor);
      p = p.map((x) => Math.min(cap, Math.max(floor, x)));
      const total = p.reduce((s, x) => s + x, 0);
      const free = p.map((x, i) => !fixed[i] && x < cap && x > floor);
      const freeSum = p.reduce((s, x, i) => s + (free[i] ? x : 0), 0);
      if (Math.abs(total - 1) < 1e-9) break;
      if (freeSum <= 0) { p = p.map((x) => x / total); break; }
      const scale = (1 - (total - freeSum)) / freeSum;
      p = p.map((x, i) => (free[i] ? x * scale : x));
    }
    return p;
  }

  function roundUnit(amount, rate) {
    const r = num(rate) || 1;
    if (r >= 50) return amount / r >= 20 ? 100 : 10; // currencies like PKR: round to 100 or 10
    return amount / r >= 100 ? 5 : 1;
  }

  /**
   * Build a plan for one obligation.
   * Returns { type, amount, currency, picks: [{ campaign, pct, amount, reasons, finishes }], note }
   */
  function buildPlan({ amount, type, prefs, campaigns, currency, rate }) {
    const cur = currency || 'USD';
    const usdRate = num(rate) || 1; // units of this currency per 1 USD
    const total = round2(num(amount));
    const eligible = eligibleCampaigns(type, campaigns);
    const plan = { type, amount: total, currency: cur, rate: usdRate, picks: [], note: '' };
    if (total <= 0) return plan;
    if (!eligible.length) { plan.note = 'No matching campaigns right now. Try again later or change your choices.'; return plan; }

    const n = Math.min(pickCount(total / usdRate), eligible.length);
    const share = total / n;
    const ranked = eligible
      .map((c) => ({ c, s: scoreCampaign(c, prefs, share, cur) }))
      .sort((a, b) => b.s.score - a.s.score || num(b.c.fundedPercentage) - num(a.c.fundedPercentage) || String(a.c.id).localeCompare(String(b.c.id)));

    // Max 2 per cause where possible.
    const chosen = [];
    const perCause = {};
    ranked.forEach((r) => {
      if (chosen.length >= n) return;
      const key = (r.c.categories && r.c.categories[0]) || 'other';
      if ((perCause[key] || 0) >= 2) return;
      perCause[key] = (perCause[key] || 0) + 1;
      chosen.push(r);
    });
    ranked.forEach((r) => { if (chosen.length < n && !chosen.includes(r)) chosen.push(r); });

    // Percent split by score, capped.
    const weights = chosen.map((r) => r.s.score + 1);
    const wsum = weights.reduce((s, w) => s + w, 0);
    let pcts = weights.map((w) => w / wsum);
    if (n >= 3) pcts = clampPcts(pcts, 0.4, 0.1);

    // Dollars: finish-line picks get exactly what completes them, the rest is shared out.
    let amounts = pcts.map((p) => total * p);
    const finishes = chosen.map((r, i) => {
      const gap = gapToGoal(r.c);
      return (r.c.currency || 'USD') === cur && gap > 0 && gap < amounts[i];
    });
    if (finishes.some(Boolean) && !finishes.every(Boolean)) {
      let released = 0;
      amounts = amounts.map((a, i) => {
        if (!finishes[i]) return a;
        const exact = Math.ceil(gapToGoal(chosen[i].c));
        released += a - exact;
        return exact;
      });
      const others = amounts.reduce((s, a, i) => s + (finishes[i] ? 0 : a), 0);
      amounts = amounts.map((a, i) => (finishes[i] ? a : a + (released * a) / others));
    }

    // Round, remainder to the top non-finish pick (or the top pick).
    const unit = roundUnit(total, usdRate);
    amounts = amounts.map((a, i) => (finishes[i] ? a : Math.floor(a / unit) * unit));
    const top = finishes.indexOf(false) >= 0 ? finishes.indexOf(false) : 0;
    const diff = round2(total - amounts.reduce((s, a) => s + a, 0));
    amounts[top] = round2(amounts[top] + diff);

    plan.picks = chosen.map((r, i) => ({
      campaign: r.c,
      amount: round2(amounts[i]),
      pct: Math.round((amounts[i] / total) * 1000) / 10,
      reasons: r.s.reasons,
      finishes: finishes[i],
    }));
    return plan;
  }

  /** Change one pick's percent; the others share the rest in proportion. Returns a new plan. */
  function rebalance(plan, index, newPct) {
    const picks = plan.picks.map((p) => Object.assign({}, p));
    if (!picks[index] || picks.length < 2) return plan;
    const target = Math.max(0, Math.min(100, num(newPct)));
    const othersPct = picks.reduce((s, p, i) => s + (i === index ? 0 : p.pct), 0);
    picks.forEach((p, i) => {
      if (i === index) p.pct = target;
      else p.pct = othersPct > 0 ? (p.pct / othersPct) * (100 - target) : (100 - target) / (picks.length - 1);
    });
    const unit = roundUnit(plan.amount, plan.rate);
    picks.forEach((p) => { p.amount = Math.floor((plan.amount * p.pct) / 100 / unit) * unit; p.finishes = false; });
    const diff = round2(plan.amount - picks.reduce((s, p) => s + p.amount, 0));
    // Remainder to the largest pick other than the one being dragged (so the slider stays where it was put).
    let big = -1;
    picks.forEach((p, i) => { if (i !== index && (big < 0 || p.amount > picks[big].amount)) big = i; });
    picks[big].amount = round2(picks[big].amount + diff);
    picks.forEach((p) => { p.pct = Math.round((p.amount / plan.amount) * 1000) / 10; });
    return Object.assign({}, plan, { picks });
  }

  /** Spread an amount over nights 21–29, odd nights ×2. Returns [{ night, odd, amount }]. */
  function nightSchedule(amount) {
    const total = round2(num(amount));
    const units = NIGHTS.reduce((s, n) => s + nightWeight(n), 0);
    const rows = NIGHTS.map((n) => ({ night: n, odd: n % 2 === 1, amount: Math.floor((total * nightWeight(n) * 100) / units) / 100 }));
    const diff = round2(total - rows.reduce((s, r) => s + r.amount, 0));
    const n27 = rows.find((r) => r.night === 27);
    n27.amount = round2(n27.amount + diff);
    return rows;
  }

  /** Which nights to give on. mode: 'every' (21-29) or 'odd' (21, 23, 25, 27, 29). */
  function nightsFor(mode) { return mode === 'odd' ? NIGHTS.filter((n) => n % 2) : NIGHTS.slice(); }

  /**
   * Give each night only one or two gifts. Items are poured, in order, into the nights,
   * so a campaign only splits where one night ends and the next begins.
   * items: [{ id, amount }]. opts: { mode, oddBoost, minPiece }.
   * Returns { night: [{ id, amount }] } for every night in the mode (some may be empty).
   */
  function assignNights(items, opts) {
    const o = opts || {};
    const nights = nightsFor(o.mode).filter((n) => !o.from || n >= o.from);
    const minPiece = Math.round((num(o.minPiece) || 5) * 100);
    // boost 0-3: 0 even, 1 a bit more on odd nights, 2 double on odd nights, 3 most on the 27th.
    // In odd-nights mode every night is odd, so the levels lift the 27th instead.
    const lvl = Math.max(0, Math.min(3, Math.round(o.boost !== undefined ? num(o.boost) : (o.oddBoost ? 2 : 0))));
    const oddW = o.mode === 'odd' ? 1 : [1, 1.5, 2, 2][lvl];
    const w27 = o.mode === 'odd' ? [1, 1.5, 2, 3][lvl] : [1, 1, 1, 2.5][lvl];
    const w = (n) => (n % 2 ? oddW : 1) * (n === 27 ? w27 : 1);
    const list = (items || []).map((i) => ({ id: i.id, left: Math.round(num(i.amount) * 100) })).filter((i) => i.left > 0);
    const total = list.reduce((s, i) => s + i.left, 0);
    const map = {}; nights.forEach((n) => { map[n] = []; });
    if (!total) return map;
    const W = nights.reduce((s, n) => s + w(n), 0);
    // Nightly targets in whole units where possible; the remainder goes to night 27 (or the last night).
    const targets = nights.map((n) => Math.floor((total * w(n)) / W / 100) * 100);
    const extraAt = nights.indexOf(27) >= 0 ? nights.indexOf(27) : nights.length - 1;
    targets[extraAt] += total - targets.reduce((s, t) => s + t, 0);
    let cumTarget = 0; let given = 0; let k = 0;
    nights.forEach((n, ni) => {
      cumTarget += targets[ni];
      while (k < list.length && given < cumTarget) {
        const item = list[k];
        let take = Math.min(item.left, cumTarget - given);
        const isLast = ni === nights.length - 1;
        if (!isLast && take < minPiece && map[n].length && take < item.left) break; // too small: leave it for the next night
        if (!isLast && item.left - take < minPiece) take = item.left; // don't leave a tiny bit behind
        const prev = map[n].find((g) => g.id === item.id);
        if (prev) prev.amount += take; else map[n].push({ id: item.id, amount: take });
        item.left -= take; given += take;
        if (!item.left) k++;
      }
    });
    // Anything still left goes on the last night.
    const last = nights[nights.length - 1];
    list.forEach((item) => { if (item.left > 0) { const prev = map[last].find((g) => g.id === item.id); if (prev) prev.amount += item.left; else map[last].push({ id: item.id, amount: item.left }); item.left = 0; } });
    nights.forEach((n) => { map[n] = map[n].map((g) => ({ id: g.id, amount: g.amount / 100 })); });
    return map;
  }

  function money(n, currency) {
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 0 }).format(n || 0);
    } catch (e) {
      return '$' + Math.round(n || 0);
    }
  }

  return {
    CAUSES, COUNTRY_NAMES, NIGHTS,
    parseIntentKeywords, eligibleCampaigns, scoreCampaign, pickCount, buildPlan, rebalance, nightSchedule, nightsFor, assignNights,
  };
});
