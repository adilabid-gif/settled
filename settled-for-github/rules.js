/*
 * Settled — rules engine for Ramadan obligations.
 * Pure functions, no DOM. Works in the browser (window.SettledRules) and in Node (module.exports).
 *
 * Methodology (shown to users in the app's "How we calculate" panel):
 *  - Zakat al-Mal: 2.5% of net zakatable wealth held for a lunar year, if it is at or above the nisab.
 *    Nisab: 85 g of gold or 612.36 g of silver (values used in LaunchGood's Zakat guide).
 *    Debts due now are deducted. Hard cases (jewellery, retirement, long-term shares) show the main
 *    scholarly positions and let the user choose, with a "cautious" default.
 *  - Zakat al-Fitr: a fixed amount per person in the household, paid before the Eid prayer.
 *  - Missed fasts: decide between making up the fast (qada), Fidya (feeding one person per day) and
 *    Kaffarah (fast 60 consecutive days; feed 60 people only if unable), by reason and school.
 * The engine never guesses: anything uncertain becomes a note telling the user to check with a scholar.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SettledRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const ZAKAT_RATE = 0.025;
  const NISAB_GOLD_GRAMS = 85;
  const NISAB_SILVER_GRAMS = 612.36;
  const KAFFARAH_MEALS = 60;

  const SCHOOLS = {
    hanafi: 'Hanafi',
    shafii: "Shafi'i",
    maliki: 'Maliki',
    hanbali: 'Hanbali',
    unsure: 'Not sure',
  };

  const num = (v) => {
    const n = typeof v === 'string' ? parseFloat(v.replace(/,/g, '')) : Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const round2 = (n) => Math.round(n * 100) / 100;

  function nisabValues(prices) {
    const gold = num(prices && prices.goldPerGram) * NISAB_GOLD_GRAMS;
    const silver = num(prices && prices.silverPerGram) * NISAB_SILVER_GRAMS;
    return { gold: round2(gold), silver: round2(silver) };
  }

  /** Value of one gold item, adjusted for purity (karat / 24). */
  function goldItemValue(item, goldPerGram) {
    const grams = num(item.grams);
    const karat = Math.min(24, num(item.karat) || 24);
    return round2(grams * (karat / 24) * num(goldPerGram));
  }

  /**
   * Is worn jewellery zakatable for this user?
   * Hanafi: yes. Shafi'i / Maliki / Hanbali: no, if worn regularly and within customary limits.
   * jewelleryRule: 'school' (follow school) | 'cautious' (always include)
   */
  function jewelleryIncluded(school, jewelleryRule) {
    if (jewelleryRule === 'cautious') return true;
    if (school === 'hanafi' || school === 'unsure') return true;
    return false;
  }

  /**
   * Retirement accounts (401k, IRA, pension).
   * method: 'accessible' — value you could withdraw today after penalty and tax (common North American position)
   *         'full'       — full balance (cautious)
   *         'later'      — no Zakat until you can access it; then pay for past years (some scholars)
   */
  function retirementZakatable(balance, penaltyTaxPct, method) {
    const b = num(balance);
    if (method === 'full') return b;
    if (method === 'later') return 0;
    const pct = Math.min(100, num(penaltyTaxPct));
    return round2(b * (1 - pct / 100));
  }

  /**
   * Shares and funds.
   * method: 'full' — 2.5% of market value (cautious; required for shares you trade)
   *         'proxy30' — long-term holdings: 30% of market value as a proxy for the companies' zakatable assets
   */
  function sharesZakatable(value, method) {
    const v = num(value);
    return method === 'proxy30' ? round2(v * 0.3) : v;
  }

  function calculateZakat(input) {
    const p = input.prices || {};
    const school = input.school || 'unsure';
    const notes = [];
    const lines = [];

    const add = (label, amount, note) => {
      const a = round2(amount);
      if (a > 0) lines.push({ label, amount: a, note: note || '' });
      return a;
    };

    let total = 0;
    total += add('Cash and bank savings', num(input.cash));
    total += add('Money owed to you (likely to be repaid)', num(input.owedToYou));
    total += add('Crypto', num(input.crypto));
    total += add('Business stock for sale', num(input.businessStock));

    // Gold
    const includeWorn = jewelleryIncluded(school, input.jewelleryRule);
    let goldIncluded = 0;
    let goldExcluded = 0;
    (input.goldItems || []).forEach((it) => {
      const v = goldItemValue(it, p.goldPerGram);
      if (it.worn && !includeWorn) goldExcluded += v;
      else goldIncluded += v;
    });
    total += add('Gold', goldIncluded);
    if (goldExcluded > 0) {
      notes.push(
        `Worn jewellery worth ${fmt(goldExcluded)} is not counted, following the ${SCHOOLS[school]} position. ` +
          'Hanafi scholars count it. Choose "cautious" to include it.'
      );
    }

    // Silver
    total += add('Silver', num(input.silverGrams) * num(p.silverPerGram));

    // Shares
    total += add(
      input.sharesMethod === 'proxy30' ? 'Shares and funds (30% of value, long-term)' : 'Shares and funds',
      sharesZakatable(input.shares, input.sharesMethod)
    );

    // Retirement
    if (num(input.retirement) > 0) {
      const r = retirementZakatable(input.retirement, input.retirementPenaltyPct, input.retirementMethod);
      add('Retirement accounts', r);
      total += r;
      if (input.retirementMethod === 'later') {
        notes.push(
          'Retirement: you chose to pay when you can access the money. Keep a note — Zakat for each past year will be due then.'
        );
      }
    }

    // Deductions
    const debts = num(input.debtsDueNow);
    const net = round2(Math.max(0, total - debts));

    const nisab = nisabValues(p);
    const basis = input.nisabBasis === 'gold' ? 'gold' : 'silver';
    const threshold = nisab[basis];
    const pricesMissing = !(threshold > 0);
    const meetsNisab = !pricesMissing && net >= threshold;
    const due = meetsNisab ? round2(net * ZAKAT_RATE) : 0;

    if (pricesMissing) notes.push('Enter today’s gold and silver prices to check the nisab.');
    if (!meetsNisab && !pricesMissing && net > 0 && nisab.silver > 0 && net >= nisab.silver && basis === 'gold') {
      notes.push(
        `You are below the gold nisab (${fmt(nisab.gold)}) but above the silver nisab (${fmt(nisab.silver)}). ` +
          'Many scholars advise the silver nisab when you hold cash, because it benefits the poor.'
      );
    }
    if (input.hawlComplete === false) {
      notes.push('Zakat is due once your wealth has stayed at or above the nisab for one lunar year. You can still pay early.');
    }

    return {
      lines,
      gross: round2(total),
      debts: round2(debts),
      net,
      nisab,
      basis,
      threshold,
      meetsNisab,
      due,
      notes,
    };
  }

  function calculateFitr(people, perPerson) {
    const n = Math.floor(num(people));
    const rate = num(perPerson);
    return { people: n, perPerson: rate, due: round2(n * rate) };
  }

  /**
   * Missed fasts. Each group: { days, reason }
   * reasons:
   *  temporary      — illness you recover from, travel, menstruation, post-natal bleeding
   *  permanent      — chronic illness or old age, no expectation of being able to fast later
   *  pregnancy      — pregnant or nursing
   *  delayed        — last year's missed fasts not made up before this Ramadan, without a valid excuse
   *  ateDeliberately— deliberately ate or drank while fasting, without excuse
   *  intercourse    — broke the fast with intercourse
   */
  const FAST_REASONS = {
    temporary: 'Illness I recovered from, travel, period or post-natal bleeding',
    permanent: 'Long-term illness or old age — I can’t make them up',
    pregnancy: 'Pregnant or breastfeeding',
    delayed: 'Last Ramadan’s missed fasts I didn’t make up in time',
    ateDeliberately: 'I broke a fast on purpose by eating or drinking',
    intercourse: 'I broke a fast through intercourse',
  };

  function assessFast(group, school, fidyaPerDay) {
    const days = Math.floor(num(group.days));
    const rate = num(fidyaPerDay);
    const r = { reason: group.reason, days, makeUp: 0, fidya: 0, kaffarah: 0, kaffarahDays: 0, notes: [] };
    if (!days) return r;

    switch (group.reason) {
      case 'temporary':
        r.makeUp = days;
        r.notes.push('Make up these fasts before next Ramadan. No payment is due — Fidya does not replace a fast you can still make up.');
        break;
      case 'permanent':
        r.fidya = round2(days * rate);
        r.notes.push('Pay Fidya: feed one person for each day. If your health later returns, make up the fasts — the Fidya counts as charity.');
        break;
      case 'pregnancy':
        r.makeUp = days;
        if (school === 'shafii' || school === 'hanbali') {
          r.notes.push(
            'Make up the fasts. If you fasted out of fear for the baby only (not your own health), your school also asks for Fidya per day — add it below if that applies.'
          );
        } else if (school === 'hanafi') {
          r.notes.push('Make up the fasts. No Fidya is due in the Hanafi school.');
        } else {
          r.notes.push('Make up the fasts. Schools differ on adding Fidya when the fear was only for the baby — check with a scholar.');
        }
        break;
      case 'delayed':
        r.makeUp = days;
        if (school === 'hanafi') {
          r.notes.push('Make up the fasts. In the Hanafi school no Fidya is added for the delay.');
        } else {
          r.fidya = round2(days * rate);
          r.notes.push(
            school === 'unsure'
              ? 'Make up the fasts. Most schools (not Hanafi) also add one Fidya per day for the delay — shown here as the cautious option.'
              : 'Make up the fasts and pay one Fidya per day for the delay.'
          );
        }
        break;
      case 'ateDeliberately':
        r.makeUp = days;
        if (school === 'shafii' || school === 'hanbali') {
          r.notes.push('Make up each fast and repent. In your school, Kaffarah is only for breaking a fast through intercourse.');
        } else {
          r.kaffarahDays = days;
          r.kaffarah = round2(days * KAFFARAH_MEALS * rate);
          r.notes.push(
            (school === 'unsure' ? 'Hanafi and Maliki scholars require Kaffarah here; Shafi’i and Hanbali do not. Shown as the cautious option. ' : '') +
              'Kaffarah is fasting 60 days in a row. Feeding 60 people is only for someone who can’t fast them.'
          );
        }
        break;
      case 'intercourse':
        r.makeUp = days;
        r.kaffarahDays = days;
        r.kaffarah = round2(days * KAFFARAH_MEALS * rate);
        r.notes.push('Make up the fast and do Kaffarah: fast 60 days in a row, or feed 60 people only if you can’t fast.');
        break;
      default:
        break;
    }
    return r;
  }

  // Several broken fasts: Hanafi scholars hold that one Kaffarah covers them all (if in the same Ramadan and no
  // Kaffarah was done in between). Maliki, Shafi'i and Hanbali scholars count one Kaffarah for each day.
  // Refs: SeekersGuidance, "How Many Expiations Are Required For Multiple Broken Fasts?";
  // Darul Iftaa Birmingham via IslamQA.org, "How many kaffarahs one needs to do for breaking the fasts multiple times".
  const KAFFARAH_ONE_COVERS_ALL = 'In the Hanafi school, one Kaffarah covers all the fasts broken in the same Ramadan, as long as you didn’t complete a Kaffarah in between.';
  const KAFFARAH_PER_DAY = 'The Maliki, Shafi’i and Hanbali schools count one Kaffarah for each day broken. Hanafi scholars say one covers them all in the same Ramadan. Shown here as the cautious option. Ask a scholar you trust.';

  function calculateFasts(groups, school, fidyaPerDay) {
    const results = (groups || []).map((g) => assessFast(g, school, fidyaPerDay));
    const kTotal = results.reduce((s, r) => s + r.kaffarahDays, 0);
    if (kTotal > 1) {
      if (school === 'hanafi') {
        let first = true;
        results.forEach((r) => {
          if (!r.kaffarahDays) return;
          if (first) { r.kaffarahDays = 1; r.kaffarah = round2(KAFFARAH_MEALS * num(fidyaPerDay)); first = false; }
          else { r.kaffarahDays = 0; r.kaffarah = 0; }
          r.notes.push(KAFFARAH_ONE_COVERS_ALL);
        });
      } else {
        results.forEach((r) => { if (r.kaffarahDays) r.notes.push(KAFFARAH_PER_DAY); });
      }
    }
    return {
      results,
      makeUp: results.reduce((s, r) => s + r.makeUp, 0),
      fidya: round2(results.reduce((s, r) => s + r.fidya, 0)),
      kaffarah: round2(results.reduce((s, r) => s + r.kaffarah, 0)),
      kaffarahDays: results.reduce((s, r) => s + r.kaffarahDays, 0),
    };
  }

  /** Quick 60-second estimate. */
  function quickEstimate({ savings, extras, people, prices, fitrPerPerson }) {
    const net = num(savings) + num(extras);
    const nisab = nisabValues(prices || {});
    const zakat = nisab.silver > 0 && net >= nisab.silver ? round2(net * ZAKAT_RATE) : 0;
    const fitr = calculateFitr(people, fitrPerPerson).due;
    return { zakat, fitr, total: round2(zakat + fitr), nisabSilver: nisab.silver };
  }

  /** Ledger: sum payments by type and compare with what is owed. */
  function ledgerSummary(owed, payments) {
    const types = ['zakat', 'fitr', 'fidya', 'kaffarah'];
    const paid = { zakat: 0, fitr: 0, fidya: 0, kaffarah: 0, sadaqah: 0 };
    (payments || []).forEach((p) => {
      const t = paid.hasOwnProperty(p.type) ? p.type : 'sadaqah';
      paid[t] += num(p.amount);
    });
    const rows = types.map((t) => {
      const o = round2(num(owed[t]));
      const pd = round2(paid[t]);
      return { type: t, owed: o, paid: pd, remaining: round2(Math.max(0, o - pd)), extra: round2(Math.max(0, pd - o)) };
    });
    const totalOwed = round2(rows.reduce((s, r) => s + r.owed, 0));
    const totalRemaining = round2(rows.reduce((s, r) => s + r.remaining, 0));
    return { rows, sadaqah: round2(paid.sadaqah), totalOwed, totalRemaining, settled: totalOwed > 0 && totalRemaining === 0 };
  }

  function fmt(n, currency) {
    const c = currency || 'USD';
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: c, maximumFractionDigits: 2 }).format(n || 0);
    } catch (e) {
      return '$' + (Math.round((n || 0) * 100) / 100).toFixed(2);
    }
  }

  return {
    ZAKAT_RATE,
    NISAB_GOLD_GRAMS,
    NISAB_SILVER_GRAMS,
    KAFFARAH_MEALS,
    SCHOOLS,
    FAST_REASONS,
    nisabValues,
    goldItemValue,
    jewelleryIncluded,
    retirementZakatable,
    sharesZakatable,
    calculateZakat,
    calculateFitr,
    assessFast,
    calculateFasts,
    quickEstimate,
    ledgerSummary,
    fmt,
  };
});
