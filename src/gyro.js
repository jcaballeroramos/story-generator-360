import * as THREE from 'three';

// Magic-window controls: on phones, moving the device moves the view,
// no headset needed. Based on the classic three.js DeviceOrientationControls
// (removed from the examples), plus horizontal drag to adjust the heading.
const ZEE = new THREE.Vector3(0, 0, 1);
const EULER = new THREE.Euler();
const Q_SCREEN = new THREE.Quaternion();
const Q_WORLD = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // camera looks out the back of the device

export class GyroControls {
  // phones/tablets with an orientation sensor
  static isCandidate() {
    return typeof DeviceOrientationEvent !== 'undefined' &&
      matchMedia('(pointer: coarse)').matches;
  }

  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.active = false; // becomes true on the first real sensor event
    this.reading = null;
    this.alphaOffset = 0; // user-adjustable heading (drag)
    this.onOrientation = (event) => {
      if (event.alpha === null) return;
      this.reading = event;
      this.active = true;
    };
  }

  // Must be called from a user gesture — iOS requires an explicit permission.
  async enable() {
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      const answer = await DeviceOrientationEvent.requestPermission().catch(() => 'denied');
      if (answer !== 'granted') return false;
    }
    window.addEventListener('deviceorientation', this.onOrientation);

    // while the gyro drives the camera, a horizontal drag turns you around
    let lastX = null;
    this.domElement.addEventListener('pointerdown', (e) => { lastX = e.clientX; });
    this.domElement.addEventListener('pointermove', (e) => {
      if (lastX === null || !this.active) return;
      this.alphaOffset += (e.clientX - lastX) * 0.004;
      lastX = e.clientX;
    });
    this.domElement.addEventListener('pointerup', () => { lastX = null; });
    return true;
  }

  update() {
    if (!this.reading) return;
    const alpha = THREE.MathUtils.degToRad(this.reading.alpha) + this.alphaOffset;
    const beta = THREE.MathUtils.degToRad(this.reading.beta);
    const gamma = THREE.MathUtils.degToRad(this.reading.gamma);
    const orient = THREE.MathUtils.degToRad(screen.orientation?.angle ?? 0);

    EULER.set(beta, alpha, -gamma, 'YXZ'); // device frame → world frame
    this.camera.quaternion.setFromEuler(EULER);
    this.camera.quaternion.multiply(Q_WORLD);
    this.camera.quaternion.multiply(Q_SCREEN.setFromAxisAngle(ZEE, -orient));
  }
}
