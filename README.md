# Life in weeks

Your life as a GitHub-style activity grid — one cell per week, shaded by what
you actually did that week, with milestone markers for the big moments.

## Stack

- Vite + React + TypeScript
- IndexedDB (via `idb`) for local, offline-first storage
- `vite-plugin-pwa` for installability (manifest + service worker)

## Getting started

```bash
npm install
npm run dev
```

Open the printed local URL. On first run you'll be asked for your birth date
and an assumed lifespan — that sizes the grid. From there:

- **Grid** — your life, one cell per week
- **Today** — quick-tag what you did today, plus an optional note
- **Settings** — birth date, lifespan, and (later) GitHub backup config

## Status

- [x] IndexedDB data layer (days, weeks, milestones, tags, settings)
- [x] Grid view with activity shading
- [x] Quick-tag + note logging
- [ ] Week detail view (edit shade manually, attach milestones)
- [ ] Milestone entry flow
- [ ] GitHub backup / sync
- [ ] Browser install polish (icons, offline testing)

## Build

```bash
npm run build
```

Outputs a static `dist/` — deployable anywhere (Vercel, Netlify, GitHub
Pages, Cloudflare Pages). No backend required; all data stays local unless
GitHub backup is configured.
