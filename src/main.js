import { QUESTIONS } from './config.js';
import { PanoramaScene } from './scene.js';
import { SpeechCapture } from './speech.js';
import { SceneAudio } from './audio.js';
import { UI3D } from './ui3d.js';
import { Narrator } from './narrator.js';
import { GyroControls } from './gyro.js';
import { ICONS } from './icons.js';
import { analyze } from './analysis.js';
import { generateStory } from './story.js';

const ui = {
  intro: document.getElementById('intro'),
  start: document.getElementById('start'),
  speechWarn: document.getElementById('speech-warn'),
  hud: document.getElementById('hud'),
  beat: document.getElementById('beat'),
  question: document.getElementById('question'),
  transcript: document.getElementById('transcript'),
  typed: document.getElementById('typed'),
  interview: document.getElementById('interview'),
  chips: document.getElementById('chips'),
  chip: {
    name: document.getElementById('chip-name'),
    age: document.getElementById('chip-age'),
    country: document.getElementById('chip-country'),
    about: document.getElementById('chip-about'),
  },
  mic: document.getElementById('mic'),
  generate: document.getElementById('generate'),
  progress: document.getElementById('progress'),
  step: {
    analyze: document.getElementById('step-analyze'),
    news: document.getElementById('step-news'),
    media: document.getElementById('step-media'),
  },
  nav: document.getElementById('nav'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  retell: document.getElementById('retell'),
  rescout: document.getElementById('rescout'),
  autoplay: document.getElementById('autoplay'),
  voice: document.getElementById('voice'),
  counter: document.getElementById('counter'),
  restart: document.getElementById('restart'),
};

// consistent SVG icon set on every control
ui.mic.innerHTML = ICONS.mic;
ui.prev.innerHTML = ICONS.prev;
ui.next.innerHTML = ICONS.next;
ui.retell.innerHTML = ICONS.dice;
ui.rescout.innerHTML = ICONS.globe;
ui.autoplay.innerHTML = ICONS.play;
ui.voice.innerHTML = ICONS.volume;
ui.restart.innerHTML = `${ICONS.restart}<span>New story</span>`;

const scene = new PanoramaScene();
scene.setPanorama('/media/equi_start.jpg');
const audio = new SceneAudio(scene.scene, scene.camera);
const ui3d = new UI3D(scene.scene, scene.camera, scene.renderer.domElement);
scene.onFrame = (dt) => ui3d.update(dt);

// The 3D text panel and gaze buttons exist for VR, where the DOM HUD is
// invisible. On desktop the HUD does the job, so the 3D UI stays hidden.
let inVR = false;
let storyMode = false;

function syncStoryUI() {
  ui3d.group.visible = storyMode && inVR;
}

scene.renderer.xr.addEventListener('sessionstart', () => {
  inVR = true;
  syncStoryUI();
});
scene.renderer.xr.addEventListener('sessionend', () => {
  inVR = false;
  syncStoryUI();
});

// --- Interview ---

let speech = null;
let liveText = ''; // latest voice text, interim results included

if (SpeechCapture.isSupported()) {
  speech = new SpeechCapture();
} else {
  ui.mic.classList.add('hidden');
  ui.speechWarn.classList.remove('hidden');
}

function currentTranscript() {
  return `${liveText} ${ui.typed.value}`.trim();
}

// Live profile checklist: re-analyze the transcript (all local) as it grows
// so the chips show what the system already understood and what's missing.
let chipTimer = null;

function setChip(chip, value) {
  chip.classList.toggle('chip--ok', Boolean(value));
  chip.textContent = value ? `${chip.dataset.label} · ${value}` : chip.dataset.label;
}

function scheduleChipUpdate() {
  clearTimeout(chipTimer);
  chipTimer = setTimeout(async () => {
    const text = currentTranscript();
    ui.generate.disabled = text.length === 0;
    if (!text) return;
    const profile = await analyze(text);
    setChip(ui.chip.name, profile.name);
    setChip(ui.chip.age, profile.age);
    setChip(ui.chip.country, profile.country?.name);
    setChip(ui.chip.about, profile.nouns.length ? `${profile.nouns.length} things` : null);
  }, 350);
}

ui.start.addEventListener('click', () => {
  ui.intro.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.question.textContent = QUESTIONS[0];
  // magic window on phones — Start is the user gesture iOS needs
  if (GyroControls.isCandidate() && !scene.gyro) {
    scene.gyro = new GyroControls(scene.camera, scene.renderer.domElement);
    scene.gyro.enable();
  }
});

if (speech) {
  speech.onPartial = (text) => {
    liveText = text;
    ui.transcript.textContent = text;
    scheduleChipUpdate();
  };
  speech.onFinal = (text) => {
    liveText = text;
    ui.transcript.textContent = text;
    scheduleChipUpdate();
  };
  speech.onError = (error) => {
    ui.mic.classList.remove('button--recording');
    ui.transcript.textContent =
      error === 'not-allowed'
        ? 'Microphone access was denied — you can type instead.'
        : `Speech recognition error: ${error}`;
  };
  ui.mic.addEventListener('click', () => {
    if (speech.listening) {
      speech.stop();
      ui.mic.classList.remove('button--recording');
    } else {
      speech.start();
      ui.mic.classList.add('button--recording');
    }
  });
}

ui.typed.addEventListener('input', scheduleChipUpdate);
ui.typed.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !ui.generate.disabled) ui.generate.click();
});

