/*
 * LaunchGood API adapter (read-only).
 *
 * Docs: https://developers.launchgood.com  (base https://api2.launchgood.com)
 *
 * Set these as secrets on your host (Replit Secrets, Render/Vercel environment variables). Never in code
 * or in any web page:
 *   LG_CLIENT_ID      your developer app's client ID (starts with lgc_)
 *   LG_CLIENT_SECRET  your developer app's client secret (shown once when you create the app)
 *   LG_API_BASE       optional, default https://api2.launchgood.com
 *
 * How it works:
 *   1. Swaps the client ID + secret (HTTP Basic) for a 15-minute access token (POST /oauth/token),
 *      keeps it in memory and gets a new one shortly before it expires.
 *   2. Calls GET /campaigns with the right filters for each obligation.
 *   3. Keeps results for 10 minutes so the app stays well under the 1,000 requests/hour limit.
 *   4. If anything fails (no secrets, network, 401, 429 rate limit), it serves the labelled sample campaigns.
 *
 * The secret only ever lives on the server. The browser only calls /api/campaigns?type=...
 */
const SAMPLE = require('./public/sample-campaigns.json');

const DEFAULT_BASE = 'https://api2.launchgood.com';
const RESULT_TTL_MS = 10 * 60 * 1000;
const TOKEN_MARGIN_MS = 60 * 1000;
const SHOW = 6;

// Which campaigns each obligation goes to. Zakat and Zakat al-Fitr: Zakat-verified only.
// Fidya and Kaffarah: feeding campaigns (category food-water). Sadaqah: anything.
const MATCH = {
  zakat: { zakatVerified: true, categories: [], sort: 'almost_funded' },
  fitr: { zakatVerified: true, categories: [], sort: 'almost_funded' },
  fidya: { zakatVerified: false, categories: ['food-water'], sort: 'almost_funded' },
  kaffarah: { zakatVerified: false, categories: ['food-water'], sort: 'almost_funded' },
  sadaqah: { zakatVerified: false, categories: [], sort: 'almost_funded' },
};

// Trim stray spaces or line breaks that often sneak in when pasting secrets.
const env = (k) => (process.env[k] || '').trim();

function configured() {
  return Boolean(env('LG_CLIENT_ID') && env('LG_CLIENT_SECRET'));
}

// The last error, safe to show (never contains the secret or the token). Shown at /api/health.
let lastError = null;
function setError(msg) {
  lastError = { message: msg, at: new Date().toISOString() };
  console.error('[lg-adapter]', msg);
}
function status() {
  return { lastError, tokenCached: Boolean(token), base: apiBase() };
}

// Read a short, safe description from an error response: only the error code/message fields.
async function errorDetail(res) {
  try {
    const j = await res.json();
    const parts = [j.error, j.error_description, j.message, j.code, j.title, j.detail]
      .filter((x) => typeof x === 'string')
      .map((x) => x.slice(0, 200));
    return parts.length ? parts.join(' | ') : '';
  } catch (e) {
    return '';
  }
}

function apiBase() {
  return (env('LG_API_BASE') || DEFAULT_BASE).replace(/\/$/, '');
}

// ---------- access token ----------
let token = null; // { value, expiresAt }

