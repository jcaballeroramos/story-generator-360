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
client bundle.

Stories are written by the **generative grammar engine** (the heart of
the piece): three story concepts, three alternative templates per beat,
and a per-beat `SCENERY` query that keeps each panorama on-scene.

## Deploy (Railway)

[server.js](server.js) is the production server: it serves the built
`dist/` and replicates the `/api/*` proxy routes reading
`FLICKR_API_KEY`, `FREESOUND_API_KEY` and `NYT_API_KEY` from environment
variables. Railway runs `npm run build` then `npm start` and injects
`PORT`. Local production check:

```bash
npm run build
set -a; source .env.local; set +a; npm start
```

## Structure

```
index.html        Entry point: intro overlay + HUD
src/
  config.js       All constants and asset lists in one place
  main.js         Bootstrap and UI wiring
  scene.js        Three.js renderer, 360° sky sphere, WebXR button
  ui3d.js         In-scene story text, nav buttons, gaze cursor (VR-visible)
  audio.js        Positional audio circle around the viewer
  speech.js       Web Speech API wrapper (event-driven)
  analysis.js     Transcript analysis (compromise)
  grammar.js      Story grammar loader/expander
  story.js        The async story pipeline
  media.js        Flickr/Freesound/NYT fetchers with local fallbacks
  data/storyElements.js  Hand-authored story ingredients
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
- [x] **Phase 4** — positional audio circle (THREE.PositionalAudio with
      stereo fallback), in-scene story text plane and +/− buttons,
      gaze-fuse navigation (900 ms dwell) plus mouse-click raycast
