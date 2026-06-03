# Poker Tracker & Range Chart

A single-file web app (`index.html`) for tracking MTT sessions, bankroll, hands, leaks, and
a 6/8/9-max preflop range chart. It runs two ways:

## 1. Durable mode (recommended) — SQLite backend

Your data is stored server-side in `data/poker.db`, so it survives browser data clears and
isn't tied to one browser profile. **No dependencies to install** — uses Node's built-in
`node:sqlite` (requires Node 22.5+; you have v24).

```bash
npm start
```

Then open **http://localhost:3000**.

- The first run seeds the database from whatever you already had in this browser's local storage.
- After that, the database is the source of truth; `localStorage` is just an offline cache.

### API

| Method | Path                | Purpose                                   |
|--------|---------------------|-------------------------------------------|
| GET    | `/api/data`         | all documents `{sessions,hands,leaks,bankroll,settings}` |
| GET    | `/api/data/:key`    | one document                              |
| PUT    | `/api/data/:key`    | save one document (body = its JSON value) |
| PUT    | `/api/data`         | replace all (used by Import)              |

## 2. Standalone mode — just open the file

Open `index.html` directly (`file://`). No server, fully offline, data lives in the browser's
`localStorage` only. Good for quick mobile use; **not durable** across browsers/devices.

## Backups

Either mode: **Settings (⚙) → Export JSON** downloads a portable backup; **Import JSON** restores it.

## Cross-device note

A local server only serves the machine it runs on. To use the same data on your phone *and*
desktop you'd need to host the backend somewhere both can reach (not covered here).
