import { CONFIG } from './config.js';
import { analyze } from './analysis.js';
import { loadGrammar } from './grammar.js';
import { writeWithClaude } from './llm.js';
import { STORY_ELEMENTS, pick } from './data/storyElements.js';
import { findPanorama, findSounds, findHeadline } from './media.js';

const CONCEPTS = {
  '/grammar/grammar1.json': "a hero's journey — ordinary world, call to adventure, trials, return transformed",
  '/grammar/grammar2.json': 'a surreal love story unfolding during one single day in the capital of their country',
  '/grammar/grammar3.json': 'their last day on Earth, set in the year 2050, melancholic but luminous',
};

// The story pipeline, replacing the legacy callback chain
// (textanalysis → getGender → addRules → NYT → Flickr → Freesound → scene)
// with one readable async flow. Media loads in parallel per scene; each
// scene exposes a `ready` promise so navigation can unlock progressively.

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Cleanup pass over each expanded beat: drop the template's leading beat
// number, fix a/an agreement, normalize spacing, capitalize sentences.
function polish(text) {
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

// One search-tag set per scene, mirroring the legacy wtagA/wtagS order so
// each panorama and soundscape relates to what that beat talks about.
function buildSearchTags(profile, selection) {
  const chunk = Math.ceil(profile.nouns.length / 3) || 1;
  const nounChunks = [0, 1, 2].map((i) => profile.nouns.slice(i * chunk, (i + 1) * chunk));
  return [
    [selection.PlaceA],
    [selection.Enemies],
    nounChunks[0],
    [selection.Gift1, selection.Mentor],
    [selection.Transport],
    [selection.Allies],
    [selection.PlaceC],
    nounChunks[1],
    [selection.Gift2],
    nounChunks[2],
    [selection.Enemies],
    [profile.country.name],
  ];
}

// The original template-grammar storyteller, now the offline fallback.
function grammarStory(grammar, profile, selection, headlines) {
  const beats = grammar.raw('STORY')[0].trim().split(/\s+/);
  const texts = beats.map((beat) => polish(grammar.expand(beat)));
  const title = grammar.raw('TITLE').length
    ? polish(grammar.expand('TITLE'))
    : `The Story of ${capitalize(profile.name)}`;

  // one headline per act, woven into the act's first beat —
  // past / midway / present phrased differently so the acts feel dated
  const beatsPerAct = Math.ceil(texts.length / CONFIG.ACTS);
  const phrasing = [
    (y, h) => ` That year, the papers said: "${h}".`,
    (y, h) => ` By ${y}, the papers wrote: "${h}".`,
    (y, h) => ` And today the papers say: "${h}".`,
  ];
  headlines.forEach(({ year, headline }, act) => {
    if (headline) texts[act * beatsPerAct] += phrasing[act](year, headline);
  });

  const tags = buildSearchTags(profile, selection);
  return { title, scenes: texts.map((text, i) => ({ text, tags: tags[i] })) };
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

  // Headlines come first now — they feed both story writers
  let headlines = [];
  if (CONFIG.USE_HEADLINES) {
    onStatus('news');
    const currentYear = new Date().getFullYear();
    const actYears = [birthYear, Math.min(birthYear + 25, currentYear), currentYear];
    headlines = await Promise.all(
      actYears.map((year) =>
        findHeadline(profile.country.name, year)
          .then((h) => h ?? findHeadline(profile.country.region.value, year))
          .then((headline) => ({ year, headline })),
      ),
    );
  }

  // Claude writes the story; the 2017 grammar engine is the offline fallback
  onStatus('write');
  const story = await writeWithClaude({
    profile,
    concept: CONCEPTS[grammarUrl],
    selection,
    headlines,
    birthYear,
  }).catch((err) => {
    console.warn('Claude writer unavailable, using the grammar engine:', err.message);
    return grammarStory(grammar, profile, selection, headlines);
  });

  onStatus('media');
  const beatsPerAct = Math.ceil(story.scenes.length / CONFIG.ACTS);
  const scenes = story.scenes.map((item, i) => {
    const act = ['I', 'II', 'III', 'IV'][Math.floor(i / beatsPerAct)];
    const scene = {
      text: item.text.replace(/\*+/g, ''), // Claude sometimes emphasizes with markdown
      title: `Act ${act} · Scene ${i + 1}`,
      image: null,
      sounds: [],
    };
    // Claude scenes carry their own visual/sound queries; grammar scenes carry tags
    const imageTerms = item.imageQuery ? [item.imageQuery] : item.tags;
    const soundTerms = item.soundQuery ? item.soundQuery.split(/\s+/) : item.tags;
    scene.ready = Promise.all([findPanorama(imageTerms), findSounds(soundTerms)])
      .then(([image, sounds]) => {
        scene.image = image;
        scene.sounds = sounds;
        return scene;
      });
    return scene;
  });

  return { profile, title: story.title, scenes };
}
