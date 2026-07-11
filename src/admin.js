import { Grammar } from './grammar.js';
import { polish } from './story.js';
import { STORY_ELEMENTS, pick } from './data/storyElements.js';

// Grammar admin: edit the three story grammars with a live preview and
// export the JSON. Nothing persists server-side — the repo stays the
// source of truth (download → replace in public/grammar/ → push).

const GRAMMAR_NAMES = ['grammar1', 'grammar2', 'grammar3'];

// sample profile for previews (what buildGrammarRules injects for a real user)
const SAMPLE_PROFILE = {
  User: 'Anna', Age: '29', Y1ear: '1997', Y2ear: '2022', Y3ear: '53',
  Sx: 'she', Pn: 'her', Ob: 'her',
  Country: 'Spain', Capital: 'Madrid', Job: 'Film Editors',
  Hates: 'swimming', Likes: 'violin',
};

const ui = {
  select: document.getElementById('grammar-select'),
  rules: document.getElementById('rules'),
  ruleName: document.getElementById('rule-name'),
  alts: document.getElementById('alts'),
  preview: document.getElementById('preview'),
  reroll: document.getElementById('reroll'),
  download: document.getElementById('download'),
};

const data = {};
let currentGrammar = 'grammar1';
let currentRule = null;
let previewTimer = null;

function beatsOf(json) {
  return json.STORY?.[0]?.trim().split(/\s+/) ?? [];
}

function buildGrammar() {
  const grammar = new Grammar(data[currentGrammar]);
  for (const [name, value] of Object.entries(SAMPLE_PROFILE)) grammar.addRule(name, value);
  for (const [name, options] of Object.entries(STORY_ELEMENTS)) grammar.addRule(name, pick(options));
  return grammar;
}

function renderRuleList() {
  const json = data[currentGrammar];
  const beats = new Set(beatsOf(json));
  ui.rules.innerHTML = '';
  const addGroup = (label) => {
    const div = document.createElement('div');
    div.className = 'group';
    div.textContent = label;
    ui.rules.appendChild(div);
  };
  const addButton = (name) => {
    const button = document.createElement('button');
    button.textContent = `${name} (${json[name].length})`;
    button.classList.toggle('beat', beats.has(name));
    button.classList.toggle('selected', name === currentRule);
    button.addEventListener('click', () => selectRule(name));
    ui.rules.appendChild(button);
  };
  addGroup('story beats');
  beatsOf(json).forEach(addButton);
  addGroup('meta');
  ['STORY', 'TITLE', 'SCENERY'].filter((n) => json[n]).forEach(addButton);
  addGroup('vocabulary');
  Object.keys(json)
    .filter((n) => !beats.has(n) && !['STORY', 'TITLE', 'SCENERY'].includes(n))
    .forEach(addButton);
}

function selectRule(name) {
  currentRule = name;
  ui.ruleName.textContent = name;
  ui.alts.value = data[currentGrammar][name].join('\n');
  renderRuleList();
}

function renderPreview() {
  const grammar = buildGrammar();
  const json = data[currentGrammar];
  const title = json.TITLE ? polish(grammar.expand('TITLE')) : '(no TITLE rule)';
  const scenery = json.SCENERY ?? [];
  const scenes = beatsOf(json).map((beat, i) => ({
    beat,
    text: polish(grammar.expand(beat)),
    query: scenery[i] ? grammar.expandText(scenery[i]) : '—',
  }));
  ui.preview.innerHTML = `<h2>${title}</h2>` + scenes.map((s, i) => `
    <div class="scene">
      <b>${i + 1} · ${s.beat}</b>
      <p>${s.text}</p>
      <div class="q">&#127758; ${s.query}</div>
    </div>`).join('');
}

ui.alts.addEventListener('input', () => {
  if (!currentRule) return;
  const lines = ui.alts.value.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length) data[currentGrammar][currentRule] = lines;
  renderRuleList();
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 400);
});

ui.select.addEventListener('change', () => {
  currentGrammar = ui.select.value;
  currentRule = null;
  ui.ruleName.textContent = '—';
  ui.alts.value = '';
  renderRuleList();
  renderPreview();
});

ui.reroll.addEventListener('click', renderPreview);

ui.download.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(data[currentGrammar], null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${currentGrammar}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

for (const name of GRAMMAR_NAMES) {
  data[name] = await fetch(`/grammar/${name}.json`).then((res) => res.json());
}
renderRuleList();
renderPreview();
