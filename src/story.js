import { CONFIG } from './config.js';
import { analyze } from './analysis.js';
import { loadGrammar } from './grammar.js';
import { STORY_ELEMENTS, pick } from './data/storyElements.js';
import { findPanorama, findSounds, findHeadline } from './media.js';

// The story pipeline, replacing the legacy callback chain
// (textanalysis → getGender → addRules → NYT → Flickr → Freesound → scene)
// with one readable async flow. Media loads in parallel per scene; each
// scene exposes a `ready` promise so navigation can unlock progressively.

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Cleanup pass over each expanded beat: drop the template's leading beat
// number, fix a/an agreement, normalize spacing, capitalize sentences.
// (exported for the grammar admin's live preview)
export function polish(text) {
  return capitalize(
    text
      .replace(/^\d+\.\s*/, '')
      .replace(/\s+/g, ' ')
      .replace(/\b([Aa]) ([aeiou])/g, (m, a, v) => `${a}n ${v}`)
      .replace(/:\s*'/g, ": '")
      .replace(/([.!?] )([a-z])/g, (m, p, c) => p + c.toUpperCase())
      .trim(),
  );
}

function buildGrammarRules(grammar, profile, selection) {
  const birthYear = new Date().getFullYear() - profile.age;
  const [subject, possessive, object] =
    profile.gender === 'male' ? ['he', 'his', 'him'] : ['she', 'her', 'her'];

  // The user's own adjectives join the curated pool that colors the story
  if (profile.adjectives.length && grammar.raw('QAdj').length) {
    grammar.addRule('QAdj', [...grammar.raw('QAdj'), ...profile.adjectives]);
  }

  const rules = {
    User: capitalize(profile.name),
    Age: profile.age,
    Y1ear: birthYear,
    Y2ear: birthYear + 25,
    Y3ear: CONFIG.FUTURE_YEAR - birthYear, // your age in FUTURE_YEAR
    Sx: subject,
    Pn: possessive,
    Ob: object,
    Country: profile.country.name,
    Capital: profile.country.capitalCity,
    // the dataset's occupation names carry qualifiers ("…, Except Special
    // Education") that read terribly in a story — keep the head only
    Job: (profile.job?.Occupation ?? 'dreamer').split(',')[0],
    Hates: pick(profile.nouns),
    Likes: pick(profile.nouns),
    ...selection,
  };
  for (const [name, value] of Object.entries(rules)) grammar.addRule(name, value);
  return birthYear;
}

// The generative-grammar storyteller — the heart of the piece.
function grammarStory(grammar, profile, selection, headlines) {
  const beats = grammar.raw('STORY')[0].trim().split(/\s+/);
  const items = beats.map((beat) => ({
    beat,
    text: polish(grammar.expand(beat)),
    suffix: '', // headline sentence, kept apart so retelling preserves it
  }));
  const title = grammar.raw('TITLE').length
    ? polish(grammar.expand('TITLE'))
    : `The Story of ${capitalize(profile.name)}`;

  // one headline per act, woven into the act's first beat —
  // past / midway / present phrased differently so the acts feel dated
  const beatsPerAct = Math.ceil(items.length / CONFIG.ACTS);
  const phrasing = [
    (y, h) => ` That year, the papers said: "${h}".`,
    (y, h) => ` By ${y}, the papers wrote: "${h}".`,
    (y, h) => ` And today the papers say: "${h}".`,
  ];
  headlines.forEach(({ year, headline }, act) => {
    if (headline) items[act * beatsPerAct].suffix = phrasing[act](year, headline);
  });

  // Each grammar carries a SCENERY list: one concrete visual search query
  // per beat. On top of that, whatever ingredient this beat's final text
  // actually mentions (place, transport, capital…) leads the search — the
  // panorama shows the place the scene talks about, not just the act's mood.
  const scenery = grammar.raw('SCENERY');
  const ingredients = [
    selection.PlaceA, selection.PlaceB, selection.PlaceC, selection.Transport,
    profile.country.capitalCity, profile.country.name,
  ].filter(Boolean).map(String);
  return {
    title,
    scenes: items.map((item, i) => {
      const sceneryWords = (scenery[i] ? grammar.expandText(scenery[i]) : profile.country.name)
        .split(/\s+/);
      const spoken = (item.text + item.suffix).toLowerCase();
      const mentioned = ingredients
        .filter((word) => spoken.includes(word.toLowerCase()))
        .slice(0, 2)
        .flatMap((word) => word.split(/\s+/));
      return { ...item, tags: [...new Set([...mentioned, ...sceneryWords])] };
    }),
  };
}

// onStatus receives a step key: 'analyze' | 'news' | 'write' | 'media'
export async function generateStory(transcript, onStatus = () => {}) {
  onStatus('analyze');
  const grammarUrl = pick(CONFIG.GRAMMARS); // each grammar is a story concept
  const [profile, grammar] = await Promise.all([analyze(transcript), loadGrammar(grammarUrl)]);
  if (profile.missing.length) return { missing: profile.missing };

  // Random ingredients for this story; reused as media search tags
  const selection = Object.fromEntries(
    Object.entries(STORY_ELEMENTS).map(([name, options]) => [name, pick(options)]),
  );
  const birthYear = buildGrammarRules(grammar, profile, selection);

  // One headline per act, from meaningful years of the user's life.
  // Sequential with a small gap — the NYT API has a tight per-minute limit
  // and a burst of six parallel calls gets rate-limited.
  const headlines = [];
  if (CONFIG.USE_HEADLINES) {
    onStatus('news');
    const currentYear = new Date().getFullYear();
    const actYears = [birthYear, Math.min(birthYear + 25, currentYear), currentYear];
    for (const year of actYears) {
      const headline = (await findHeadline(profile.country.name, year))
        ?? (await findHeadline(profile.country.region.value, year));
      headlines.push({ year, headline });
      if (year !== actYears[actYears.length - 1]) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
  }

  const story = grammarStory(grammar, profile, selection, headlines);

  onStatus('media');
  const usedImages = new Set(); // no panorama repeats within one story
  const beatsPerAct = Math.ceil(story.scenes.length / CONFIG.ACTS);
  const scenes = story.scenes.map((item, i) => {
    const act = ['I', 'II', 'III', 'IV'][Math.floor(i / beatsPerAct)];
    const scene = {
      text: item.text + item.suffix,
      title: `Act ${act} · Scene ${i + 1}`,
      image: null,
      sounds: [],
      // remix: retell this beat (same fixed ingredients → still coherent);
      // insist on a genuinely different telling
      retell: () => {
        for (let attempt = 0; attempt < 4; attempt += 1) {
          const text = polish(grammar.expand(item.beat)) + item.suffix;
          if (text !== scene.text || attempt === 3) {
            scene.text = text;
            break;
          }
        }
        return scene.text;
      },
      // remix: another world for the same words
      rescout: async () => {
        scene.image = await findPanorama(item.tags, usedImages);
        return scene.image;
      },
    };
    scene.ready = Promise.all([findPanorama(item.tags, usedImages), findSounds(item.tags)])
      .then(([image, sounds]) => {
        scene.image = image;
        scene.sounds = sounds;
        return scene;
      });
    return scene;
  });

  return { profile, title: story.title, scenes };
}
