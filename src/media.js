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
  const url = 'https://api.flickr.com/services/rest/' +
    `?method=flickr.photos.search&api_key=${CONFIG.FLICKR_KEY}` +
    `&group_id=${encodeURIComponent(CONFIG.FLICKR_EQUIRECT_GROUP)}` +
    (text ? `&text=${encodeURIComponent(text)}` : '') +
    '&extras=url_k,url_h&per_page=100&format=json&nojsoncallback=1';
  const data = await fetchJSON(url);
  const photos = data.photos?.photo ?? [];
  if (!photos.length) return null;
  const photo = pick(photos);
  // 2048px, then 1600px, then the always-available 1024px construction
  return photo.url_k || photo.url_h ||
    `https://live.staticflickr.com/${photo.server}/${photo.id}_${photo.secret}_b.jpg`;
}

export async function findPanorama(terms) {
  try {
    const query = terms.filter(Boolean).join(' OR ');
    return (await searchFlickr(query)) ?? (await searchFlickr('')) ?? pick(CONFIG.FALLBACK_PANORAMAS);
  } catch (err) {
    console.warn('Flickr unavailable, using local panorama:', err.message);
    return pick(CONFIG.FALLBACK_PANORAMAS);
  }
}

// --- Freesound: ambient sounds per scene ---

export async function findSounds(terms, count = CONFIG.NUM_AUDIO) {
  try {
    const url = 'https://freesound.org/apiv2/search/text/' +
      // comma = OR in Freesound queries; a space would AND the terms
      `?query=${encodeURIComponent(terms.filter(Boolean).join(','))}` +
      '&filter=duration:[20 TO 90]&fields=id,previews&page_size=50' +
      `&token=${CONFIG.FREESOUND_TOKEN}`;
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
    const url = 'https://api.nytimes.com/svc/search/v2/articlesearch.json' +
      `?q=${encodeURIComponent(query)}` +
      `&begin_date=${year}0101&end_date=${year}1231&type=article` +
      `&api-key=${CONFIG.NYT_KEY}`;
    const data = await fetchJSON(url);
    const docs = data.response?.docs ?? [];
    if (!docs.length) return null;
    return pick(docs).headline.main.replace(/;/g, ',');
  } catch (err) {
    console.warn('NYT unavailable, skipping headline:', err.message);
    return null;
  }
}
