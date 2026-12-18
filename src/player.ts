// FPS player: keyboard+mouse (pointer lock), touch (joystick + look drag + fire button), gamepad.
import * as THREE from 'three';

export class Player {
  camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = 0;
  health = 100;
  keys: Record<string, boolean> = {};
  mouseFire = false;
  touchFire = false;
  gamepadFire = false;
  touchMove = new THREE.Vector2();
  reloadRequested = false;
  colliders: THREE.Box3[] = [];
  sensitivity = 0.0023;
  bob = 0;
  onDamage: (() => void) | null = null;
  onDeath: (() => void) | null = null;
  private joyId = -1;
  private joyOrigin = { x: 0, y: 0 };
  private lookIds = new Map<number, { x: number; y: number }>();
  private prevButtons: boolean[] = [];

  constructor(camera: THREE.PerspectiveCamera, colliders: THREE.Box3[], canvas: HTMLCanvasElement) {
    this.camera = camera;
    this.colliders = colliders;
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.65, 4.6);

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyR') this.reloadRequested = true;
    });
    window.addEventListener('keyup', (e) => (this.keys[e.code] = false));

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) {
        this.yaw -= e.movementX * this.sensitivity;
        this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * this.sensitivity));
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouseFire = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
    });

    // ---- touch ----
    const joy = document.getElementById('joy') as HTMLElement;
    const knob = document.getElementById('joy-knob') as HTMLElement;
    const fireBtn = document.getElementById('fire-btn') as HTMLElement;

    fireBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.touchFire = true;
    }, { passive: false });
    fireBtn.addEventListener('touchend', () => (this.touchFire = false));

    canvas.addEventListener('touchstart', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < window.innerWidth * 0.45 && this.joyId === -1) {
          this.joyId = t.identifier;
          this.joyOrigin = { x: t.clientX, y: t.clientY };
          joy.style.left = t.clientX + 'px';
          joy.style.top = t.clientY + 'px';
          knob.style.transform = 'translate(-50%,-50%)';
        } else {
          this.lookIds.set(t.identifier, { x: t.clientX, y: t.clientY });
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.joyId) {
          const dx = t.clientX - this.joyOrigin.x;
          const dy = t.clientY - this.joyOrigin.y;
          const max = 55;
          const len = Math.hypot(dx, dy) || 1;
          const cl = Math.min(len, max);
          knob.style.transform = `translate(calc(-50% + ${(dx / len) * cl}px), calc(-50% + ${(dy / len) * cl}px))`;
          this.touchMove.set((dx / len) * (cl / max), (dy / len) * (cl / max));
        } else {
          const prev = this.lookIds.get(t.identifier);
          if (prev) {
            this.yaw -= (t.clientX - prev.x) * this.sensitivity * 1.7;
            this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - (t.clientY - prev.y) * this.sensitivity * 1.7));
            this.lookIds.set(t.identifier, { x: t.clientX, y: t.clientY });
          }
        }
      }
    }, { passive: true });

    const endTouch = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.joyId) {
          this.joyId = -1;
          this.touchMove.set(0, 0);
          knob.style.transform = 'translate(-50%,-50%)';
        }
        this.lookIds.delete(t.identifier);
      }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  get firing() {
    return this.mouseFire || this.touchFire || this.gamepadFire;
  }

  respawn() {
    this.health = 100;
    this.camera.position.set(0, 1.65, 4.6);
    this.yaw = 0;
    this.pitch = 0;
  }

  takeDamage(n: number) {
    if (this.health <= 0) return;
    this.health = Math.max(0, this.health - n);
    if (this.onDamage) this.onDamage();
    if (this.health <= 0 && this.onDeath) this.onDeath();
  }

  update(dt: number) {
    // ---- gamepad ----
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gpX = 0, gpY = 0;
    for (const gp of pads) {
      if (!gp) continue;
      const dz = (v: number) => (Math.abs(v) > 0.18 ? v : 0);
      gpX += dz(gp.axes[0] || 0);
      gpY += dz(gp.axes[1] || 0);
      this.yaw -= dz(gp.axes[2] || 0) * 2.3 * dt; // right stick: push right = look right (matches mouse)
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dz(gp.axes[3] || 0) * 2.0 * dt));
      const rt = gp.buttons[7] && (gp.buttons[7].pressed || gp.buttons[7].value > 0.4);
      this.gamepadFire = !!rt;
      const rb = gp.buttons[5] && gp.buttons[5].pressed;
      if (rb && !this.prevButtons[5]) this.reloadRequested = true;
      this.prevButtons[5] = !!rb;
      break;
    }

    // ---- movement ----
    const f = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) - this.touchMove.y - gpY;
    const s = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMove.x + gpX;
    const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
    const speed = (sprint ? 6.4 : 4.3) * dt;

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dx = (-sin * f + cos * s) * speed;
    const dz = (-cos * f - sin * s) * speed;

    const p = this.camera.position;
    const r = 0.36;
    const blocked = (x: number, z: number) => {
      for (const b of this.colliders) {
        if (x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r) return true;
      }
      return false;
    };
    const nx = p.x + dx;
    if (!blocked(nx, p.z)) p.x = nx;
    const nz = p.z + dz;
    if (!blocked(p.x, nz)) p.z = nz;
    p.x = Math.max(-9.2, Math.min(9.2, p.x));
    p.z = Math.max(-6.2, Math.min(6.2, p.z));

    // head bob
    const moving = Math.abs(f) + Math.abs(s) > 0.1;
    if (moving) this.bob += dt * (sprint ? 11 : 8);
    p.y = 1.65 + Math.sin(this.bob) * (moving ? 0.028 : 0.006);

    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}
