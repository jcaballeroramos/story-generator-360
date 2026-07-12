import nlp from 'compromise';

// Text analysis of the interview transcript. Replaces legacy/textanalysis.js
// (RiTa POS switch + global counters) and legacy/infocountry_gender.js
// (genderize.io) — compromise infers likely gender from the name locally.

const NOUN_STOPWORDS = new Set(['name', 'work', 'dont', 'year', 'years', 'country', 'thing', 'things', 'lot']);

// Words that appear in the work clause but aren't the occupation itself —
// dropped so they don't match "…Workers", "…Operators", etc.
const JOB_STOPWORDS = new Set([
  'work', 'works', 'working', 'worked', 'worker', 'workers', 'employed',
  'employee', 'job', 'area', 'field', 'occupation', 'profession', 'career',
  'related', 'something', 'currently', 'time', 'full', 'part',
]);

let countriesPromise = null;

function loadCountries() {
  countriesPromise ??= fetch('/grammar/countries.json')
    .then((res) => res.json())
    // World Bank format: [meta, entries]; aggregates ("Africa", "High income")
    // have no capital city and are not real countries.
    .then(([, entries]) => entries.filter((c) => c.capitalCity));
  return countriesPromise;
}

let jobsPromise = null;

function loadJobs() {
  jobsPromise ??= fetch('/grammar/The-Future-of-Employment.json').then((res) => res.json());
  return jobsPromise;
}

// Colloquial country names → the World Bank dataset's official names
const COUNTRY_ALIASES = {
  usa: 'United States', america: 'United States', states: 'United States',
  uk: 'United Kingdom', england: 'United Kingdom', britain: 'United Kingdom',
  scotland: 'United Kingdom', holland: 'Netherlands', russia: 'Russian Federation',
  korea: 'Korea, Rep.', venezuela: 'Venezuela, RB', iran: 'Iran, Islamic Rep.',
  egypt: 'Egypt, Arab Rep.', syria: 'Syrian Arab Republic', laos: 'Lao PDR',
  czechia: 'Czech Republic', ivory: "Cote d'Ivoire",
};

// Score-based lookup (successor of legacy findelementA): word-level matching
// with prefix tolerance, so "filmmaker" finds "Film and Video Editors".
function bestMatch(words, candidates, getLabel) {
  let best = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const labelWords = getLabel(candidate).toLowerCase().split(/[^a-z]+/);
    let score = 0;
    for (const word of words) {
      if (word.length < 4) continue;
      for (const labelWord of labelWords) {
        if (labelWord.length < 4) continue;
        if (labelWord === word) score += word.length * 2;
        else if (labelWord.startsWith(word) || word.startsWith(labelWord)) {
          score += Math.min(word.length, labelWord.length);
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export async function analyze(transcript) {
  const [countries, jobs] = await Promise.all([loadCountries(), loadJobs()]);
  const doc = nlp(transcript);
  const words = doc.terms().out('array').map((w) => w.toLowerCase().replace(/[^a-z']/g, ''));

  // Name + likely gender (compromise tags known first names)
  const people = doc.people();
  let name = people.text('normal').split(' ')[0] || null;
  if (!name) {
    const match = transcript.match(/(?:my name is|i am|i'm) (\w+)/i);
    name = match ? match[1] : null;
  }
  let gender = null;
  if (name) {
    const nameDoc = nlp(name);
    if (nameDoc.has('#FemaleName')) gender = 'female';
    else if (nameDoc.has('#MaleName')) gender = 'male';
  }
  gender ??= Math.random() < 0.5 ? 'female' : 'male';

  // Age: first plausible number ("39" or "thirty-nine")
  const numbers = doc.numbers().toNumber().out('array')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0 && n < 120);
  const age = numbers[0] ?? null;

  const aliased = words.map((w) => COUNTRY_ALIASES[w]).find(Boolean);
  const country = (aliased && countries.find((c) => c.name === aliased)) ||
    bestMatch(words, countries, (c) => c.name);
  // Match the occupation against the WORK clause only ("I work as a
  // filmmaker") — otherwise hobby words leak in ("I love coffee" →
  // "Counter Attendants … Coffee Shop"). Generic work-words are dropped so
  // they don't match half the occupation list ("Workers", "Operators"…).
  const jobClause = transcript.match(
    /\b(?:work\w*|employ\w*|job|occupation|profession|career)\b[^.?!]*/i,
  )?.[0] ?? '';
  const jobWords = jobClause.toLowerCase().split(/[^a-z]+/).filter(
    (w) => w.length >= 4 && !JOB_STOPWORDS.has(w),
  );
  const job = bestMatch(
    jobWords.length ? jobWords : words.filter((w) => !JOB_STOPWORDS.has(w)),
    jobs,
    (j) => j.Occupation,
  );

  // Vocabulary for the grammar and the media searches
  const exclude = new Set([
    ...NOUN_STOPWORDS,
    name?.toLowerCase(),
    ...(country ? country.name.toLowerCase().split(/\s+/) : []),
  ]);
  const dedupe = (arr) => [...new Set(arr.map((w) => w.toLowerCase().replace(/[^a-z'-]/g, '')))]
    .filter((w) => w.length >= 3 && !exclude.has(w));

  const nouns = dedupe(doc.nouns().toSingular().out('array').flatMap((n) => n.split(/\s+/)));
  const verbs = dedupe(doc.verbs().toInfinitive().out('array'));
  const adjectives = dedupe(doc.adjectives().out('array'));

  const missing = [];
  if (!name) missing.push('Your name is missing.');
  if (!age) missing.push('Your age is missing.');
  if (!country) missing.push('Your country is missing.');
  if (!nouns.length) missing.push('Please tell me something else about yourself.');

  return { name, gender, age, country, job, nouns, verbs, adjectives, missing };
}
