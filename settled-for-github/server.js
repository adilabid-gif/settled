// Adā — tiny server with no dependencies. Run: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { checkCampaigns, searchCampaigns, searchPool, browseCampaigns, configured, status } = require('./lg-adapter');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/health') {
    return send(res, 200, { ok: true, launchgoodApi: configured() ? 'configured' : 'sample data', ...status() });
  }

  // Which plan campaigns have ended or filled up? ?items=[{"id":"1","title":"..."}]
  if (url.pathname === '/api/check') {
    let items = [];
    try { items = JSON.parse(url.searchParams.get('items') || '[]'); } catch (e) { items = []; }
    if (!Array.isArray(items)) items = [];
    items = items.slice(0, 12).map((i) => ({ id: String((i && i.id) || '').slice(0, 20), title: String((i && i.title) || '').slice(0, 120) }));
    return send(res, 200, { states: await checkCampaigns(items) });
  }

  if (url.pathname === '/api/campaigns') {
    const type = (url.searchParams.get('type') || 'zakat').toLowerCase();
    const q = (url.searchParams.get('q') || '').slice(0, 80);
    const list = (name) => (url.searchParams.get(name) || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 5);
    if (url.searchParams.get('browse')) {
      return send(res, 200, await browseCampaigns({
        q, zakatOnly: url.searchParams.get('zakat') === '1', offset: url.searchParams.get('offset'),
        categories: list('causes'), countries: list('countries').map((c) => c.toUpperCase()),
      }));
    }
    const result = url.searchParams.get('pool')
      ? await searchPool(type, { categories: list('causes'), countries: list('countries').map((c) => c.toUpperCase()) })
      : await searchCampaigns(type, q);
    return send(res, 200, result);
  }

  // Static files
  let file = path.normalize(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) {
      // Single-page app: unknown paths fall back to index.html
      return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, html) =>
        e2 ? send(res, 404, { error: 'Not found' }) : send(res, 200, html, TYPES['.html'])
      );
    }
    send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Adā running on http://localhost:${PORT} — LaunchGood API: ${configured() ? 'configured' : 'using sample campaigns'}`);
});
