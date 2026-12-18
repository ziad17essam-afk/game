// Enemy: "Rogue Merc" — human enemy with real guns.
// Visual: rigged Soldier.glb (three.js example asset) with animations; improved procedural
// fallback if the model can't load. Hit detection uses invisible proxy volumes so it stays
// accurate with skinned animation.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class Enemy {
  group = new THREE.Group();
  hitMeshes: THREE.Mesh[] = [];
  health = 100;
  dead = false;
  deadT = 0;
  anchor = new THREE.Vector3(0, 0, -3.6);
  t = Math.random() * 10;
  shootTimer = 2.4;
  onShoot: ((pos: THREE.Vector3) => void) | null = null;
  onDamage: (() => void) | null = null;
  onDeath: (() => void) | null = null;

  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private currentAction = '';

  constructor(scene: THREE.Scene) {
    // ---- invisible hit proxies (accurate regardless of animation) ----
    const proxyMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.0, 4, 10), proxyMat);
    body.position.y = 1.02;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), proxyMat);
    head.position.y = 1.72;
    head.userData.head = true;
    for (const m of [body, head]) {
      m.userData.enemy = this;
      this.group.add(m);
      this.hitMeshes.push(m);
    }

    // ---- visual model: rigged soldier (or procedural fallback) ----
    const fallback = this.buildProcedural();
    this.group.add(fallback);

    new GLTFLoader().load(
      'models/soldier.glb',
      (gltf) => {
        this.group.remove(fallback);
        const model = gltf.scene;
        model.rotation.y = Math.PI; // model faces -Z natively; group +Z faces the player
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if ((m as any).isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            m.frustumCulled = false;
          }
        });
        this.group.add(model);
        this.mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
        }
        this.play('idle');
      },
      undefined,
      () => { /* model failed to load — keep the procedural fallback */ }
    );

    this.group.position.copy(this.anchor);
    scene.add(this.group);
  }

  private play(name: string) {
    if (!this.mixer) return;
    const keys = Object.keys(this.actions);
    const key = keys.find((k) => k.includes(name));
    if (!key || this.currentAction === key) return;
    const next = this.actions[key];
    next.reset().fadeIn(0.18).play();
    if (this.currentAction) this.actions[this.currentAction].fadeOut(0.18);
    this.currentAction = key;
  }

  update(dt: number, playerPos: THREE.Vector3) {
    if (this.mixer) this.mixer.update(dt);

    if (this.dead) {
      this.deadT += dt;
      this.group.rotation.x = Math.min(Math.PI / 2, this.deadT * 2.2);
      return;
    }

    this.t += dt;
    const x = this.anchor.x + Math.sin(this.t * 0.55) * 3.1;
    const z = this.anchor.z + Math.cos(this.t * 0.4) * 1.1;
    this.group.position.set(x, 0, z);

    // face the player with YAW ONLY — lookAt() tilted the model into the ground at close range
    this.group.rotation.y = Math.atan2(playerPos.x - x, playerPos.z - z);

    // keep some distance so close fights don't clip through the player
    const dx = playerPos.x - x;
    const dz = playerPos.z - z;
    const d = Math.hypot(dx, dz);
    if (d < 3.4 && d > 0.01) {
      const push = Math.min((3.4 - d) * 2.2, 4) * dt;
      this.group.position.x -= (dx / d) * push;
      this.group.position.z -= (dz / d) * push;
      this.group.position.x = Math.max(-8.8, Math.min(8.8, this.group.position.x));
      this.group.position.z = Math.max(-5.8, Math.min(5.8, this.group.position.z));
    }

    this.shootTimer -= dt;
    if (this.shootTimer <= 0) {
      this.shootTimer = 1.7 + Math.random() * 1.4;
      const muzzle = new THREE.Vector3(0.25, 1.3, 0.55);
      this.group.localToWorld(muzzle);
      if (this.onShoot) this.onShoot(muzzle);
    }
  }

  takeDamage(n: number) {
    if (this.dead) return;
    this.health -= n;
    // red flash on hit
    this.group.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat && mat.emissive) {
        mat.emissive.setHex(0x7a1410);
        mat.emissiveIntensity = 0.9;
      }
    });
    window.setTimeout(() => {
      this.group.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (mat && mat.emissive) mat.emissiveIntensity = 0;
      });
    }, 90);
    if (this.onDamage) this.onDamage();
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
      this.deadT = 0;
      this.play('idle');
      if (this.onDeath) this.onDeath();
    }
  }

  respawn() {
    this.health = 100;
    this.dead = false;
    this.deadT = 0;
    this.group.rotation.set(0, 0, 0);
    this.group.position.copy(this.anchor);
    this.group.visible = true;
    this.shootTimer = 2.2;
    this.play('idle');
  }

  // Improved procedural humanoid — only used if the rigged model fails to load.
  private buildProcedural(): THREE.Group {
    const g = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.8, metalness: 0.12 });
    const vest = new THREE.MeshStandardMaterial({ color: 0x333c4c, roughness: 0.62, metalness: 0.22 });
    const gear = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.45, metalness: 0.5 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.72 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.55 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.castShadow = true;
      g.add(m);
    };

    // legs, boots, knee pads
    add(new THREE.CapsuleGeometry(0.115, 0.36, 5, 10), suit, -0.14, 0.52, 0);
    add(new THREE.CapsuleGeometry(0.115, 0.36, 5, 10), suit, 0.14, 0.52, 0);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.28), gear, -0.14, 0.09, 0.05);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.28), gear, 0.14, 0.09, 0.05);
    add(new THREE.BoxGeometry(0.17, 0.13, 0.16), gear, -0.14, 0.62, 0.06, -0.15);
    add(new THREE.BoxGeometry(0.17, 0.13, 0.16), gear, 0.14, 0.62, 0.06, -0.15);

    // hips, torso, vest
    add(new THREE.CapsuleGeometry(0.2, 0.12, 5, 12), suit, 0, 0.95, 0);
    add(new THREE.CapsuleGeometry(0.245, 0.42, 6, 14), vest, 0, 1.24, 0);
    add(new THREE.BoxGeometry(0.13, 0.11, 0.06), gear, -0.11, 1.2, 0.235);
    add(new THREE.BoxGeometry(0.13, 0.11, 0.06), gear, 0.03, 1.2, 0.235);
    add(new THREE.BoxGeometry(0.13, 0.11, 0.06), gear, 0.16, 1.2, 0.225);

    // shoulders + arms holding a rifle
    add(new THREE.SphereGeometry(0.115, 12, 10), vest, -0.31, 1.42, 0.03);
    add(new THREE.SphereGeometry(0.115, 12, 10), vest, 0.31, 1.42, 0.03);
    add(new THREE.CapsuleGeometry(0.085, 0.26, 5, 10), suit, -0.34, 1.22, 0.2, 1.15);
    add(new THREE.CapsuleGeometry(0.085, 0.26, 5, 10), suit, 0.34, 1.22, 0.2, 1.15);
    add(new THREE.BoxGeometry(0.09, 0.09, 0.12), gear, -0.22, 1.16, 0.42, 1.0);
    add(new THREE.BoxGeometry(0.09, 0.09, 0.12), gear, 0.16, 1.12, 0.5, 1.0);
    add(new THREE.CylinderGeometry(0.098, 0.098, 0.09, 10), accent, -0.345, 1.32, 0.24, 1.15);

    // rifle
    add(new THREE.BoxGeometry(0.05, 0.075, 0.5), gear, 0, 1.22, 0.5, -0.06);
    add(new THREE.BoxGeometry(0.045, 0.06, 0.16), gear, 0, 1.23, 0.32, -0.06);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), gear, 0, 1.245, 0.72, Math.PI / 2 - 0.06);
    add(new THREE.BoxGeometry(0.04, 0.12, 0.07), gear, 0, 1.13, 0.42, 0.15);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), gear, 0, 1.3, 0.44, Math.PI / 2 - 0.06);

    // neck, head, balaclava, helmet
    add(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 10), skin, 0, 1.56, 0);
    add(new THREE.SphereGeometry(0.155, 16, 14), skin, 0, 1.7, 0);
    add(new THREE.BoxGeometry(0.17, 0.12, 0.13), gear, 0, 1.635, 0.085);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), gear);
    helmet.position.set(0, 1.73, -0.01);
    helmet.rotation.x = -0.1;
    helmet.castShadow = true;
    g.add(helmet);
    add(new THREE.BoxGeometry(0.215, 0.05, 0.025), gear, 0, 1.715, 0.15);
    add(new THREE.BoxGeometry(0.06, 0.05, 0.05), gear, 0, 1.815, 0.13);
    add(new THREE.BoxGeometry(0.31, 0.055, 0.06), accent, 0, 1.77, -0.02, -0.18);

    return g;
  }
}
