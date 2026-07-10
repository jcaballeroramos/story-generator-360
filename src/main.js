import { CONFIG, QUESTIONS } from './config.js';
import { PanoramaScene } from './scene.js';
import { SpeechCapture } from './speech.js';

const ui = {
  intro: document.getElementById('intro'),
  start: document.getElementById('start'),
  speechWarn: document.getElementById('speech-warn'),
  hud: document.getElementById('hud'),
  question: document.getElementById('question'),
  transcript: document.getElementById('transcript'),
  mic: document.getElementById('mic'),
  generate: document.getElementById('generate'),
};

const scene = new PanoramaScene();
scene.setPanorama(CONFIG.INTRO_PANORAMA);

let speech = null;
if (SpeechCapture.isSupported()) {
  speech = new SpeechCapture();
} else {
  ui.speechWarn.classList.remove('hidden');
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
    ui.generate.disabled = text.trim().length === 0;
  };

  speech.onError = (error) => {
    ui.mic.classList.remove('button--recording');
    ui.transcript.textContent =
      error === 'not-allowed'
        ? 'Microphone access was denied — allow it and try again.'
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

ui.generate.addEventListener('click', () => {
  // Phase 2: text analysis (compromise) → grammar → media queries → scenes.
  console.log('Transcript ready for the story pipeline:', speech?.transcript);
});
