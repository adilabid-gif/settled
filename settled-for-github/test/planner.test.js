const assert = require('assert');
const P = require('../public/planner.js');
const sum = (a) => Math.round(a.reduce((s, x) => s + x, 0) * 100) / 100;

const C = (id, o) => Object.assign({ id: String(id), title: 'C' + id, zakatVerified: true, categories: ['health'], country: 'SY',
  goal: 10000, raised: 5000, fundedPercentage: 50, currency: 'USD', daysLeft: null }, o);

// intent parsing
let i = P.parseIntentKeywords('Orphans and food, mostly Sudan and Gaza');
assert.deepStrictEqual(i.causes, ['orphans', 'food-water']); assert.deepStrictEqual(i.countries.sort(), ['PS', 'SD']);
assert.deepStrictEqual(P.parseIntentKeywords('South Sudan wells').countries, ['SS']);
assert.deepStrictEqual(P.parseIntentKeywords('').causes, []);

// hard rules
const pool = [C(1), C(2, { zakatVerified: false, categories: ['food-water'] }), C(3, { categories: ['food-water'] })];
assert.deepStrictEqual(P.eligibleCampaigns('zakat', pool).map((c) => c.id), ['1', '3']);
assert.deepStrictEqual(P.eligibleCampaigns('fidya', pool).map((c) => c.id), ['2', '3']);

// pick counts
assert.strictEqual(P.pickCount(60), 1); assert.strictEqual(P.pickCount(435.5), 2); assert.strictEqual(P.pickCount(1500), 3);
assert.strictEqual(P.pickCount(3000), 4); assert.strictEqual(P.pickCount(9000), 5);

// a plan always adds up exactly, respects caps, and prefers matches
const big = [
  C(1, { categories: ['orphans'], country: 'SD' }), C(2, { categories: ['orphans'], country: 'PS' }),
  C(3, { categories: ['orphans'] }), C(4, { categories: ['food-water'], country: 'SD' }),
  C(5), C(6, { zakatVerified: false, categories: ['orphans'], country: 'SD' }),
];
const prefs = { causes: ['orphans', 'food-water'], countries: ['SD', 'PS'] };
let plan = P.buildPlan({ amount: 1500, type: 'zakat', prefs, campaigns: big });
assert.strictEqual(plan.picks.length, 3);
assert.strictEqual(sum(plan.picks.map((p) => p.amount)), 1500);
assert(plan.picks.every((p) => p.campaign.zakatVerified), 'zakat only to verified');
assert(plan.picks.every((p) => p.pct <= 40.5 && p.pct >= 9.5), 'caps');
assert(!plan.picks.some((p) => p.campaign.id === '5'), 'non-matching campaign not chosen over matches');
assert(plan.picks.filter((p) => p.campaign.categories[0] === 'orphans').length <= 2, 'max 2 per cause');
assert(plan.picks.every((p) => p.reasons.length));
assert(plan.picks.every((p) => p.amount % 5 === 0), 'rounded to $5');

// finish line: gets exactly the gap, rest goes elsewhere; total still exact (Aisha: $435.50)
const fin = [C(1, { goal: 10000, raised: 9830, fundedPercentage: 98 }), C(2, { goal: 50000, raised: 20000, fundedPercentage: 40 })];
plan = P.buildPlan({ amount: 435.5, type: 'zakat', prefs: {}, campaigns: fin });
const f = plan.picks.find((p) => p.campaign.id === '1');
assert.strictEqual(f.amount, 170); assert(f.finishes); assert(f.reasons[0].includes('finish'));
assert.strictEqual(sum(plan.picks.map((p) => p.amount)), 435.5);

// other currency: never counted as "finishes" (no exchange rate)
plan = P.buildPlan({ amount: 435.5, type: 'zakat', prefs: {}, campaigns: [C(1, { currency: 'GBP', goal: 10000, raised: 9830, fundedPercentage: 98 }), C(2)] });
assert(!plan.picks.some((p) => p.finishes));