// --- Generation progress ---

const STEP_ORDER = ['analyze', 'news', 'media'];

function markStep(key) {
  for (const k of STEP_ORDER) {
    const step = ui.step[k];
    step.classList.toggle('step--active', k === key);
    if (STEP_ORDER.indexOf(k) < STEP_ORDER.indexOf(key)) {
      step.classList.add('step--done');
      step.classList.remove('step--active');
    }
  }
}

function resetSteps() {
  for (const k of STEP_ORDER) ui.step[k].classList.remove('step--active', 'step--done');
}

// --- Story playback ---

let scenes = [];
let storyTitle = '';
let current = -1; // -1 = title cover

// Narration (browser speech synthesis) + cinematic autoplay
const narrator = Narrator.isSupported() ? new Narrator() : null;
let autoplay = false;
let autoTimer = null;

function scheduleAdvance(delayMs) {
  clearTimeout(autoTimer);
  if (!autoplay) return;
  if (current >= scenes.length - 1) {
    setAutoplay(false); // the story is over
    return;
  }
  autoTimer = setTimeout(() => navigate(1), delayMs);
}

if (narrator) {
  narrator.onDone = () => scheduleAdvance(1500);
  ui.voice.addEventListener('click', () => {
    narrator.enabled = !narrator.enabled;
    ui.voice.innerHTML = narrator.enabled ? ICONS.volume : ICONS.volumeOff;
    if (!narrator.enabled) {
      narrator.stop();
      scheduleAdvance(6000); // keep autoplay moving without narration
    } else if (scenes.length && !ui.nav.classList.contains('hidden')) {
      narrator.speak(current === -1 ? storyTitle : scenes[current].text);
    }
  });
} else {
  ui.voice.classList.add('hidden');
}

function setAutoplay(on) {
  autoplay = on;
  ui.autoplay.innerHTML = on ? ICONS.pause : ICONS.play;
  clearTimeout(autoTimer);
  if (on) {
    if (narrator?.enabled) {
      // restart the current scene's narration so the chain begins cleanly
      narrator.speak(current === -1 ? storyTitle : scenes[current].text);
    } else {
      scheduleAdvance(6000);
    }
  }
}

ui.autoplay.addEventListener('click', () => setAutoplay(!autoplay));

// Arrow keys navigate the story
window.addEventListener('keydown', (event) => {
  if (event.target.tagName === 'INPUT' || ui.nav.classList.contains('hidden')) return;
  if (event.key === 'ArrowRight') navigate(1);
  else if (event.key === 'ArrowLeft') navigate(-1);
});

function fadeInSubtitle() {
  ui.question.style.animation = 'none';
  void ui.question.offsetHeight;
  ui.question.style.animation = '';
}

// The cover borrows the first scene's world, so the title floats
// over the story's own opening panorama.
function showCover() {
  current = -1;
  ui.hud.classList.add('hud--cover');
  ui.beat.textContent = 'A story woven from your words';
  ui.question.textContent = storyTitle;
  fadeInSubtitle();
  ui.counter.textContent = '';
  ui.prev.disabled = true;
  ui.next.disabled = false;
  ui.retell.disabled = true; // the cover has no beat to retell
  ui.rescout.disabled = true;
  scene.setPanorama(scenes[0].image);
  audio.play(scenes[0].sounds);
  ui3d.setStoryText(storyTitle, 'Your story');
  ui3d.setNav(false, true);
  clearTimeout(autoTimer);
  if (narrator?.enabled) narrator.speak(storyTitle);
  else scheduleAdvance(6000);
}

