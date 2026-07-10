# Story Generator — VR-360 storytelling

Voice-driven story generator: speak into the microphone and the system builds a
hero's-journey story in 360°, reusing media from public databases (NYT, Flickr,
Freesound, World Bank).

Originally an A-Frame 0.6 prototype (2017), being rewritten on **Three.js + Vite**.

## Run

```bash
npm install
cp .env.example .env.local   # then fill in the API keys
npm run dev
```

Open http://localhost:5173. Voice input works in Chrome, Edge and Safari;
in other browsers you can type your answers instead.

API keys live in `.env.local` (gitignored) and are injected by the Vite
proxy routes in [vite.config.js](vite.config.js) — they never reach the
client bundle. A production deploy must replicate the three `/api/*` routes
as serverless functions.

## Structure

```
index.html        Entry point: intro overlay + HUD
src/
  config.js       All constants and asset lists in one place
  main.js         Bootstrap and UI wiring
  scene.js        Three.js renderer, 360° sky sphere, WebXR button
  speech.js       Web Speech API wrapper (event-driven)
  style.css
public/           Static assets (media/, 360/ fallback panoramas, grammar/, font/, afinn/)
legacy/           The original A-Frame code, kept as reference for the migration
```

## Refactor roadmap

- [x] **Phase 0** — git history, single entry point, assets under `public/`
- [x] **Phase 1** — Vite + ES modules + Three.js skeleton: intro panorama,
      orbit/VR camera, speech capture into HUD
- [x] **Phase 2** — story pipeline as an async flow: text analysis
      (compromise, including local name-gender inference replacing
      genderize.io), grammar expansion, parallel media fetching with local
      fallbacks (`public/360/`), scene navigation, typed input as a
      voice alternative for browsers without speech recognition
- [x] **Phase 3** — keys moved to `.env.local` behind the Vite dev proxy
      (`/api/flickr`, `/api/freesound`, `/api/nyt`); client bundle is key-free.
      Still pending: a fresh NYT key (the old one returns 401 — free at
      https://developer.nytimes.com, paste into `.env.local`)
- [ ] **Phase 4** — port positional audio, in-scene story text and
      forward/back navigation to Three.js
