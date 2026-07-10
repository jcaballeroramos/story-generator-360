import * as THREE from 'three';
import { CONFIG } from './config.js';

// Positional audio around the viewer, like the legacy a-sound circle
// (createArraySounds): each scene's sounds sit evenly spaced on a circle
// of radius AUDIO_RADIUS, so turning your head changes what you hear.
// If a buffer can't be loaded (CORS, decode error), that sound falls back
// to plain looped stereo instead of failing silently.
export class SceneAudio {
  constructor(scene, camera) {
    this.scene = scene;
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.loader = new THREE.AudioLoader();
    this.holders = [];
    this.fallbacks = [];
    this.generation = 0; // ignore loads that finish after a scene change
  }

  // Browsers keep the AudioContext suspended until a user gesture.
  resume() {
    if (this.listener.context.state === 'suspended') {
      this.listener.context.resume();
    }
  }

  play(urls) {
    this.stop();
    const generation = ++this.generation;
    urls.forEach((url, i) => {
      const angle = (i / urls.length) * Math.PI * 2;
      const holder = new THREE.Object3D();
      holder.position.set(
        Math.cos(angle) * CONFIG.AUDIO_RADIUS,
        0,
        Math.sin(angle) * CONFIG.AUDIO_RADIUS,
      );
      const sound = new THREE.PositionalAudio(this.listener);
      sound.setLoop(true);
      sound.setRefDistance(CONFIG.AUDIO_REF_DISTANCE);
      sound.setVolume(CONFIG.AUDIO_VOLUME);
      holder.add(sound);
      this.scene.add(holder);
      this.holders.push(holder);

      this.loader.load(
        url,
        (buffer) => {
          if (generation !== this.generation) return;
          sound.setBuffer(buffer);
          // fade in so scene changes blend instead of cutting
          sound.setVolume(0);
          sound.play();
          const gain = sound.gain.gain;
          const now = this.listener.context.currentTime;
          gain.setValueAtTime(0, now);
          gain.linearRampToValueAtTime(CONFIG.AUDIO_VOLUME, now + 1.5);
        },
        undefined,
        () => {
          if (generation !== this.generation) return;
          console.warn('Positional audio failed, falling back to stereo:', url);
          const audio = new Audio(url);
          audio.loop = true;
          audio.volume = CONFIG.AUDIO_VOLUME;
          audio.play().catch(() => {});
          this.fallbacks.push(audio);
        },
      );
    });
  }

  stop() {
    const now = this.listener.context.currentTime;
    for (const holder of this.holders) {
      const sound = holder.children[0];
      if (sound?.isPlaying) {
        // fade out, then release
        const gain = sound.gain.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0.0001, now + 0.7);
        setTimeout(() => {
          if (sound.isPlaying) sound.stop();
          this.scene.remove(holder);
        }, 800);
      } else {
        this.scene.remove(holder);
      }
    }
    for (const audio of this.fallbacks) {
      audio.pause();
      audio.removeAttribute('src');
    }
    this.holders = [];
    this.fallbacks = [];
  }
}
