# Story Generator — VR-360 storytelling

Voice-driven story generator: speak into the microphone and the system builds a
hero's-journey story in 360°, reusing media from public databases (NYT, Flickr,
Freesound, World Bank).

Originally an A-Frame 0.6 prototype (2017), being rewritten on **Three.js + Vite**.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173 in Chrome (speech recognition is Chrome-only).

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
- [ ] **Phase 3** — renew the NYT key (current one returns 401; Flickr and
      Freesound still work) and move all keys behind a proxy before deploying
- [ ] **Phase 4** — port positional audio, in-scene story text and
      forward/back navigation to Three.js
