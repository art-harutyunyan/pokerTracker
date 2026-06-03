'use strict';
/*
 * One-off migration: load an exported backup JSON into the SQLite backend.
 *
 *   1. In the file:// app: Settings → Export JSON   (saves poker-backup-*.json)
 *   2. Make sure the server is running:  npm start
 *   3. node migrate.js path/to/poker-backup-YYYY-MM-DD.json
 *
 * Accepts both the export format (keys like "pokerApp_sessions") and plain
 * short keys ("sessions"). Pushes each document to PUT /api/data/:key.
 */
const fs = require('node:fs');

const file = process.argv[2];
const base = process.argv[3] || 'http://localhost:3000';
if (!file) {
  console.error('Usage: node migrate.js <export.json> [baseUrl]');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const MAP = {
  sessions: ['pokerApp_sessions', 'sessions'],
  hands:    ['pokerApp_hands', 'hands'],
  leaks:    ['pokerApp_leakRatings', 'leaks', 'leakRatings'],
  bankroll: ['pokerApp_bankroll', 'bankroll'],
  settings: ['pokerApp_settings', 'settings'],
};

(async () => {
  for (const [shortKey, aliases] of Object.entries(MAP)) {
    let val;
    for (const a of aliases) if (raw[a] !== undefined) { val = raw[a]; break; }
    if (val === undefined) { console.log(`skip   ${shortKey} (not in file)`); continue; }
    const count = Array.isArray(val) ? ` (${val.length})` : '';
    const res = await fetch(`${base}/api/data/${shortKey}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val),
    });
    console.log(`${res.ok ? 'migrated' : 'FAILED  '} ${shortKey}${count}${res.ok ? '' : ' → ' + res.status}`);
  }
  console.log('done');
})().catch(e => { console.error('migration failed:', e.message); process.exit(1); });
