// Game: wires everything together and runs the loop.
import * as THREE from 'three';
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
  projectiles: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  started = false;
  deadT = -1;
  private lastPlayerLine = -10;
  private lastEnemyLine = -10;

  constructor() {
    const canvas = document.getElementById('c') as HTMLCanvasElement;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 120);
    this.scene.add(this.camera);

    this.room = buildRoom(this.scene);
    this.player = new Player(this.camera, this.room.colliders, canvas);
    this.enemy = new Enemy(this.scene);
    this.weapon = new Weapon(this.camera, this.scene);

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
        if (this.audio.speak(l.id)) this.ui.showSubtitle('PLAYER', l.text, 'p');
        else this.ui.showSubtitle('PLAYER', l.text, 'p');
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
    const isTouch = 'ontouchstart' in window;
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
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.clock.start();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private enemyShoot(pos: THREE.Vector3) {
    this.audio.enemyShoot();
    const target = this.camera.position.clone();
    target.x += (Math.random() - 0.5) * 1.2;
    target.y += (Math.random() - 0.5) * 0.7;
    target.z += (Math.random() - 0.5) * 1.2;
    const v = target.sub(pos).normalize().multiplyScalar(21);
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb45c })
    );
    m.position.copy(pos);
    this.scene.add(m);
    this.projectiles.push({ m, v, life: 3 });

    const fl = new THREE.PointLight(0xffb45c, 14, 5, 2);
    fl.position.copy(pos);
    this.scene.add(fl);
    window.setTimeout(() => this.scene.remove(fl), 70);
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

      // enemy projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.m.position.addScaledVector(p.v, dt);
        p.life -= dt;
        const hitPlayer = p.m.position.distanceTo(this.camera.position) < 0.55;
        if (hitPlayer && this.deadT < 0) {
          this.player.takeDamage(8);
          this.scene.remove(p.m);
          this.projectiles.splice(i, 1);
        } else if (p.life <= 0) {
          this.scene.remove(p.m);
          this.projectiles.splice(i, 1);
        }
      }

      this.ui.setAmmo(this.weapon.ammo, this.weapon.reloading);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
