'use strict';
/*
 * Poker Tracker backend — zero npm dependencies.
 * Node built-in http server + built-in node:sqlite (Node 22.5+).
 * Stores the app's data documents in data/poker.db and serves index.html.
 *
 *   npm start         → http://localhost:3000
 *
 * API:
 *   GET  /api/data            → { sessions, hands, leaks, bankroll, settings }
 *   GET  /api/data/:key       → one document (or null)
 *   PUT  /api/data/:key       → save one document (body = its JSON value)
 *   PUT  /api/data            → replace all (body = full object; used by Import)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DB_PATH = path.join(DATA_DIR, 'poker.db');
const KEYS = ['sessions', 'hands', 'leaks', 'bankroll', 'settings'];

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');          // durable + concurrent-friendly
db.exec(`CREATE TABLE IF NOT EXISTS store (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL
)`);

const stmtGet = db.prepare('SELECT value FROM store WHERE key = ?');
const stmtAll = db.prepare('SELECT key, value FROM store');
const stmtUp  = db.prepare(`INSERT INTO store (key, value, updated_at) VALUES (?, ?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`);

const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.png':'image/png' };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 8e6) { reject(new Error('payload too large')); req.destroy(); } });
    req.on('end', () => resolve(b));
    req.on('error', reject);
  });
}
function sendJSON(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    // ---- API ----
    if (pathname === '/api/data' && req.method === 'GET') {
      const out = {};
      for (const row of stmtAll.all()) out[row.key] = JSON.parse(row.value);
      return sendJSON(res, 200, out);
    }
    if (pathname === '/api/data' && req.method === 'PUT') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const now = Date.now();
      for (const k of KEYS) if (body[k] !== undefined) stmtUp.run(k, JSON.stringify(body[k]), now);
      return sendJSON(res, 200, { ok: true });
    }
    const m = pathname.match(/^\/api\/data\/([a-zA-Z]+)$/);
    if (m) {
      const key = m[1];
      if (!KEYS.includes(key)) return sendJSON(res, 400, { error: 'unknown key' });
      if (req.method === 'GET') {
        const row = stmtGet.get(key);
        return sendJSON(res, 200, row ? JSON.parse(row.value) : null);
      }
      if (req.method === 'PUT') {
        const body = (await readBody(req)) || 'null';
        JSON.parse(body);                          // validate it's JSON
        stmtUp.run(key, body, Date.now());
        return sendJSON(res, 200, { ok: true });
      }
    }

    // ---- static files ----
    if (req.method === 'GET') {
      const rel = pathname === '/' ? '/index.html' : pathname;
      const full = path.join(ROOT, path.normalize(rel).replace(/^([.][.][/\\])+/, ''));
      if (full.startsWith(ROOT) && fs.existsSync(full) && fs.statSync(full).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
        return fs.createReadStream(full).pipe(res);
      }
    }
    res.writeHead(404); res.end('Not found');
  } catch (e) {
    sendJSON(res, 500, { error: String((e && e.message) || e) });
  }
});

server.listen(PORT, () => {
  console.log(`\n  ♠ Poker Tracker running → http://localhost:${PORT}`);
  console.log(`  Data file: ${DB_PATH}\n`);
});
