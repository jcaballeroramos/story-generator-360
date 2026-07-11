import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { CONFIG } from './config.js';
import { pick } from './data/storyElements.js';

// Owns the Three.js renderer, camera and the 360° sky sphere.
// Replaces the old A-Frame <a-sky> + <a-animation> setup.
export class PanoramaScene {
  constructor(container = document.body) {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      CONFIG.SKY_RADIUS * 2,
    );
    this.camera.position.set(0, 0, 0.01);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.xr.enabled = true;
    container.appendChild(this.renderer.domElement);
    // Only offer the VR button where an immersive session is actually
    // possible (phone + cardboard, headset) — no "VR NOT SUPPORTED" noise.
    navigator.xr?.isSessionSupported('immersive-vr').then((supported) => {
      if (supported) container.appendChild(VRButton.createButton(this.renderer));
    }).catch(() => {});

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = -0.35; // drag the world, not the camera
    this.controls.enableDamping = true; // gentle inertia when looking around
    this.controls.dampingFactor = 0.08;

    // Sky: two concentric inside-out spheres so scene changes crossfade —
    // the old panorama stays on the back sphere while the new one fades in
    // on the front sphere (no dip to black).
    this.skyBack = this.makeSkySphere(CONFIG.SKY_RADIUS, -2);
    this.skyFront = this.makeSkySphere(CONFIG.SKY_RADIUS - 5, -1);

    // The camera must be in the scene graph so its children render
    // (gaze cursor, audio listener).
    this.scene.add(this.camera);

    this.textureLoader = new THREE.TextureLoader();
    this.fade = null; // active fade-in, advanced in the render loop
    this.onFrame = null; // per-frame hook (dt in ms), used by UI3D
    this.gyro = null; // magic-window controls, attached on phones (main.js)
    this.lastTime = 0;

    window.addEventListener('resize', () => this.onResize());
    this.renderer.setAnimationLoop((time) => this.render(time));
  }

  makeSkySphere(radius, renderOrder) {
    const geometry = new THREE.SphereGeometry(radius, 60, 40);
    geometry.scale(-1, 1, 1);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
    );
    mesh.renderOrder = renderOrder; // skies always paint before everything
    mesh.visible = false;
    this.scene.add(mesh);
    return mesh;
  }

  async loadTexture(url) {
    const texture = await this.textureLoader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    // sharper panorama at glancing angles (sphere poles, horizon)
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  // Crossfade to a new panorama: the current texture moves to the back
  // sphere at full opacity, the new one fades in on the front sphere.
  async setPanorama(url) {
    let texture;
    try {
      texture = await this.loadTexture(url);
    } catch {
      try {
        texture = await this.loadTexture(pick(CONFIG.FALLBACK_PANORAMAS));
      } catch {
        return; // keep whatever is on screen
      }
    }
    const front = this.skyFront.material;
    const back = this.skyBack.material;
    if (front.map) {
      back.map?.dispose();
      back.map = front.map;
      back.opacity = 1;
      back.needsUpdate = true;
      this.skyBack.visible = true;
    }
    front.map = texture;
    front.opacity = 0;
    front.needsUpdate = true;
    this.skyFront.visible = true;
    this.fade = { start: performance.now(), duration: CONFIG.FADE_SECONDS * 1000 };
  }

  render(time) {
    const dt = this.lastTime ? time - this.lastTime : 16;
    this.lastTime = time;
    if (this.fade) {
      const t = (time - this.fade.start) / this.fade.duration;
      this.skyFront.material.opacity = Math.min(t, 1);
      if (t >= 1) this.fade = null;
    }
    this.onFrame?.(dt);
    if (this.gyro?.active) {
      // the sensor owns the camera; orbit controls would fight it
      this.controls.enabled = false;
      this.gyro.update();
    } else {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
