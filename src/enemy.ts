// Enemy: "Rogue Merc" — a human enemy with real guns. Strafes, shoots, dies, respawns.
import * as THREE from 'three';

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

  constructor(scene: THREE.Scene) {
    const suit = new THREE.MeshStandardMaterial({ color: 0x232a36, roughness: 0.82, metalness: 0.12 });
    const vest = new THREE.MeshStandardMaterial({ color: 0x323b4b, roughness: 0.68, metalness: 0.22 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.75 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.35, metalness: 0.75 });

    const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.castShadow = true;
      this.group.add(m);
      this.hitMeshes.push(m);
      return m;
    };

    // body (built facing +Z, so the front details sit at +z)
    part(new THREE.CapsuleGeometry(0.24, 0.5, 6, 14), vest, 0, 1.22, 0);        // torso + vest
    part(new THREE.CapsuleGeometry(0.19, 0.16, 5, 12), suit, 0, 0.92, 0);        // hips
    part(new THREE.SphereGeometry(0.155, 16, 14), skin, 0, 1.68, 0);             // head
    const helmet = part(new THREE.SphereGeometry(0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), dark, 0, 1.71, 0);
    helmet.rotation.x = -0.12;
    part(new THREE.BoxGeometry(0.21, 0.055, 0.02), dark, 0, 1.685, 0.145);       // visor
    part(new THREE.BoxGeometry(0.3, 0.06, 0.05), accent, 0, 1.72, 0.12);         // helmet stripe
    // legs
    part(new THREE.CapsuleGeometry(0.105, 0.42, 5, 10), suit, -0.13, 0.5, 0);
    part(new THREE.CapsuleGeometry(0.105, 0.42, 5, 10), suit, 0.13, 0.5, 0);
    // arms angled forward as if holding a rifle
    part(new THREE.CapsuleGeometry(0.085, 0.3, 5, 10), suit, -0.32, 1.32, 0.16, 1.05);
    part(new THREE.CapsuleGeometry(0.085, 0.3, 5, 10), suit, 0.32, 1.32, 0.16, 1.05);
    // red armband
    part(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 10), accent, -0.32, 1.42, 0.28, 1.05);
    // simple rifle in hands
    const rifle = part(new THREE.BoxGeometry(0.055, 0.09, 0.62), dark, 0.06, 1.28, 0.42, -0.08);
    rifle.rotation.y = -0.12;
    part(new THREE.BoxGeometry(0.05, 0.14, 0.09), dark, 0.06, 1.18, 0.3, -0.08);

    for (const m of this.hitMeshes) m.userData.enemy = this;
    this.group.position.copy(this.anchor);
    scene.add(this.group);
  }

  update(dt: number, playerPos: THREE.Vector3) {
    if (this.dead) {
      this.deadT += dt;
      this.group.rotation.x = Math.min(Math.PI / 2, this.deadT * 2.2);
      return;
    }
    this.t += dt;
    const x = this.anchor.x + Math.sin(this.t * 0.55) * 3.1;
    const z = this.anchor.z + Math.cos(this.t * 0.4) * 1.1;
    this.group.position.set(x, 0, z);
    this.group.lookAt(playerPos.x, 0.9, playerPos.z);

    this.shootTimer -= dt;
    if (this.shootTimer <= 0) {
      this.shootTimer = 1.7 + Math.random() * 1.4;
      const muzzle = new THREE.Vector3(0.06, 1.3, 0.75);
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
  }
}