// Matches the docs' example: client ID and secret as HTTP Basic auth, body holds only grant_type.
// No scope is sent: the token gets the app's own scopes (read campaigns + organisations).
async function requestToken() {
  const basic = Buffer.from(`${env('LG_CLIENT_ID')}:${env('LG_CLIENT_SECRET')}`).toString('base64');
  return fetch(`${apiBase()}/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(8000),
  });
}

async function getToken(now = Date.now()) {
  if (token && now < token.expiresAt - TOKEN_MARGIN_MS) return token.value;
  const res = await requestToken();
  // Never log the success body: it holds the token. Error bodies only carry an error code.
  if (!res.ok) {
    const d = await errorDetail(res);
    throw new Error(`token request failed (${res.status}${d ? ': ' + d : ''})`);
  }
  const json = await res.json();
  if (!json.access_token) throw new Error('token response had no access_token');
  const life = Number(json.expires_in) > 0 ? Number(json.expires_in) * 1000 : 15 * 60 * 1000;
  token = { value: json.access_token, expiresAt: now + life };
  return token.value;
}

// ---------- query ----------
const CATEGORY_ENUM = ['food-water', 'mosque-community', 'education', 'women', 'orphans', 'refugee', 'emergency-relief', 'health', 'creative', 'qurbani', 'other'];

// opts: { sort: 'almost_funded' | null (relevance), categories: [...], countries: [...] }
function buildQuery(type, q, opts) {
  const m = MATCH[type] || MATCH.sadaqah;
  const o = opts || {};
  const params = new URLSearchParams();
  if (m.zakatVerified) params.set('zakatVerified', 'true'); // only "true" is accepted by the API
  // Fidya/Kaffarah (and Fitr) keep their own fixed category; the user's causes only narrow Zakat/Sadaqah.
  const cats = m.categories.length ? m.categories : (o.categories || []).filter((c) => CATEGORY_ENUM.includes(c)).slice(0, 5);
  if (cats.length) params.set('categories', cats.join(','));
  const countries = (o.countries || []).filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 5);
  if (countries.length) params.set('countries', countries.join(','));
  if (q) params.set('q', String(q).slice(0, 120));
  const sort = 'sort' in o ? o.sort : m.sort;
  if (sort) params.set('sort', sort);
  params.set('limit', '25'); // fetch a few more than we show, so ended campaigns can be dropped
  params.set('offset', '0');
  return params.toString();
}

// ---------- mapping ----------
// Money comes as { amountMinor, currency }: amountMinor is in cents (or the currency's smallest unit).
function money(m) {
  if (!m || typeof m !== 'object') return { amount: 0, currency: '' };
  const currency = /^[A-Z]{3}$/.test(m.currency || '') ? m.currency : 'USD';
  let digits = 2;
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  } catch (e) { /* keep 2 */ }
  const minor = Number(m.amountMinor);
  return { amount: Number.isFinite(minor) ? minor / 10 ** digits : 0, currency };
}

// Only link to LaunchGood itself, never to an arbitrary URL from the data.
function safeUrl(url, slug) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && (u.hostname === 'launchgood.com' || u.hostname.endsWith('.launchgood.com'))) return u.href;
  } catch (e) { /* fall through */ }
  return slug ? `https://www.launchgood.com/campaign/${encodeURIComponent(slug)}` : 'https://www.launchgood.com';
}

function normalize(raw) {
  const goal = money(raw.goal);
  const raised = money(raw.raised);
  const org = (raw.organization && raw.organization.name) || raw.creatorName || '';
  return {
    id: String(raw.id),
    title: raw.name || 'Untitled campaign',
    org,
    url: safeUrl(raw.url, raw.slug),
    image: typeof raw.imageUrl === 'string' && raw.imageUrl.startsWith('https://') ? raw.imageUrl : '',
    raised: raised.amount,
    goal: goal.amount,
    currency: goal.currency || raised.currency || 'USD',
    fundedPercentage: Number(raw.fundedPercentage) || 0,
    zakatVerified: raw.zakatVerified === true,
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    country: raw.country || '',
    endDate: raw.endDate || null,
    daysLeft: typeof raw.daysLeft === 'number' ? raw.daysLeft : null,
    status: raw.status || '',
    sample: false,
  };
}

// Drop campaigns that have ended. Status values aren't fully documented, so this is cautious:
// it drops ones with 0 days left or a past end date, and keeps anything it can't tell.
function stillOpen(c, now = Date.now()) {
  if (c.daysLeft !== null && c.daysLeft <= 0) return false;
  if (c.endDate) {
    const t = Date.parse(c.endDate);
    if (Number.isFinite(t) && t < now) return false;
  }
  return true;
}

function sampleFor(type) {
  const m = MATCH[type] || MATCH.sadaqah;
  return SAMPLE.filter((c) => c.types.includes(type) && (!m.zakatVerified || c.zakatVerified));
}

// ---------- search ----------
const cache = new Map(); // query -> { at, list }
let pausedUntil = 0; // set when the API says "too many requests"

// One API call (cached 10 minutes). Returns the open, rule-checked campaigns, or throws.
async function fetchList(type, query) {
  const hit = cache.get(query);
  if (hit && Date.now() - hit.at < RESULT_TTL_MS) return hit.list;
  if (Date.now() < pausedUntil) {
    if (hit) return hit.list;
    throw new Error('rate limited, waiting');
  }
  try {
    let res = await callCampaigns(query);
    if (res.status === 401) {
      token = null; // token expired or was revoked: get a new one and try once more
      res = await callCampaigns(query);
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after')) || 60;
      pausedUntil = Date.now() + wait * 1000;
      throw new Error(`rate limited, retry after ${wait}s`);
    }
    if (!res.ok) {
      const d = await errorDetail(res);
      throw new Error(`campaigns request failed (${res.status}${d ? ': ' + d : ''})`);
    }
    const body = await res.json();
    const raw = Array.isArray(body && body.data) ? body.data : [];
    let list = raw.map(normalize).filter((c) => stillOpen(c));
    // Belt and braces: never show a non-verified campaign for Zakat or Zakat al-Fitr.
    if (MATCH[type].zakatVerified) list = list.filter((c) => c.zakatVerified);
    list.hasMore = Boolean(body && body.meta && body.meta.hasMore);
    cache.set(query, { at: Date.now(), list });
    lastError = null;
    return list;
  } catch (err) {
    // Network problems show up as e.g. "fetch failed" with a cause like ENOTFOUND or a timeout.
    const cause = err.cause && (err.cause.code || err.cause.message);
    setError(`${err.message}${cause ? ' (' + cause + ')' : ''}`);
    if (hit) return hit.list; // an older live result beats sample data
    throw err;
  }
}

/** The "Pay the rest" cards: up to 6 campaigns for one obligation. */
async function searchCampaigns(type, q) {
  if (!MATCH[type]) type = 'sadaqah';
  if (!configured()) return { source: 'sample', campaigns: sampleFor(type) };
  try {
    const list = await fetchList(type, buildQuery(type, q));
    return { source: 'launchgood', campaigns: list.slice(0, SHOW) };
  } catch (e) {
    return { source: 'sample', error: 'Could not reach LaunchGood right now', campaigns: sampleFor(type) };
  }
}

/**
 * The Giving Plan's choice of campaigns: a wider pool (up to ~100) mixing "almost funded", "most relevant",
 * and campaigns matching the person's causes and places. At most 4 API calls, each cached 10 minutes.
 */
async function searchPool(type, prefs) {
  if (!MATCH[type]) type = 'sadaqah';
  if (!configured()) return { source: 'sample', campaigns: sampleFor(type) };
  const p = prefs || {};
  const queries = [buildQuery(type, '', {}), buildQuery(type, '', { sort: null })];
  if ((p.categories || []).length && !MATCH[type].categories.length) queries.push(buildQuery(type, '', { sort: null, categories: p.categories }));
  if ((p.countries || []).length) queries.push(buildQuery(type, '', { sort: null, countries: p.countries }));
  const results = await Promise.allSettled([...new Set(queries)].map((q) => fetchList(type, q)));
  const seen = new Set();
  const campaigns = [];
  results.forEach((r) => {
    if (r.status !== 'fulfilled') return;
    r.value.forEach((c) => { if (!seen.has(c.id)) { seen.add(c.id); campaigns.push(c); } });
  });
  if (!campaigns.length) return { source: 'sample', error: 'Could not reach LaunchGood right now', campaigns: sampleFor(type) };
  return { source: 'launchgood', campaigns };
}

/**
 * Browse: one page of live campaigns for the cart's search.
 * opts: { q, categories: [...], countries: [...], zakatOnly, offset }
 */
async function browseCampaigns(opts) {
  const o = opts || {};
  if (!configured()) return { source: 'unavailable', campaigns: [], hasMore: false };
  const params = new URLSearchParams();
  if (o.zakatOnly) params.set('zakatVerified', 'true');
  const cats = (o.categories || []).filter((c) => CATEGORY_ENUM.includes(c)).slice(0, 5);
  if (cats.length) params.set('categories', cats.join(','));
  const countries = (o.countries || []).filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 5);
  if (countries.length) params.set('countries', countries.join(','));
  if (o.q) params.set('q', String(o.q).slice(0, 120));
  if (!o.q) params.set('sort', 'almost_funded');
  params.set('limit', '24');
  params.set('offset', String(Math.max(0, Math.min(9000, Math.floor(Number(o.offset) || 0)))));
  try {
    const list = await fetchList(o.zakatOnly ? 'zakat' : 'sadaqah', params.toString());
    return { source: 'launchgood', campaigns: list.slice(), hasMore: Boolean(list.hasMore) };
  } catch (e) {
    return { source: 'unavailable', campaigns: [], hasMore: false };
  }
}

