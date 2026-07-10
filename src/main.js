import { QUESTIONS } from './config.js';
import { PanoramaScene } from './scene.js';
import { SpeechCapture } from './speech.js';
import { SceneAudio } from './audio.js';
import { UI3D } from './ui3d.js';
import { generateStory } from './story.js';

const ui = {
  intro: document.getElementById('intro'),
  start: document.getElementById('start'),
  speechWarn: document.getElementById('speech-warn'),
  hud: document.getElementById('hud'),
  question: document.getElementById('question'),
  transcript: document.getElementById('transcript'),
  typed: document.getElementById('typed'),
  interview: document.getElementById('interview'),
  mic: document.getElementById('mic'),
  generate: document.getElementById('generate'),
  nav: document.getElementById('nav'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  restart: document.getElementById('restart'),
};

const scene = new PanoramaScene();
scene.setPanorama('/media/equi_start.jpg');
const audio = new SceneAudio(scene.scene, scene.camera);
const ui3d = new UI3D(scene.scene, scene.camera, scene.renderer.domElement);
scene.onFrame = (dt) => ui3d.update(dt);

// --- Interview ---

let speech = null;
if (SpeechCapture.isSupported()) {
  speech = new SpeechCapture();
} else {
  ui.mic.classList.add('hidden');
  ui.speechWarn.classList.remove('hidden');
}

function currentTranscript() {
  return `${speech?.transcript ?? ''} ${ui.typed.value}`.trim();
}

function refreshGenerate() {
  ui.generate.disabled = currentTranscript().length === 0;
}

ui.start.addEventListener('click', () => {
  ui.intro.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.question.textContent = QUESTIONS[0];
});

if (speech) {
  speech.onPartial = (text) => {
    ui.transcript.textContent = text;
  };
  speech.onFinal = (text) => {
    ui.transcript.textContent = text;
    refreshGenerate();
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

ui.typed.addEventListener('input', refreshGenerate);

// --- Story playback ---

let scenes = [];
let current = 0;

async function showScene(index) {
  current = index;
  const item = scenes[index];
  ui.question.textContent = '…';
  await item.ready;
  if (current !== index) return; // user already navigated elsewhere
  ui.question.textContent = item.text;
  scene.setPanorama(item.image);
  audio.play(item.sounds);
  ui.prev.disabled = index === 0;
  ui.next.disabled = index === scenes.length - 1;
  ui3d.group.visible = true;
  ui3d.setStoryText(item.text);
  ui3d.setNav(index > 0, index < scenes.length - 1);
}

ui3d.onNavigate = (direction) => {
  const target = current + direction;
  if (scenes[target]) showScene(target);
};

ui.generate.addEventListener('click', async () => {
  speech?.stop();
  ui.mic.classList.remove('button--recording');
  ui.generate.disabled = true;
  audio.resume(); // unlock the AudioContext while we have a user gesture

  const result = await generateStory(currentTranscript(), (status) => {
    ui.transcript.textContent = status;
  }).catch((err) => {
    console.error(err);
    return { missing: ['Something went wrong — please try again.'] };
  });

  if (result.missing) {
    ui.transcript.classList.add('hud__transcript--alert');
    ui.transcript.textContent = result.missing.join(' ');
    ui.generate.disabled = false;
    return;
  }

  ui.transcript.classList.remove('hud__transcript--alert');
  scenes = result.scenes;
  ui.interview.classList.add('hidden');
  ui.transcript.classList.add('hidden');
  ui.nav.classList.remove('hidden');
  showScene(0);
});

ui.prev.addEventListener('click', () => showScene(current - 1));
ui.next.addEventListener('click', () => showScene(current + 1));
ui.restart.addEventListener('click', () => location.reload());
