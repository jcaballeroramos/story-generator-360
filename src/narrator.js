// Reads each scene aloud with the browser's built-in speech synthesis —
// the modern, key-free replacement for the legacy read.js (responsiveVoice).
export class Narrator {
  static isSupported() {
    return 'speechSynthesis' in window;
  }

  constructor() {
    this.enabled = true;
    this.onDone = null; // fires when an utterance finishes naturally
    this.voice = null;
    this.utterance = null;
    const pickVoice = () => {
      const voices = speechSynthesis.getVoices();
      this.voice =
        voices.find((v) => v.name === 'Google UK English Female') ??
        voices.find((v) => v.lang?.startsWith('en-GB')) ??
        voices.find((v) => v.lang?.startsWith('en')) ??
        null;
    };
    pickVoice();
    speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
    // a page unload mid-sentence leaves some browsers speaking into the void
    window.addEventListener('beforeunload', () => this.stop());
  }

  speak(text) {
    this.stop();
    if (!this.enabled) return;
    const utterance = new SpeechSynthesisUtterance(text);
    if (this.voice) utterance.voice = this.voice;
    utterance.rate = 0.95;
    utterance.onend = () => {
      if (this.utterance === utterance) this.onDone?.();
    };
    this.utterance = utterance; // keep a reference — Chrome GCs it otherwise
    speechSynthesis.speak(utterance);
  }

  stop() {
    this.utterance = null;
    speechSynthesis.cancel();
  }
}
