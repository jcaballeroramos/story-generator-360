import { CONFIG } from './config.js';

// Ambient audio for the current scene. Simple looped stereo for now;
// Phase 4 upgrades this to THREE.PositionalAudio around the viewer.
export class SceneAudio {
  constructor() {
    this.playing = [];
  }

  play(urls) {
    this.stop();
    this.playing = urls.map((url) => {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = CONFIG.AUDIO_VOLUME;
      audio.play().catch(() => {}); // autoplay may need a user gesture first
      return audio;
    });
  }

  stop() {
    for (const audio of this.playing) {
      audio.pause();
      audio.removeAttribute('src');
    }
    this.playing = [];
  }
}
