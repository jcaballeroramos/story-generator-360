import * as THREE from 'three';
import { CONFIG } from './config.js';

const ORANGE = '#E94E1B';

// In-scene UI, visible inside VR where the DOM HUD isn't: the orange story
// text plane (legacy planetext) and +/− navigation buttons (legacy
// nextseq/prevseq) triggered by mouse click or by gazing for FUSE_MS
// (legacy cursor fuse). Set `onNavigate(direction)` to receive events.
export class UI3D {
  constructor(scene, camera, domElement) {
    this.camera = camera;
    this.onNavigate = null;
    this.raycaster = new THREE.Raycaster();
    this.fuseMs = 0;
    this.gazeTarget = null;

    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    // Story text: canvas-textured plane
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = 1024;
    this.textCanvas.height = 256;
    this.textTexture = new THREE.CanvasTexture(this.textCanvas);
    const textPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.6),
      new THREE.MeshBasicMaterial({ map: this.textTexture, transparent: true }),
    );
    textPlane.position.set(0, 0.85, -CONFIG.UI_DISTANCE);
    this.group.add(textPlane);

    this.nextButton = this.makeButton('+', 1);
    this.nextButton.position.set(0.5, 0.3, -CONFIG.UI_DISTANCE);
    this.prevButton = this.makeButton('−', -1);
    this.prevButton.position.set(-0.5, 0.3, -CONFIG.UI_DISTANCE);

    // Gaze cursor: small ring fixed at the center of the view that grows
    // while it "fuses" over a button. Parented to the camera.
    this.cursor = new THREE.Mesh(
      new THREE.RingGeometry(0.006, 0.01, 32),
      new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0 }),
    );
    this.cursor.position.set(0, 0, -1);
    camera.add(this.cursor);

    // Desktop: a click (not an orbit drag) on a button navigates
    let downAt = null;
    domElement.addEventListener('pointerdown', (e) => {
      downAt = [e.clientX, e.clientY];
    });
    domElement.addEventListener('pointerup', (e) => {
      if (!downAt) return;
      const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
      downAt = null;
      if (moved < 6) this.clickAt(e.clientX, e.clientY);
    });
  }

  makeButton(label, direction) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fillStyle = ORANGE;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '80px Helvetica';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 70);
    const button = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 32),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
        opacity: 0.75,
      }),
    );
    button.userData.direction = direction;
    this.group.add(button);
    return button;
  }

  setStoryText(text) {
    const ctx = this.textCanvas.getContext('2d');
    const { width, height } = this.textCanvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = ORANGE;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = '34px Helvetica';
    ctx.textAlign = 'center';

    // simple word wrap
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > width - 80 && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
    const lineHeight = 44;
    const y0 = height / 2 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((l, i) => ctx.fillText(l, width / 2, y0 + i * lineHeight + 12));
    this.textTexture.needsUpdate = true;
  }

  setNav(canPrev, canNext) {
    this.prevButton.visible = canPrev;
    this.nextButton.visible = canNext;
  }

  visibleButtons() {
    return [this.prevButton, this.nextButton].filter((b) => b.visible && this.group.visible);
  }

  clickAt(clientX, clientY) {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.visibleButtons())[0];
    if (hit) this.onNavigate?.(hit.object.userData.direction);
  }

  // Called every frame: gaze-fuse on whatever button is at the view center.
  update(deltaMs) {
    const buttons = this.visibleButtons();
    if (!buttons.length) {
      this.cursor.material.opacity = 0;
      this.gazeTarget = null;
      return;
    }
    this.cursor.material.opacity = 0.9;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hit = this.raycaster.intersectObjects(buttons)[0]?.object ?? null;

    if (hit !== this.gazeTarget) {
      this.gazeTarget = hit;
      this.fuseMs = 0;
    } else if (hit) {
      this.fuseMs += deltaMs;
      if (this.fuseMs >= CONFIG.FUSE_MS) {
        this.fuseMs = 0;
        this.gazeTarget = null;
        this.onNavigate?.(hit.userData.direction);
      }
    }
    const progress = hit ? Math.min(this.fuseMs / CONFIG.FUSE_MS, 1) : 0;
    this.cursor.scale.setScalar(1 + progress * 1.5);
  }
}
