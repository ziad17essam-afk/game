// Game: wires everything together and runs the loop.
// Rendering: PBR + IBL environment lighting + GTAO + bloom + SMAA + ACES tone mapping.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildRoom, type RoomData } from './room';
import { Player } from './player';
import { Enemy } from './enemy';
import { Weapon } from './weapon';
import { AudioManager } from './audio';
import { UI } from './ui';

const PLAYER_LINES = [
  { id: 'player-1', text: 'I got you!' },
  { id: 'player-2', text: 'Target down.' },
  { id: 'player-3', text: 'Stay down.' },
];
const ENEMY_LINES = [
  { id: 'enemy-1', text: 'I will not die today!' },
  { id: 'enemy-2', text: 'Is that all you got?' },
  { id: 'enemy-3', text: "You'll have to try harder!" },
];

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  room: RoomData;
  player: Player;
  enemy: Enemy;
  weapon: Weapon;
  audio = new AudioManager();
  ui = new UI();
  clock = new THREE.Clock();
  started = false;
  deadT = -1;
  composer: EffectComposer | null = null;
  private lastPlayerLine = -10;
  private lastEnemyLine = -10;
  private rayEnemy = new THREE.Raycaster();
  private enemyTracers: { m: THREE.Mesh; life: number }[] = [];
  private enemyFx: { m: THREE.Mesh; v: THREE.Vector3; life: number; static: boolean }[] = [];

  constructor() {
    const canvas = document.getElementById('c') as HTMLCanvasElement;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 120);
    this.scene.add(this.camera);

    this.room = buildRoom(this.scene);
    this.player = new Player(this.camera, this.room.colliders, canvas);
    this.enemy = new Enemy(this.scene);
    this.weapon = new Weapon(this.camera, this.scene);

    // ---- IBL environment lighting: makes every PBR material read as real ----
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      (this.scene as any).environmentIntensity = 0.45;
      pmrem.dispose();
    } catch { /* older browsers: plain lighting only */ }

    // ---- post-processing (desktop; skipped on phones for performance) ----
    const isTouch = 'ontouchstart' in window;
    if (!isTouch) {
      try {
        const w = window.innerWidth, h = window.innerHeight;
        const composer = new EffectComposer(this.renderer);
        composer.setPixelRatio(this.renderer.getPixelRatio());
        composer.addPass(new RenderPass(this.scene, this.camera));
        try {
          const gtao = new (GTAOPass as any)(this.scene, this.camera, w, h);
          composer.addPass(gtao);
        } catch { /* skip ambient occlusion */ }
        try {
          composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.55, 0.88));
        } catch { /* skip bloom */ }
        composer.addPass(new OutputPass());
        try {
          composer.addPass(new (SMAAPass as any)(w, h));
        } catch { /* skip SMAA */ }
        this.composer = composer;
      } catch {
        this.composer = null;
      }
    }

    // ---- event wiring ----
    this.weapon.onShoot = () => this.audio.shoot();

    this.enemy.onShoot = (pos) => this.enemyShoot(pos);

    this.enemy.onDamage = () => {
      this.audio.hit();
      this.ui.hitmarker();
      this.ui.setEnemyHealth(this.enemy.health);
      const now = this.clock.elapsedTime;
      if (now - this.lastPlayerLine > 4) {
        this.lastPlayerLine = now;
        const l = PLAYER_LINES[Math.floor(Math.random() * PLAYER_LINES.length)];
        this.audio.speak(l.id);
        this.ui.showSubtitle('PLAYER', l.text, 'p');
      }
    };

    this.enemy.onDeath = () => {
      this.ui.setEnemyHealth(0);
      this.ui.showSubtitle('PLAYER', 'Target down.', 'p');
      this.audio.speak('player-2');
      const e = ENEMY_LINES[Math.floor(Math.random() * ENEMY_LINES.length)];
      window.setTimeout(() => {
        this.audio.speak(e.id, 0.5);
        this.ui.showSubtitle('MERC', e.text, 'e');
      }, 350);
      window.setTimeout(() => {
        this.enemy.respawn();
        this.ui.setEnemyHealth(100);
      }, 3200);
    };

    this.player.onDamage = () => {
      this.audio.hurt();
      this.ui.damageFlash();
      this.ui.setHealth(this.player.health);
      const now = this.clock.elapsedTime;
      if (now - this.lastEnemyLine > 4) {
        this.lastEnemyLine = now;
        const l = ENEMY_LINES[Math.floor(Math.random() * ENEMY_LINES.length)];
        this.audio.speak(l.id);
        this.ui.showSubtitle('MERC', l.text, 'e');
      }
    };

    this.player.onDeath = () => {
      this.deadT = 0;
      this.ui.setHealth(0);
      this.ui.showSubtitle('SYSTEM', 'You were eliminated — respawning...', 's');
    };

    // ---- start / pointer lock ----
    const overlay = document.getElementById('start-overlay') as HTMLElement;
    if (isTouch) document.body.classList.add('touch');

    const start = () => {
      if (this.started) return;
      this.started = true;
      this.audio.unlock();
      overlay.style.display = 'none';
      if (!isTouch) {
        try { canvas.requestPointerLock(); } catch { /* ignore */ }
      }
    };
    overlay.addEventListener('click', start);
    overlay.addEventListener('touchstart', (e) => { e.preventDefault(); start(); }, { passive: false });
    canvas.addEventListener('click', () => {
      if (this.started && !isTouch && document.pointerLockElement !== canvas) {
        try { canvas.requestPointerLock(); } catch { /* ignore */ }
      }
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) this.composer.setSize(w, h);
    });

    this.clock.start();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---- enemy hitscan fire: instant bullet with tracer + wall impacts (no projectiles) ----
  private enemyShoot(pos: THREE.Vector3) {
    this.audio.enemyShoot();

    const fl = new THREE.PointLight(0xffc98a, 16, 5, 2);
    fl.position.copy(pos);
    this.scene.add(fl);
    window.setTimeout(() => this.scene.remove(fl), 70);

    const target = this.camera.position.clone();
    const dir = target.sub(pos).normalize();
    // combat spread — close range lands often, long range misses
    dir.x += (Math.random() - 0.5) * 0.075;
    dir.y += (Math.random() - 0.5) * 0.06;
    dir.z += (Math.random() - 0.5) * 0.075;
    dir.normalize();

    this.rayEnemy.set(pos.clone(), dir);
    this.rayEnemy.far = 80;
    const hits = this.rayEnemy.intersectObjects(this.room.worldMeshes, false);
    const end = hits.length ? hits[0].point.clone() : pos.clone().addScaledVector(dir, 70);

    // does the bullet line pass close to the camera, with nothing blocking?
    const toCam = this.camera.position.clone().sub(pos);
    const along = toCam.dot(dir);
    const closest = pos.clone().addScaledVector(dir, Math.max(0, along));
    const missBy = closest.distanceTo(this.camera.position);
    const blocked = hits.length > 0 && hits[0].distance < along - 0.2;
    const hitPlayer = !blocked && missBy < 0.6 && this.deadT < 0;

    this.spawnTracer(pos, end);

    if (hitPlayer) {
      this.player.takeDamage(7 + Math.random() * 4);
      this.spawnImpact(this.camera.position.clone().addScaledVector(dir, -0.35), dir.clone().negate(), true);
    } else if (hits.length) {
      const n = hits[0].face
        ? hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      this.spawnImpact(hits[0].point, n, false);
    }
  }

  private spawnTracer(a: THREE.Vector3, b: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd9a2, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 5), mat);
    const dir = b.clone().sub(a);
    const len = dir.length();
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.scene.add(m);
    this.enemyTracers.push({ m, life: 0.07 });
    if (this.enemyTracers.length > 10) {
      const old = this.enemyTracers.shift()!;
      this.scene.remove(old.m);
    }
  }

  private spawnImpact(point: THREE.Vector3, normal: THREE.Vector3, isPlayer: boolean) {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.02, 0.02),
        new THREE.MeshBasicMaterial({ color: isPlayer ? 0xff5030 : 0xffcf8a, transparent: true, opacity: 0.95 })
      );
      m.position.copy(point).addScaledVector(normal, 0.02);
      const v = normal.clone().multiplyScalar(2 + Math.random() * 3);
      v.x += (Math.random() - 0.5) * 3;
      v.y += Math.random() * 2.5;
      v.z += (Math.random() - 0.5) * 3;
      this.scene.add(m);
      this.enemyFx.push({ m, v, life: 0.3 + Math.random() * 0.2, static: false });
    }
    const decal = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 10),
      new THREE.MeshBasicMaterial({ color: 0x14161a, transparent: true, opacity: 0.5, depthWrite: false })
    );
    decal.position.copy(point).addScaledVector(normal, 0.012);
    decal.lookAt(point.clone().add(normal));
    this.scene.add(decal);
    this.enemyFx.push({ m: decal, v: new THREE.Vector3(), life: 6, static: true });
  }

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.started) {
      if (this.deadT < 0) {
        this.player.update(dt);

        if (this.player.reloadRequested) {
          this.weapon.startReload();
          this.audio.reload();
          this.player.reloadRequested = false;
        }
        if (this.player.firing) {
          this.weapon.fire(this.camera, this.room.worldMeshes, this.enemy.dead ? null : this.enemy);
        }
      } else {
        this.deadT += dt;
        if (this.deadT > 2.4) {
          this.deadT = -1;
          this.player.respawn();
          this.ui.setHealth(100);
        }
      }

      this.enemy.update(dt, this.camera.position);
      this.weapon.update(dt);

      // enemy bullet tracers + impact fx
      for (let i = this.enemyTracers.length - 1; i >= 0; i--) {
        const t = this.enemyTracers[i];
        t.life -= dt;
        (t.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / 0.07) * 0.85;
        if (t.life <= 0) {
          this.scene.remove(t.m);
          this.enemyTracers.splice(i, 1);
        }
      }
      for (let i = this.enemyFx.length - 1; i >= 0; i--) {
        const f = this.enemyFx[i];
        if (!f.static) {
          f.v.y -= 9 * dt;
          f.m.position.addScaledVector(f.v, dt);
          f.life -= dt;
          (f.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, f.life * 2.5);
        } else {
          f.life -= dt;
          if (f.life < 1.5) {
            (f.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (f.life / 1.5) * 0.5);
          }
        }
        if (f.life <= 0) {
          this.scene.remove(f.m);
          this.enemyFx.splice(i, 1);
        }
      }

      this.ui.setAmmo(this.weapon.ammo, this.weapon.reloading);
    }

    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}
