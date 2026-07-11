# Story Generator — speak, and the web tells your story in 360°

An interactive storytelling piece: you introduce yourself out loud, and the
system weaves a surreal story from your own words — told through 360°
panoramas, ambient sound and real newspaper headlines from the years of
your life. Works on desktop, phone, and VR (WebXR / cardboard).

> Originally built in 2017 with A-Frame 0.6 as an experiment in
> **reusing media**: every image, sound and headline in a story already
> existed somewhere on the web. Rewritten in 2026 on Three.js + Vite,
> keeping the idea — and the original generative grammars — intact.

## How it works

```
your voice ──► Web Speech API ──► transcript
                                      │
                    compromise (NLP, all local) ──► profile
                    name · age · country · job · your nouns/verbs/adjectives
                                      │
     NYT Article Search ──► headlines from your birth year, your 25th year, today
                                      │
              GENERATIVE GRAMMAR ENGINE (the heart of the piece)
   · 3 story concepts, one picked per story:
       grammar1 — a hero's journey
       grammar2 — a love story during one day in your country's capital
       grammar3 — your last day on Earth, 2050
   · 12 beats per story, 3 alternative templates per beat
   · random surreal ingredients (mentor, enemy, gifts, places, transport…)
     fixed per story, so every beat stays coherent
   · your own words woven in (name, pronouns, capital, job, likes, hates)
                                      │
        per-beat SCENERY query ──► Flickr equirectangular group ──► panoramas
        (only true 2:1 equirects, sharpest file, no repeats)
        same tags ──► Freesound ──► positional ambient audio around you
                                      │
                  Three.js: sky sphere · positional audio circle ·
                  in-scene text & gaze navigation (VR) · HUD (desktop)
```

Media sources: [Flickr](https://www.flickr.com/groups/equirectangular/)
(equirectangular group), [Freesound](https://freesound.org),
[The New York Times](https://developer.nytimes.com) (Article Search),
[World Bank](https://data.worldbank.org) (country data, bundled).

## Run it locally

Requires Node ≥ 20 and API keys (all free):

| Key | Where to get it |
|---|---|
| `FLICKR_API_KEY` | https://www.flickr.com/services/apps/create |
| `FREESOUND_API_KEY` | https://freesound.org/apiv2/apply |
| `NYT_API_KEY` | https://developer.nytimes.com (enable *Article Search API*) |

```bash
npm install
cp .env.example .env.local   # paste your keys there (gitignored)
npm run dev                  # http://localhost:5173
```

Voice input works in Chrome, Edge and Safari; in other browsers you can
type your introduction instead. On phones, the view follows the device
(magic window via the orientation sensor — iOS asks for permission once),
and panoramas are served at a phone-appropriate resolution. The keys are injected **server-side** by
the Vite dev proxy ([vite.config.js](vite.config.js)) — they never reach
the browser. Missing keys degrade gracefully: no NYT key → no headlines;
no Flickr/Freesound → bundled fallback panoramas and sounds.

## Deploy (Railway)

[server.js](server.js) is the production server: it serves the built
`dist/` and replicates the same `/api/*` proxy routes reading the keys
from environment variables.

1. Create a Railway project connected to this repo.
2. Set `FLICKR_API_KEY`, `FREESOUND_API_KEY`, `NYT_API_KEY` as service
   variables.
3. Railway auto-detects Node: it runs `npm run build`, then `npm start`
   (which listens on Railway's `PORT`). Generate a public domain and done.

Local production check:

```bash
npm run build
set -a; source .env.local; set +a; npm start   # http://localhost:8080
```

## Project structure

```
index.html        Entry point: intro overlay + HUD
server.js         Production server (static + /api/* proxies)
vite.config.js    Dev server + /api/* proxies (keys from .env.local)
src/
  config.js       All constants and asset lists in one place
  main.js         Bootstrap, UI wiring, scene navigation
  scene.js        Three.js renderer, 360° sky sphere, WebXR button
  ui3d.js         In-scene story text, nav buttons, gaze cursor (VR)
  audio.js        Positional audio circle around the viewer
  speech.js       Web Speech API wrapper (event-driven)
  analysis.js     Transcript analysis (compromise, fully local)
  grammar.js      Grammar loader/expander (RiGrammar-style)
  story.js        The story pipeline
  media.js        Flickr/Freesound/NYT fetchers with local fallbacks
  data/storyElements.js   Surreal story ingredients
public/
  grammar/        The three story grammars (+ countries & jobs data)
  360/            Fallback panoramas · media/ fallback sounds & assets
legacy/           The original 2017 A-Frame code, kept as reference
```

## The grammars

Each grammar is a JSON of rules. Beats (`UP`…`WP`) hold alternative
sentence templates; capitalized tokens are rules expanded recursively —
static rules pick randomly each time, dynamic rules (your name, your
capital, the story's fixed ingredients) stay consistent across the story.
`SCENERY` holds one visual search query per beat, expanded with the same
ingredients, so each panorama shows the place its scene talks about.
Editing the JSONs in `public/grammar/` is the intended way to grow the
piece: add alternatives to any beat, or a whole new grammar with a
`STORY`, `TITLE` and `SCENERY` — then list it in `src/config.js`.

## Credits

Concept, original grammars and 2017 A-Frame prototype by
**Jorge Caballero**. 2026 rewrite: Three.js, Vite, compromise.