// small amount: one campaign, whole amount
plan = P.buildPlan({ amount: 60, type: 'fitr', prefs: {}, campaigns: big });
assert.strictEqual(plan.picks.length, 1); assert.strictEqual(plan.picks[0].amount, 60);

// nothing eligible
plan = P.buildPlan({ amount: 90, type: 'fidya', prefs: {}, campaigns: [C(1)] });
assert.strictEqual(plan.picks.length, 0); assert(plan.note);

// rebalance keeps the total exact
plan = P.buildPlan({ amount: 1500, type: 'zakat', prefs, campaigns: big });
const rb = P.rebalance(plan, 0, 20);
assert.strictEqual(sum(rb.picks.map((p) => p.amount)), 1500);
assert.strictEqual(rb.picks[0].amount, 300);

// nights 21–29: odd ×2, exact total
const nights = P.nightSchedule(435.5);
assert.strictEqual(nights.length, 9); assert.strictEqual(sum(nights.map((n) => n.amount)), 435.5);
assert(nights.find((n) => n.night === 21).amount > nights.find((n) => n.night === 22).amount);
console.log('all planner tests passed');

// ---- assignNights: one or two gifts a night ----
{
  const items = [{ id: 'a', amount: 170 }, { id: 'b', amount: 232.58 }, { id: 'c', amount: 1200 }, { id: 'd', amount: 600 }, { id: 'e', amount: 300 }];
  const total = 2502.58;
  for (const mode of ['every', 'odd']) {
    for (const oddBoost of [true, false]) {
      const m = P.assignNights(items, { mode, oddBoost });
      const nights = Object.keys(m).map(Number);
      assert.deepStrictEqual(nights, mode === 'odd' ? [21, 23, 25, 27, 29] : [21, 22, 23, 24, 25, 26, 27, 28, 29]);
      const sum = Math.round(nights.reduce((s, n) => s + m[n].reduce((t, g) => t + g.amount, 0), 0) * 100) / 100;
      assert.strictEqual(sum, total, `${mode} ${oddBoost} adds up`);
      // each item fully placed
      for (const it of items) {
        const got = Math.round(nights.reduce((s, n) => s + m[n].filter((g) => g.id === it.id).reduce((t, g) => t + g.amount, 0), 0) * 100) / 100;
        assert.strictEqual(got, it.amount, `${it.id} placed`);
      }
      const maxPerNight = Math.max(...nights.map((n) => m[n].length));
      assert.ok(maxPerNight <= 3, `few gifts per night (${maxPerNight})`);
      nights.forEach((n) => m[n].forEach((g) => assert.ok(g.amount >= 5 || n === 29, `no tiny piece ${g.amount} on ${n}`)));
    }
  }
  const one = P.assignNights([{ id: 'x', amount: 10 }], { mode: 'every', oddBoost: true });
  assert.strictEqual(Object.values(one).flat().reduce((s, g) => s + g.amount, 0), 10);
  const pk = P.buildPlan({ amount: 100000, type: 'sadaqah', prefs: {}, campaigns: [], currency: 'PKR', rate: 279.225 });
  assert.strictEqual(pk.amount, 100000);
  // Slider levels: totals still add up, and level 3 puts the most on night 27.
  for (const mode of ['every', 'odd']) {
    for (const boost of [0, 1, 2, 3]) {
      const m = P.assignNights([{ id: 'z', amount: 90000 }], { mode, boost, minPiece: 1000 });
      const tot = (n) => m[n].reduce((t, g) => t + g.amount, 0);
      const ns = Object.keys(m).map(Number);
      assert.strictEqual(ns.reduce((s, n) => s + tot(n), 0), 90000, `${mode} boost ${boost} adds up`);
      if (boost === 3) assert.ok(ns.every((n) => n === 27 || tot(27) > tot(n)), `${mode}: 27th biggest`);
      if (boost === 0 && mode === 'every') assert.ok(Math.abs(tot(23) - tot(22)) <= 1, 'even split');
      if (boost === 2 && mode === 'every') assert.ok(Math.abs(tot(23) - 2 * tot(22)) <= 2, 'double on odd');
    }
  }
  console.log('assignNights tests passed');
}
