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

// onStatus receives a step key: 'analyze' | 'news' | 'media'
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

  // The grammar's STORY rule lists the beat sequence ("UP DP TP … WP") —
  // read it unexpanded, then expand each beat individually
  const beats = grammar.raw('STORY')[0].trim().split(/\s+/);
  const texts = beats.map((beat) => polish(grammar.expand(beat)));
  const title = grammar.raw('TITLE').length
    ? polish(grammar.expand('TITLE'))
    : `The Story of ${capitalize(profile.name)}`;

  // One headline per act, from meaningful years of the user's life,
  // woven into the act's first beat (legacy fetched these but never used them)
  if (CONFIG.USE_HEADLINES) {
    onStatus('news');
    const currentYear = new Date().getFullYear();
    const actYears = [birthYear, Math.min(birthYear + 25, currentYear), currentYear];
    const headlines = await Promise.all(
      actYears.map((year) =>
        findHeadline(profile.country.name, year)
          .then((h) => h ?? findHeadline(profile.country.region.value, year)),
      ),
    );
    const beatsPerAct = Math.ceil(texts.length / CONFIG.ACTS);
    // past / midway / present — phrased differently so the acts feel dated
    const phrasing = [
      (y, h) => ` That year, the papers said: "${h}".`,
      (y, h) => ` By ${y}, the papers wrote: "${h}".`,
      (y, h) => ` And today the papers say: "${h}".`,
    ];
    headlines.forEach((headline, act) => {
      if (headline) {
        texts[act * beatsPerAct] += phrasing[act](actYears[act], headline);
      }
    });
  }

  onStatus('media');
  const tags = buildSearchTags(profile, selection);
  const beatsPerAct = Math.ceil(texts.length / CONFIG.ACTS);
  const scenes = texts.map((text, i) => {
    const act = ['I', 'II', 'III', 'IV'][Math.floor(i / beatsPerAct)];
    const scene = {
      text,
      title: `Act ${act} · Scene ${i + 1}`,
      image: null,
      sounds: [],
    };
    scene.ready = Promise.all([findPanorama(tags[i]), findSounds(tags[i])])
      .then(([image, sounds]) => {
        scene.image = image;
        scene.sounds = sounds;
        return scene;
      });
    return scene;
  });

  return { profile, title, scenes };
}
