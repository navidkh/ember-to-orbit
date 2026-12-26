// Serves the game and keeps the saves. No dependencies.
import http from 'node:http'; import fs from 'node:fs'; import fsp from 'node:fs/promises'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(process.env.WEB_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist')), DATA = path.resolve(process.env.DATA_DIR || './data'), PORT = +(process.env.PORT || 8080), PASS = process.env.PASSWORD || '';
fs.mkdirSync(DATA, { recursive: true });
const VERSION = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../package.json'), 'utf8')).version, IMAGE = 'navidkh/ember-to-orbit', REG = process.env.REGISTRY || 'https://ghcr.io';
// Which version numbers can be installed? Asked at most every six hours; no answer simply means no notice.
const num = (v) => v.split('.').reduce((a, x) => a * 10000 + +x, 0); let latest = null, asked = 0;
async function newest() {
  if (Date.now() - asked < 6 * 3600e3) return latest; asked = Date.now();
  try { const get = async (u, h) => { const r = await fetch(REG + u, { headers: h, signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error(r.status); return r.json(); }; const { token } = await get(`/token?service=ghcr.io&scope=repository:${IMAGE}:pull`); const { tags } = await get(`/v2/${IMAGE}/tags/list?n=1000`, { authorization: `Bearer ${token}` }); latest = tags.filter((t) => /^\d+\.\d+\.\d+$/.test(t)).sort((a, b) => num(b) - num(a))[0] || null; } catch { asked = Date.now() - 5.5 * 3600e3; }
  return latest;
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon' };
const cache = new Map(), MAX = 4e6, file = (s) => path.join(DATA, `slot${s}.json`);
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const same = (a, b) => { const h = (x) => crypto.createHash('sha256').update(x).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
const authed = (req) => { if (!PASS) return true; const m = /^Basic (.+)$/.exec(req.headers.authorization || ''); return !!m && same(Buffer.from(m[1], 'base64').toString().split(':').slice(1).join(':'), PASS); };
async function read(s) { for (const f of [file(s), file(s) + '.bak']) try { return JSON.parse(await fsp.readFile(f, 'utf8')); } catch { /* missing or damaged: try the backup */ } return null; }
let chain = Promise.resolve(); const locked = (f) => (chain = chain.then(f, f));
const body = (req) => new Promise((ok, no) => { let n = 0; const a = []; req.on('data', (c) => { n += c.length; if (n > MAX) { no(new Error('large')); req.destroy(); } else a.push(c); }); req.on('end', () => ok(Buffer.concat(a).toString())); req.on('error', no); });
async function api(req, res, p) {
  if (p === '/api/version') { const l = await newest(); return json(res, 200, { version: VERSION, latest: l, update: !!l && num(l) > num(VERSION) }); }
  if (p === '/api/saves' && req.method === 'GET') { const saves = []; for (const s of [0, 1, 2]) { const r = await read(s); if (r) saves.push({ slot: s, at: r.at, dev: r.dev, meta: r.meta }); } return json(res, 200, { saves }); }
  const m = /^\/api\/saves\/([0-2])$/.exec(p); if (!m) return json(res, 404, { error: 'not found' }); const s = m[1];
  if (req.method === 'GET') { const r = await read(s); return r ? json(res, 200, r) : json(res, 404, { error: 'empty' }); }
  if (req.headers['sec-fetch-site'] === 'cross-site') return json(res, 403, { error: 'cross-site' });
  if (req.method === 'PUT') { let r; try { r = JSON.parse(await body(req)); if (!Number.isFinite(r.at) || typeof r.data !== 'string') throw 0; JSON.parse(r.data); } catch { return json(res, 400, { error: 'bad save' }); } return locked(async () => { const f = file(s), t = f + '.tmp'; await fsp.mkdir(DATA, { recursive: true }); await fsp.writeFile(t, JSON.stringify({ at: r.at, dev: String(r.dev || ''), meta: r.meta || {}, data: r.data })); try { await fsp.copyFile(f, f + '.bak'); } catch { /* first save */ } await fsp.rename(t, f); json(res, 200, { ok: true }); }); }
  if (req.method === 'DELETE') return locked(async () => { for (const f of [file(s), file(s) + '.bak']) await fsp.rm(f, { force: true }); json(res, 200, { ok: true }); });
  json(res, 405, { error: 'method' });
}
async function asset(req, res, p) {
  if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(ROOT, p)); if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  let e = cache.get(f); if (!e) { try { const raw = await fsp.readFile(f), t = TYPES[path.extname(f)] || 'application/octet-stream'; e = { raw, t, tag: `"${crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16)}"`, gz: /text|json|svg/.test(t) ? zlib.gzipSync(raw, { level: 9 }) : null }; cache.set(f, e); } catch { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); } }
  const h = { 'content-type': e.t, etag: e.tag, 'x-content-type-options': 'nosniff', vary: 'accept-encoding', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }; if (req.headers['if-none-match'] === e.tag) { res.writeHead(304, h); return res.end(); }
  let b = e.raw; if (e.gz && /gzip/.test(req.headers['accept-encoding'] || '')) { h['content-encoding'] = 'gzip'; b = e.gz; } h['content-length'] = b.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : b);
}
const srv = http.createServer(async (req, res) => { try { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/health') return json(res, 200, { ok: true }); if (!authed(req)) { res.writeHead(401, { 'www-authenticate': 'Basic realm="Ember to Orbit"' }); return res.end('Password needed'); } if (p.startsWith('/api/')) return await api(req, res, p); if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); } await asset(req, res, p); } catch (e) { if (!res.headersSent) json(res, 400, { error: 'bad request' }); else res.end(); void e; } });
srv.listen(PORT, () => console.log(`Ember to Orbit ${VERSION} is running on port ${PORT}, saves in ${DATA}${PASS ? ', password on' : ''}`)); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { srv.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
