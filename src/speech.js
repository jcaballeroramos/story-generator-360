import { CONFIG } from './config.js';

// Wrapper around the Web Speech API. Replaces the global-variable state
// machine in legacy/speechrecogn.js with a small event-driven class.
//
//   const speech = new SpeechCapture();
//   speech.onPartial = (text) => { ... };  // live transcript while talking
//   speech.onFinal = (text) => { ... };    // accumulated transcript on stop
//   speech.start(); speech.stop();
export class SpeechCapture {
  static isSupported() {
    return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
  }

  constructor() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.lang = CONFIG.SPEECH_LANG;
    this.recognition.maxAlternatives = 1;

    this.listening = false; // user intent: keep capturing until stop()
    this.transcript = ''; // accumulated final text across restarts
    this.sessionFinal = '';
    this.onPartial = null;
    this.onFinal = null;
    this.onError = null;

    this.recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) this.sessionFinal += chunk;
        else interim += chunk;
      }
      this.onPartial?.(`${this.transcript} ${this.sessionFinal} ${interim}`.trim());
    };

    // Chrome ends recognition after each pause; restart while still listening.
    this.recognition.onend = () => {
      this.transcript = `${this.transcript} ${this.sessionFinal}`.trim();
      this.sessionFinal = '';
      if (this.listening) {
        try {
          this.recognition.start();
        } catch {
          // already restarting — the next onend will pick it up
        }
      } else if (this.transcript) {
        this.onFinal?.(this.transcript);
      }
    };

    this.recognition.onerror = (event) => {
      // harmless: silence (onend restarts) and our own stop() calls
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      this.listening = false;
      this.onError?.(event.error);
    };
  }

  start() {
    if (this.listening) return;
    this.listening = true;
    this.sessionFinal = '';
    try {
      this.recognition.start();
    } catch {
      // an ending session is still closing; onend will restart it
    }
  }

  stop() {
    this.listening = false;
    this.recognition.stop();
  }

  reset() {
    this.transcript = '';
    this.sessionFinal = '';
  }
}
