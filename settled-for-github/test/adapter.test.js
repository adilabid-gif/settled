// Adapter tests with a fake LaunchGood API (no network, no real keys).
const assert = require('assert');

process.env.LG_CLIENT_ID = 'lgc_test';
process.env.LG_CLIENT_SECRET = 'test-secret';
const A = require('../lg-adapter.js');

const camp = (over) => Object.assign({
  id: 1, slug: 'feed-gaza', url: 'https://www.launchgood.com/v4/campaign/feed-gaza', name: 'Feed families',
  status: 'active', categories: ['food-water'], goal: { amountMinor: 1000000, currency: 'USD' },
  raised: { amountMinor: 750050, currency: 'USD' }, fundedPercentage: 75, daysLeft: 12, zakatVerified: true,
  country: 'PS', imageUrl: 'https://img.launchgood.com/x.jpg', organization: { id: 9, name: 'Org' }, endDate: '2099-01-01',
}, over);

let calls = [];
function fakeFetch(routes) {
  global.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const r = routes(String(url), opts);
    return { ok: r.status < 400, status: r.status, headers: { get: (h) => (r.headers || {})[h.toLowerCase()] }, json: async () => r.body };
  };
}

(async () => {
  // money: cents -> dollars; zero-decimal currency stays whole
  assert.deepStrictEqual(A.money({ amountMinor: 750050, currency: 'USD' }), { amount: 7500.5, currency: 'USD' });
  assert.strictEqual(A.money({ amountMinor: 5000, currency: 'JPY' }).amount, 5000);

  // links only to LaunchGood
  assert.strictEqual(A.safeUrl('javascript:alert(1)', 'abc'), 'https://www.launchgood.com/campaign/abc');
  assert.strictEqual(A.safeUrl('https://evil.example/launchgood.com', ''), 'https://www.launchgood.com');

  // queries
  const zq = new URLSearchParams(A.buildQuery('zakat'));
  assert.strictEqual(zq.get('zakatVerified'), 'true'); assert.strictEqual(zq.get('categories'), null);
  const fq = new URLSearchParams(A.buildQuery('fidya'));
  assert.strictEqual(fq.get('zakatVerified'), null); assert.strictEqual(fq.get('categories'), 'food-water');
  assert.strictEqual(new URLSearchParams(A.buildQuery('kaffarah')).get('categories'), 'food-water');

  // normalize
  const n = A.normalize(camp());
  assert.strictEqual(n.title, 'Feed families'); assert.strictEqual(n.goal, 10000); assert.strictEqual(n.raised, 7500.5);
  assert.strictEqual(n.org, 'Org'); assert.strictEqual(n.zakatVerified, true);

  // full flow: token once, then cached results; ended and unverified campaigns dropped for Zakat
  A._reset(); calls = [];
  fakeFetch((url) => url.endsWith('/oauth/token')
    ? { status: 200, body: { access_token: 'tok', token_type: 'Bearer', expires_in: 900 } }
    : { status: 200, body: { data: [camp(), camp({ id: 2, zakatVerified: false }), camp({ id: 3, daysLeft: 0 })], meta: { hasMore: false } } });
  let r = await A.searchCampaigns('zakat');
  assert.strictEqual(r.source, 'launchgood'); assert.deepStrictEqual(r.campaigns.map((c) => c.id), ['1']);
  const api = calls.find((c) => c.url.includes('/campaigns?'));
  assert.strictEqual(api.opts.headers.Authorization, 'Bearer tok');
  assert(!api.url.includes('test-secret'), 'secret must never be in a URL');
  await A.searchCampaigns('zakat');
  assert.strictEqual(calls.length, 2, 'second call served from cache');
  await A.searchCampaigns('fidya');
  assert.strictEqual(calls.filter((c) => c.url.endsWith('/oauth/token')).length, 1, 'token reused');

  // 429 -> sample fallback, labelled
  A._reset(); calls = [];
  fakeFetch((url) => url.endsWith('/oauth/token')
    ? { status: 200, body: { access_token: 'tok', expires_in: 900 } }
    : { status: 429, headers: { 'retry-after': '30' }, body: {} });
  r = await A.searchCampaigns('fidya');
  assert.strictEqual(r.source, 'sample'); assert(r.campaigns.every((c) => c.sample));

  // bad keys -> sample fallback
  A._reset();
  fakeFetch(() => ({ status: 401, body: { error: 'invalid_client' } }));
  r = await A.searchCampaigns('zakat');
  assert.strictEqual(r.source, 'sample'); assert(r.campaigns.every((c) => c.zakatVerified));

  // no keys -> sample, no network
  delete process.env.LG_CLIENT_ID; A._reset(); calls = [];
  r = await A.searchCampaigns('zakat');
  assert.strictEqual(r.source, 'sample'); assert.strictEqual(calls.length, 0);

  console.log('all adapter tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
