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
  fitr: { zakatVerified: true, categories: ['food-water'], sort: 'almost_funded' },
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
function buildQuery(type, q) {
  const m = MATCH[type] || MATCH.sadaqah;
  const params = new URLSearchParams();
  if (m.zakatVerified) params.set('zakatVerified', 'true'); // only "true" is accepted by the API
  if (m.categories.length) params.set('categories', m.categories.join(','));
  if (q) params.set('q', String(q).slice(0, 120));
  if (m.sort) params.set('sort', m.sort);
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
const cache = new Map(); // key -> { at, value }
let pausedUntil = 0; // set when the API says "too many requests"

async function searchCampaigns(type, q) {
  if (!MATCH[type]) type = 'sadaqah';
  if (!configured()) return { source: 'sample', campaigns: sampleFor(type) };

  const key = `${type}|${q || ''}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < RESULT_TTL_MS) return hit.value;
  if (Date.now() < pausedUntil) {
    return hit ? hit.value : { source: 'sample', error: 'LaunchGood is busy, try again shortly', campaigns: sampleFor(type) };
  }

  try {
    let res = await callCampaigns(type, q);
    if (res.status === 401) {
      token = null; // token expired or was revoked: get a new one and try once more
      res = await callCampaigns(type, q);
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
    const list = Array.isArray(body && body.data) ? body.data : [];
    let campaigns = list.map(normalize).filter((c) => stillOpen(c));
    // Belt and braces: never show a non-verified campaign for Zakat or Zakat al-Fitr.
    if (MATCH[type].zakatVerified) campaigns = campaigns.filter((c) => c.zakatVerified);
    const value = { source: 'launchgood', campaigns: campaigns.slice(0, SHOW) };
    cache.set(key, { at: Date.now(), value });
    lastError = null;
    return value;
  } catch (err) {
    // Network problems show up as e.g. "fetch failed" with a cause like ENOTFOUND or a timeout.
    const cause = err.cause && (err.cause.code || err.cause.message);
    setError(`${err.message}${cause ? ' (' + cause + ')' : ''}`);
    if (hit) return hit.value; // an older live result beats sample data
    return { source: 'sample', error: 'Could not reach LaunchGood right now', campaigns: sampleFor(type) };
  }
}

async function callCampaigns(type, q) {
  const access = await getToken();
  return fetch(`${apiBase()}/campaigns?${buildQuery(type, q)}`, {
    headers: { Authorization: `Bearer ${access}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
}

// For tests only.
function _reset() {
  token = null;
  cache.clear();
  pausedUntil = 0;
  lastError = null;
}

module.exports = { searchCampaigns, configured, status, normalize, buildQuery, money, safeUrl, stillOpen, _reset };
