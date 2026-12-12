/*
 * Ada listener: turns what a donor says ("2 lakh in the bank, 3 tolas of 22 karat gold, we're 6")
 * into plain facts for the calculator. It never calculates anything: the rules engine does that.
 * The same facts shape comes back from the AI reader on the server, when one is set up.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AdaListen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MONEY_FIELDS = ['cash', 'owedToYou', 'crypto', 'businessStock', 'shares', 'retirement', 'debtsDueNow'];
  const REASONS = ['temporary', 'permanent', 'pregnancy', 'delayed', 'ateDeliberately', 'intercourse'];
  const UNIT_GRAMS = { gram: 1, tola: 11.664, ounce: 31.1035 };

  const SMALL = { zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const MULT = { hundred: 100, thousand: 1e3, k: 1e3, grand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, million: 1e6, mil: 1e6, m: 1e6, crore: 1e7, crores: 1e7 };

  // "two and a half lakh" -> "250000"; "twenty five" -> "25"; "1.5 million" -> "1500000"; "50,000" -> "50000".
  function wordsToNumbers(text) {
    let t = ' ' + String(text || '').toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
      .replace(/\b401\s*\(?k\)?/g, 'pension')
      // "22k gold" is a karat, not 22,000
      .replace(/\b(10|14|18|21|22|24)\s*(?:k|kt|ct|carat)\b(?=[^.,;]{0,30}\b(?:gold|sona)\b)/g, '$1 karat')
      .replace(/\b(gold|sona)\b([^.,;]{0,30}?)\b(10|14|18|21|22|24)\s*(?:k|kt|ct|carat)\b/g, '$1$2$3 karat')
      .replace(/(\d)\s*(k|m)\b/g, '$1 $2')
      .replace(/[£$€]/g, (c) => ` ${c} `) + ' ';
    t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s-]+(one|two|three|four|five|six|seven|eight|nine)\b/g,
      (m, a, b) => String(TENS[a] + SMALL[b]));
    t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/g, (m) => String(TENS[m]));
    t = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b/g, (m) => String(SMALL[m]));
    t = t.replace(/\b(a|an)\s+(hundred|thousand|lakh|lac|million|crore)\b/g, '1 $2');
    t = t.replace(/\b(\d+(?:\.\d+)?)\s+and\s+a\s+half\s+(hundred|thousand|lakhs?|lacs?|million|crores?)\b/g, (m, n, u) => String((Number(n) + 0.5) * MULT[u]));
    t = t.replace(/\bhalf\s+(?:a\s+)?(lakh|lac|million|crore)\b/g, (m, u) => String(0.5 * MULT[u]));
    // "2 hundred thousand", "5 lakh", "1.2 million"
    for (let i = 0; i < 2; i++) {
      t = t.replace(/\b(\d+(?:\.\d+)?)\s*(hundred|thousand|k|grand|lakhs?|lacs?|million|mil|m|crores?)\b(?!\s*(?:grams?|g)\b)/g,
        (m, n, u) => String(Math.round(Number(n) * MULT[u] * 100) / 100));
    }
    return t.replace(/\s+/g, ' ');
  }

  function guessCurrency(t) {
    if (/\b(rupees?|rs|pkr|lakhs?|lacs?|crores?)\b|₨/.test(t)) return 'PKR';
    if (/£|\b(pounds?|quid|gbp|sterling)\b/.test(t)) return 'GBP';
    if (/€|\b(euros?|eur)\b/.test(t)) return 'EUR';
    if (/\$|\b(dollars?|usd|bucks)\b/.test(t)) return 'USD';
    return null;
  }

  const firstNum = (s) => { const m = /(\d+(?:\.\d+)?)/.exec(s); return m ? Number(m[1]) : null; };

  // Money in a clause: the biggest number that isn't a karat, a weight or a count of fasts/people.
  function moneyIn(s) {
    const clean = s.replace(/\b\d+(?:\.\d+)?\s*(?:k\b|karat|carat|ct\b|kt\b)/g, ' ')
      .replace(/\b\d+(?:\.\d+)?\s*(?:grams?|g\b|tolas?|tolay|ounces?|oz\b)/g, ' ')
      .replace(/\b\d+\s*(?:fasts?|days?|roz[ae]s?|people|persons?|kids|children|members)\b/g, ' ');
    const nums = (clean.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    return nums.length ? Math.max(...nums) : null;
  }

  const FIELD_WORDS = [
    ['debtsDueNow', /\b(i owe|i have to pay|debts?|credit cards?|bills? due|loan i|my loan|pay back|owe the|rent due)\b/],
    ['owedToYou', /\b(owes? me|owed to me|lent|loaned|people owe|money owed)\b/],
    ['crypto', /\b(crypto|bitcoin|btc|ethereum|eth|coins?)\b/],
    ['retirement', /\b(pension|401 ?k|retirement|provident|super(annuation)?|ira)\b/],
    ['businessStock', /\b(business|inventory|stock in trade|shop|goods for sale)\b/],
    ['shares', /\b(shares?|stocks?|investments?|invested|funds?|etfs?|portfolio|mutual)\b/],
    ['cash', /\b(bank|savings?|saved|cash|account|in hand|current account|wallet|have about|have around|i have)\b/],
  ];

  function parse(text) {
    const facts = { currency: null, people: null, gold: [], silver: null, fasts: [], cannotFast60: null, school: null,
      causes: [], countries: [], mode: null, notes: [] };
    MONEY_FIELDS.forEach((k) => { facts[k] = null; });
    const raw = String(text || '').slice(0, 2000);
    if (!raw.trim()) return facts;
    const t = wordsToNumbers(raw);
    facts.currency = guessCurrency(' ' + raw.toLowerCase() + ' ') || guessCurrency(t);

    // People for Zakat al-Fitr
    let m = /\b(?:we are|we're|we re|family of|household of|there are|total of)\s*(\d+)\b/.exec(t) ||
      /\b(\d+)\s*(?:people|persons?|of us|family members|members|in (?:my|the|our) (?:family|house|household))\b/.exec(t);
    if (m) facts.people = Math.min(40, Number(m[1]));
    else if (/\b(just me|only me|i live alone|by myself)\b/.test(t)) facts.people = 1;
    else {
      // "me, my wife and 3 kids"
      const kids = /\b(\d+)\s*(?:kids|children|sons|daughters)\b/.exec(t);
      const spouse = /\b(my )?(wife|husband|spouse)\b/.test(t);
      if (kids || spouse) facts.people = 1 + (spouse ? 1 : 0) + (kids ? Number(kids[1]) : 0) + (/\b(my )?(mother|mum|mom|ammi)\b/.test(t) ? 1 : 0) + (/\b(my )?(father|dad|abbu)\b/.test(t) ? 1 : 0);
    }

    const school = /\b(hanafi|shafi'?i?|maliki|hanbali)\b/.exec(t);
    if (school) facts.school = school[1].startsWith('shafi') ? 'shafii' : school[1];

    if (/\b(odd nights?)\b/.test(t)) facts.mode = 'odd';
    else if (/\b(every night|each night|all (?:the )?(?:last )?(?:10|ten) nights)\b/.test(t)) facts.mode = 'every';
    else if (/\b(all at once|in one go|at once|right now|one payment)\b/.test(t)) facts.mode = 'now';

    // Clauses
    const items = [];
    t.split(/[.;!?]/).forEach((sentence) => sentence.split(/,|\band\b|\balso\b|\bplus\b|\bbut\b/).map((x) => x.trim()).filter(Boolean)
      .forEach((c) => items.push([c, sentence])));
    items.forEach(([c, sentence]) => {
      // Gold and silver
      if (/\b(gold|sona)\b/.test(c)) {
        const qty = /(\d+(?:\.\d+)?)\s*(grams?|g\b|tolas?|tolay|ounces?|oz\b)/.exec(c);
        const kar = /(\d{1,2})\s*(?:k\b|karat|carat|ct\b|kt\b)/.exec(c);
        if (qty) {
          const unit = /^tol/.test(qty[2]) ? 'tola' : /^(oz|ounce)/.test(qty[2]) ? 'ounce' : 'gram';
          facts.gold.push({ qty: Number(qty[1]), unit, karat: kar ? Number(kar[1]) : null, worn: /\b(wears?|wearing|worn|jewel|jewellery|jewelry|bangles?|rings?|necklace|earrings?)\b/.test(c) ? true : null });
        } else facts.notes.push('Gold: I couldn’t catch how much. Add it on the next screen.');
        return;
      }
      if (/\b(silver|chandi)\b/.test(c)) {
        const qty = /(\d+(?:\.\d+)?)\s*(grams?|g\b|tolas?|tolay|ounces?|oz\b)/.exec(c);
        if (qty) facts.silver = { qty: Number(qty[1]), unit: /^tol/.test(qty[2]) ? 'tola' : /^(oz|ounce)/.test(qty[2]) ? 'ounce' : 'gram' };
        return;
      }
      // Missed fasts
      const fm = /\b(?:missed|miss|didn'?t fast|could ?n'?t fast|broke|owe)\s*(?:about |around )?(\d+)\s*(?:fasts?|days?|roz[ae]s?)\b/.exec(c) || /\b(\d+)\s*(?:fasts?|roz[ae]s?)\b/.exec(c);
      if (fm) {
        let reason = 'temporary';
        const w = sentence;
        if (/\b(pregnan|breast ?feed|nursing)/.test(w)) reason = 'pregnancy';
        else if (/\b(old age|is old|elderly|chronic|long[- ]term|permanent|can'?t ever|diabet|(?:can'?t|cannot|can not) fast)/.test(w)) reason = 'permanent';
        else if (/\b(last year|last ramadan|previous year|didn'?t make (?:them )?up)/.test(w)) reason = 'delayed';
        else if (/\b(intercourse|relations)\b/.test(w)) reason = 'intercourse';
        else if (/\b(on purpose|deliberately|ate|drank)\b/.test(w)) reason = 'ateDeliberately';
        facts.fasts.push({ days: Number(fm[1]), reason });
        return;
      }
      if (/\b(can'?t|cannot|unable to) fast (?:for )?60\b/.test(c)) { facts.cannotFast60 = true; return; }
      // Money
      for (const [field, re] of FIELD_WORDS) {
        if (re.test(c)) {
          const v = moneyIn(c);
          if (v !== null && v > 0) facts[field] = (facts[field] || 0) + v;
          return;
        }
      }
    });
    if (facts.people === null) {
      const p = /\b(\d+)\s*(?:people|persons)\b/.exec(t); if (p) facts.people = Number(p[1]);
    }
    return facts;
  }

  /** Check and tidy facts from either reader, so the app only ever sees safe, known values. */
  function clean(f) {
    const out = { currency: null, people: null, gold: [], silver: null, fasts: [], cannotFast60: null, school: null, causes: [], countries: [], mode: null, notes: [] };
    if (!f || typeof f !== 'object') return out;
    const n = (v, max) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? Math.min(x, max) : null; };
    out.currency = ['USD', 'GBP', 'EUR', 'PKR'].includes(f.currency) ? f.currency : null;
    out.people = n(f.people, 40) !== null ? Math.round(n(f.people, 40)) || null : null;
    MONEY_FIELDS.forEach((k) => { out[k] = n(f[k], 1e12); if (out[k] === 0) out[k] = null; });
    out.gold = (Array.isArray(f.gold) ? f.gold : []).slice(0, 10).map((g) => ({
      qty: n(g && g.qty, 1e6), unit: UNIT_GRAMS[g && g.unit] ? g.unit : 'gram',
      karat: [24, 22, 21, 18, 14, 10].includes(Number(g && g.karat)) ? Number(g.karat) : null, worn: g && typeof g.worn === 'boolean' ? g.worn : null,
    })).filter((g) => g.qty);
    if (f.silver && n(f.silver.qty, 1e6)) out.silver = { qty: n(f.silver.qty, 1e6), unit: UNIT_GRAMS[f.silver.unit] ? f.silver.unit : 'gram' };
    out.fasts = (Array.isArray(f.fasts) ? f.fasts : []).slice(0, 10).map((x) => ({ days: Math.round(n(x && x.days, 400) || 0), reason: REASONS.includes(x && x.reason) ? x.reason : 'temporary' })).filter((x) => x.days > 0);
    out.cannotFast60 = typeof f.cannotFast60 === 'boolean' ? f.cannotFast60 : null;
    out.school = ['hanafi', 'shafii', 'maliki', 'hanbali'].includes(f.school) ? f.school : null;
    out.causes = (Array.isArray(f.causes) ? f.causes : []).filter((c) => typeof c === 'string').slice(0, 8);
    out.countries = (Array.isArray(f.countries) ? f.countries : []).filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 8);
    out.mode = ['every', 'odd', 'now'].includes(f.mode) ? f.mode : null;
    out.notes = (Array.isArray(f.notes) ? f.notes : []).filter((x) => typeof x === 'string').map((x) => x.slice(0, 200)).slice(0, 5);
    return out;
  }

  function isEmpty(f) {
    return !f.people && !f.gold.length && !f.silver && !f.fasts.length && MONEY_FIELDS.every((k) => !f[k]);
  }

  return { parse, clean, isEmpty, wordsToNumbers, MONEY_FIELDS, REASONS, UNIT_GRAMS };
});
