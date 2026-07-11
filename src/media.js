import { CONFIG } from './config.js';
import { pick } from './data/storyElements.js';

// Remote media with local fallbacks. Replaces imgquery.js / soundquery.js /
// headlinesquery.js. Key differences from the legacy code:
// - one HTTP request per asset (extras/fields params) instead of two
// - bounded attempts + timeout instead of infinite recursive retries
// - every fetcher resolves to something usable — worst case, local media

async function fetchJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(CONFIG.FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// --- Flickr: one equirectangular panorama per scene ---

async function searchFlickr(text) {
  const url = '/api/flickr' +
    '?method=flickr.photos.search' +
    `&group_id=${encodeURIComponent(CONFIG.FLICKR_EQUIRECT_GROUP)}` +
    (text ? `&text=${encodeURIComponent(text)}` : '') +
    '&extras=url_k,url_h,url_o,o_dims&per_page=150&format=json&nojsoncallback=1';
  const data = await fetchJSON(url);
  const photos = data.photos?.photo ?? [];
  if (!photos.length) return [];

  // Rank candidates: a true equirectangular is 2:1 — anything else warps
  // on the sphere. Prefer the original file when it's big but not huge,
  // then the 2048/1600px variants; the 1024px construction is a last resort.
  // On small screens the 2048px variant is indistinguishable from the
  // multi-megabyte original — don't make phones download it.
  const smallScreen =
    Math.min(screen.width, screen.height) * (devicePixelRatio || 1) < 1600;
  const candidates = photos.map((p) => {
    const w = Number(p.o_width) || 0;
    const h = Number(p.o_height) || 0;
    const equirect = h > 0 && Math.abs(w / h - 2) < 0.02;
    const original = !smallScreen && p.url_o && w >= 2048 && w <= 8192 ? p.url_o : null;
    const src = original || p.url_k || p.url_h ||
      `https://live.staticflickr.com/${p.server}/${p.id}_${p.secret}_b.jpg`;
    const sharp = Boolean(p.url_o || p.url_k || p.url_h);
    return { src, equirect, sharp };
  });
  const pools = [
    candidates.filter((c) => c.equirect && c.sharp),
    candidates.filter((c) => c.equirect),
    candidates.filter((c) => c.sharp),
    candidates,
  ];
  return pools.find((pool) => pool.length).map((c) => c.src);
}

// Progressive search: all terms together (most relevant), then the first
// term alone (broader), then anything from the group. `used` prevents the
// same panorama from appearing twice in one story.
export async function findPanorama(terms, used = new Set()) {
  const clean = terms.filter(Boolean);
  const attempts = [...new Set([clean.join(' '), clean[0] ?? '', ''])];
  try {
    for (const query of attempts) {
      const fresh = (await searchFlickr(query)).filter((src) => !used.has(src));
      if (fresh.length) {
        const src = pick(fresh);
        used.add(src);
        return src;
      }
    }
  } catch (err) {
    console.warn('Flickr unavailable, using local panorama:', err.message);
  }
  const locals = CONFIG.FALLBACK_PANORAMAS.filter((src) => !used.has(src));
  const src = pick(locals.length ? locals : CONFIG.FALLBACK_PANORAMAS);
  used.add(src);
  return src;
}

// --- Freesound: ambient sounds per scene ---

export async function findSounds(terms, count = CONFIG.NUM_AUDIO) {
  try {
    // comma = OR in Freesound queries; a space would AND the terms
    const url = '/api/freesound' +
      `?query=${encodeURIComponent(terms.filter(Boolean).join(','))}` +
      '&filter=duration:[20 TO 90]&fields=id,previews&page_size=50';
    const data = await fetchJSON(url);
    const results = data.results ?? [];
    if (!results.length) throw new Error('no results');
    const shuffled = [...results].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count).map((r) => r.previews['preview-hq-mp3']);
  } catch (err) {
    console.warn('Freesound unavailable, using local sounds:', err.message);
    const shuffled = [...CONFIG.FALLBACK_SOUNDS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }
}

// --- NYT: one headline per act, from a meaningful year of the user's life ---

export async function findHeadline(query, year) {
  try {
    const url = '/api/nyt' +
      `?q=${encodeURIComponent(query)}` +
      `&begin_date=${year}0101&end_date=${year}1231&type=article`;
    const data = await fetchJSON(url);
    const docs = data.response?.docs ?? [];
    if (!docs.length) return null;
    return pick(docs).headline.main.replace(/;/g, ',');
  } catch (err) {
    console.warn('NYT unavailable, skipping headline:', err.message);
    return null;
  }
}
