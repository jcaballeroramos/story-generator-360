import { CONFIG } from './config.js';

// Claude as the story writer. The prompt keeps the project's soul: the
// three story concepts, the surreal grammar ingredients as creative seed,
// the user's own words, and real headlines from their life. The server
// endpoint (/api/story, see vite.config.js) holds the credentials.

function buildPrompt({ profile, concept, selection, headlines, birthYear }) {
  const pronoun = profile.gender === 'male' ? 'he/him' : 'she/her';
  const headlineLines = headlines
    .filter((h) => h.headline)
    .map((h) => `- ${h.year}: "${h.headline}"`)
    .join('\n');

  return `You are the narrative engine of "Story Generator", an art piece that turns a
person's spoken self-introduction into a surreal journey through 360° photo panoramas
found on the web. Tone: playful, absurdist, warm — like a cut-up story assembled from
found materials. Keep it PG.

THE PERSON (from their own words):
- Name: ${profile.name} (${pronoun}), age ${profile.age}, born ${birthYear} in ${profile.country.name}
  (capital: ${profile.country.capitalCity}, region: ${profile.country.region.value})
- Likely occupation: ${profile.job?.Occupation?.split(',')[0] ?? 'unknown'}
- Things they mentioned: ${profile.nouns.join(', ') || '—'}
- Their verbs: ${profile.verbs.join(', ') || '—'} · their adjectives: ${profile.adjectives.join(', ') || '—'}

STORY CONCEPT (follow it): ${concept}

SURREAL INGREDIENTS (weave most of them in — they are the story's DNA):
mentor: ${selection.Mentor} · enemy: ${selection.Enemies} · allies: ${selection.Allies} ·
gifts: ${selection.Gift1}, ${selection.Gift2} · transport: ${selection.Transport} ·
places: ${selection.PlaceA}, ${selection.PlaceB}, ${selection.PlaceC} · message via: ${selection.Med}

${headlineLines ? `REAL HEADLINES from their life (quote 2-3 of them naturally, dated):\n${headlineLines}` : ''}

Write exactly 12 scenes in English, in 3 acts. Each scene:
- "text": 1–3 short sentences (max 40 words), using the person's name and their own
  nouns/verbs where natural. The story must have a clear arc with a real ending.
- "imageQuery": 2-4 CONCRETE VISUAL words to search a 360° panorama photo site
  (environments and places only — e.g. "castle interior night", "foggy harbor";
  never names, emotions or abstractions).
- "soundQuery": 1-3 words for an ambient-sound search (e.g. "market crowd", "desert wind").

Also write "title": a short evocative title using their name or country.

Return a single JSON object: {"title": string, "scenes": [{"text","imageQuery","soundQuery"} x12]}`;
}

export async function writeWithClaude(input) {
  const res = await fetch('/api/story', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: buildPrompt(input) }),
    signal: AbortSignal.timeout(CONFIG.STORY_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`story endpoint: HTTP ${res.status}`);
  const story = await res.json();
  if (typeof story.title !== 'string' || !Array.isArray(story.scenes) ||
      story.scenes.length < 6 ||
      story.scenes.some((s) => typeof s.text !== 'string' || !s.text.trim())) {
    throw new Error('story endpoint returned an invalid story');
  }
  return story;
}