/**
 * Is each campaign in a plan still taking gifts? items: [{ id, title }] (at most 12).
 * Looks each one up by name and matches on id. Returns { id: 'open' | 'ended' | 'funded' | 'unknown' }.
 * 'unknown' (not found, or the API is down) never triggers a swap.
 */
const checkCache = new Map(); // id -> { at, state }
async function checkCampaigns(items) {
  const out = {};
  const list = (items || []).filter((i) => i && i.id && i.title).slice(0, 12);
  if (!configured()) { list.forEach((i) => { out[String(i.id)] = 'unknown'; }); return out; }
  await Promise.all(list.map(async (i) => {
    const id = String(i.id);
    const hit = checkCache.get(id);
    if (hit && Date.now() - hit.at < RESULT_TTL_MS) { out[id] = hit.state; return; }
    let state = 'unknown';
    try {
      const params = new URLSearchParams({ q: String(i.title).slice(0, 80), limit: '20' });
      let res = await callCampaigns(params.toString());
      if (res.status === 401) { token = null; res = await callCampaigns(params.toString()); }
      if (res.ok) {
        const body = await res.json();
        const raw = (Array.isArray(body && body.data) ? body.data : []).find((r) => String(r.id) === id);
        if (raw) {
          const c = normalize(raw);
          if (!stillOpen(c) || /closed|ended|expired|inactive|cancel/i.test(c.status)) state = 'ended';
          else if (c.fundedPercentage >= 100) state = 'funded';
          else state = 'open';
        }
      }
    } catch (e) { /* stay unknown */ }
    checkCache.set(id, { at: Date.now(), state });
    out[id] = state;
  }));
  return out;
}

async function callCampaigns(query) {
  const access = await getToken();
  return fetch(`${apiBase()}/campaigns?${query}`, {
    headers: { Authorization: `Bearer ${access}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
}

// For tests only.
function _reset() {
  token = null;
  cache.clear();
  checkCache.clear();
  pausedUntil = 0;
  lastError = null;
}

module.exports = { checkCampaigns, searchCampaigns, searchPool, browseCampaigns, configured, status, normalize, buildQuery, money, safeUrl, stillOpen, _reset };