async function showScene(index) {
  current = index;
  const item = scenes[index];
  ui.hud.classList.remove('hud--cover');
  ui.question.textContent = '…';
  ui.counter.textContent = `${index + 1} / ${scenes.length}`;
  await item.ready;
  if (current !== index) return; // user already navigated elsewhere
  ui.beat.textContent = item.title;
  ui.question.textContent = item.text;
  fadeInSubtitle();
  scene.setPanorama(item.image);
  audio.play(item.sounds);
  ui.prev.disabled = false; // scene 0 goes back to the cover
  ui.next.disabled = index === scenes.length - 1;
  ui.retell.disabled = false;
  ui.rescout.disabled = false;
  ui3d.setStoryText(item.text, item.title);
  ui3d.setNav(true, index < scenes.length - 1);
  clearTimeout(autoTimer);
  if (narrator?.enabled) narrator.speak(item.text);
  else scheduleAdvance(6000);
  // warm the browser cache for the next panorama so navigation is instant
  scenes[index + 1]?.ready.then((next) => {
    if (next.image) new Image().src = next.image;
  });
}

function navigate(direction) {
  const target = current + direction;
  if (target < 0) showCover();
  else if (scenes[target]) showScene(target);
}

ui3d.onNavigate = navigate;

ui.generate.addEventListener('click', async () => {
  speech?.stop();
  ui.mic.classList.remove('button--recording');
  ui.generate.disabled = true;
  audio.resume(); // unlock the AudioContext while we have a user gesture

  ui.interview.classList.add('hidden');
  ui.chips.classList.add('hidden');
  ui.progress.classList.remove('hidden');
  ui.transcript.classList.add('hidden');

  const result = await generateStory(currentTranscript(), markStep).catch((err) => {
    console.error(err);
    return { missing: ['Something went wrong — please try again.'] };
  });

  if (result.missing) {
    // back to the interview, with the chips explaining what's missing
    ui.progress.classList.add('hidden');
    resetSteps();
    ui.interview.classList.remove('hidden');
    ui.chips.classList.remove('hidden');
    ui.transcript.classList.remove('hidden');
    ui.transcript.classList.add('hud__transcript--alert');
    ui.transcript.textContent = result.missing.join(' ');
    ui.generate.disabled = false;
    return;
  }

  scenes = result.scenes;
  storyTitle = result.title;

  // live counter on the media step while worlds resolve
  const mediaLabel = ui.step.media.textContent;
  let readyCount = 0;
  scenes.forEach((s) => s.ready.then(() => {
    readyCount += 1;
    if (!ui.progress.classList.contains('hidden')) {
      ui.step.media.textContent = `${mediaLabel} · ${readyCount}/${scenes.length}`;
    }
  }));

  await scenes[0].ready; // keep the progress steps up while the first world loads
  ui.progress.classList.add('hidden');
  ui.nav.classList.remove('hidden');
  ui.beat.classList.remove('hidden');
  ui.hud.classList.add('hud--story');
  storyMode = true;
  syncStoryUI();
  showCover();
});

ui.prev.addEventListener('click', () => navigate(-1));
ui.next.addEventListener('click', () => navigate(1));

// Remix: retell the scene with another template (same story ingredients)
ui.retell.addEventListener('click', () => {
  const item = scenes[current];
  if (!item?.retell) return;
  ui.question.textContent = item.retell();
  fadeInSubtitle();
  ui3d.setStoryText(item.text, item.title);
  clearTimeout(autoTimer);
  if (narrator?.enabled) narrator.speak(item.text);
});

// Remix: another world for the same words
ui.rescout.addEventListener('click', async () => {
  const item = scenes[current];
  if (!item?.rescout) return;
  ui.rescout.disabled = true;
  try {
    scene.setPanorama(await item.rescout());
  } finally {
    ui.rescout.disabled = current >= 0 ? false : true;
  }
});
ui.restart.addEventListener('click', () => location.reload());

// dev console handle
window.__app = { scene, ui3d, audio, get scenes() { return scenes; } };
