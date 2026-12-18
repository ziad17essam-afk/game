// Weapon: first-person rifle with raycast shooting, tracers, muzzle flash, impact sparks, recoil, reload.
import * as THREE from 'three';
import * as TEX from './textures';
import type { Enemy } from './enemy';

export class Weapon {
  group = new THREE.Group();
  ammo = 30;
  magSize = 30;
  cooldown = 0;
  fireRate = 0.115;
  reloading = false;
  reloadT = 0;
  recoil = 0;
  onShoot: (() => void) | null = null;

  private scene: THREE.Scene;
  private ray = new THREE.Raycaster();
  private tracers: { m: THREE.Mesh; life: number }[] = [];
  private sparks: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private decals: { m: THREE.Mesh; life: number }[] = [];
  private flash: THREE.Sprite;
  private flashLight: THREE.PointLight;
  private flashT = 0;
  private basePos = new THREE.Vector3(0.26, -0.235, -0.5);

  constructor(camera: THREE.Camera, scene: THREE.Scene) {
    this.scene = scene;

    const gunTex = TEX.gunMetal(1);
    const gunNrm = TEX.gunNormal(1);
    const gm = new THREE.MeshStandardMaterial({
      map: gunTex, normalMap: gunNrm, normalScale: new THREE.Vector2(0.6, 0.6),
      color: 0x9099a3, roughness: 0.36, metalness: 0.82,
    });
    const poly = new THREE.MeshStandardMaterial({ map: TEX.polymer(1), color: 0x8f959d, roughness: 0.72, metalness: 0.18 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, metalness: 0.75 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1a2633, roughness: 0.12, metalness: 0.9, emissive: 0x224466, emissiveIntensity: 0.35 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      this.group.add(m);
    };

    // receiver
    add(new THREE.BoxGeometry(0.07, 0.085, 0.3), gm, 0, 0.008, -0.06);
    add(new THREE.BoxGeometry(0.062, 0.075, 0.22), gm, 0, -0.052, -0.02);
    // handguard + top rail with slots
    add(new THREE.BoxGeometry(0.068, 0.078, 0.3), poly, 0, 0.012, -0.34);
    add(new THREE.BoxGeometry(0.028, 0.018, 0.52), dark, 0, 0.062, -0.12);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.03, 0.006, 0.012), dark, 0, 0.072, -0.3 + i * 0.09);
    // barrel + muzzle brake
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 12), dark, 0, 0.012, -0.62, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.026, 0.026, 0.075, 12), gm, 0, 0.012, -0.795, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), dark, 0, 0.012, -0.775, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), dark, 0, 0.012, -0.818, Math.PI / 2);
    // iron sights + red-dot optic
    add(new THREE.BoxGeometry(0.03, 0.02, 0.05), dark, 0, 0.055, -0.55);
    add(new THREE.BoxGeometry(0.014, 0.035, 0.02), dark, 0, 0.082, -0.55);
    add(new THREE.BoxGeometry(0.035, 0.03, 0.07), dark, 0, 0.062, -0.16);
    add(new THREE.BoxGeometry(0.05, 0.055, 0.11), gm, 0, 0.1, -0.16);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), glass, 0, 0.1, -0.216, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), glass, 0, 0.1, -0.104, Math.PI / 2);
    // charging handle + ejection port
    add(new THREE.BoxGeometry(0.05, 0.016, 0.03), dark, 0, 0.045, 0.09);
    add(new THREE.BoxGeometry(0.004, 0.038, 0.075), dark, 0.0365, 0.012, -0.06);
    // magazine + grip + trigger
    add(new THREE.BoxGeometry(0.048, 0.17, 0.082), poly, 0, -0.145, -0.04, 0.18);
    add(new THREE.BoxGeometry(0.052, 0.02, 0.09), dark, 0, -0.228, -0.062, 0.18);
    add(new THREE.BoxGeometry(0.05, 0.135, 0.062), poly, 0, -0.115, 0.12, -0.3);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 6, 14, Math.PI), dark);
    guard.position.set(0, -0.082, 0.05);
    guard.rotation.set(Math.PI / 2, 0, Math.PI);
    this.group.add(guard);
    add(new THREE.BoxGeometry(0.008, 0.03, 0.012), dark, 0, -0.095, 0.055, 0.2);
    // stock
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 12), dark, 0, 0.005, 0.24, Math.PI / 2);
    add(new THREE.BoxGeometry(0.058, 0.105, 0.16), poly, 0, -0.015, 0.35);
    add(new THREE.BoxGeometry(0.06, 0.115, 0.022), dark, 0, -0.015, 0.435);
    add(new THREE.BoxGeometry(0.05, 0.03, 0.12), poly, 0, 0.045, 0.34);
    // vertical foregrip
    add(new THREE.CylinderGeometry(0.02, 0.022, 0.11, 12), poly, 0, -0.055, -0.38);

    // gloved arms + sleeves so the player character is visible in first person
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.85 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.65, metalness: 0.12 });
    const limb = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, mat: THREE.Material) => {
      const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
      const dir = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, dir.length(), 4, 10), mat);
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.group.add(m);
    };
    // left arm reaching to the handguard
    limb(-0.015, -0.02, -0.33, -0.33, -0.35, -0.02, 0.052, sleeve);
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.11), glove);
    lHand.position.set(-0.012, -0.018, -0.33);
    lHand.rotation.x = 0.15;
    this.group.add(lHand);
    // right arm reaching to the grip
    limb(0.032, -0.115, 0.135, 0.3, -0.38, 0.32, 0.055, sleeve);
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.115), glove);
    rHand.position.set(0.032, -0.115, 0.135);
    rHand.rotation.x = -0.28;
    this.group.add(rHand);
    // unit patch on the left sleeve
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.06), new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6 }));
    patch.position.set(-0.2, -0.22, -0.12);
    this.group.add(patch);

    this.group.position.copy(this.basePos);
    this.group.rotation.y = -0.045;
    camera.add(this.group);

    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX.radialSprite(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.flash.scale.setScalar(0.35);
    this.flash.position.set(0, 0.012, -0.84);
    this.flash.visible = false;
    this.group.add(this.flash);

    this.flashLight = new THREE.PointLight(0xffc477, 0, 6, 2);
    this.flashLight.position.copy(this.flash.position);
    this.group.add(this.flashLight);
  }

  startReload() {
    if (!this.reloading && this.ammo < this.magSize) {
      this.reloading = true;
      this.reloadT = 0;
    }
  }

  fire(camera: THREE.Camera, worldMeshes: THREE.Mesh[], enemy: Enemy | null) {
    if (this.reloading || this.cooldown > 0) return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }
    this.ammo--;
    this.cooldown = this.fireRate;
    this.recoil = 1;
    this.flashT = 0.06;
    this.flash.visible = true;
    this.flashLight.intensity = 26;
    if (this.onShoot) this.onShoot();

    this.ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    this.ray.far = 90;
    const targets = enemy ? worldMeshes.concat(enemy.hitMeshes) : worldMeshes;
    const hits = this.ray.intersectObjects(targets, false);

    const muzzle = this.group.localToWorld(new THREE.Vector3(0, 0.012, -0.84));
    const end = hits.length ? hits[0].point.clone() : this.ray.ray.at(45, new THREE.Vector3());
    this.spawnTracer(muzzle, end);

    if (hits.length) {
      const h = hits[0];
      const normal = h.face
        ? h.face.normal.clone().transformDirection(h.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      const isEnemy = !!(h.object.userData && h.object.userData.enemy);
      this.spawnImpact(h.point, normal, isEnemy);
      if (isEnemy && enemy) {
        const head = !!(h.object.userData && h.object.userData.head);
        enemy.takeDamage((head ? 52 : 26) + Math.random() * 8);
      }
    }
  }

  private spawnTracer(a: THREE.Vector3, b: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd9a2, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 5), mat);
    const dir = b.clone().sub(a);
    const len = dir.length();
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.scene.add(m);
    this.tracers.push({ m, life: 0.07 });
    if (this.tracers.length > 12) {
      const old = this.tracers.shift()!;
      this.scene.remove(old.m);
    }
  }

  private spawnImpact(point: THREE.Vector3, normal: THREE.Vector3, isEnemy: boolean) {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.02, 0.02),
        new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff6a4a : 0xffcf8a, transparent: true, opacity: 0.95 })
      );
      m.position.copy(point).addScaledVector(normal, 0.02);
      const v = normal.clone().multiplyScalar(2 + Math.random() * 3);
      v.x += (Math.random() - 0.5) * 3;
      v.y += Math.random() * 2.5;
      v.z += (Math.random() - 0.5) * 3;
      this.scene.add(m);
      this.sparks.push({ m, v, life: 0.3 + Math.random() * 0.2 });
    }
    const decal = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 10),
      new THREE.MeshBasicMaterial({ color: 0x14161a, transparent: true, opacity: 0.55, depthWrite: false })
    );
    decal.position.copy(point).addScaledVector(normal, 0.012);
    decal.lookAt(point.clone().add(normal));
    this.scene.add(decal);
    this.decals.push({ m: decal, life: 7 });
  }

  update(dt: number) {
    if (this.cooldown > 0) this.cooldown -= dt;

    if (this.reloading) {
      this.reloadT += dt;
      const p = Math.min(1, this.reloadT / 1.35);
      this.group.position.y = this.basePos.y - Math.sin(p * Math.PI) * 0.12;
      this.group.rotation.x = Math.sin(p * Math.PI) * 0.35;
      if (p >= 1) {
        this.reloading = false;
        this.ammo = this.magSize;
        this.group.position.y = this.basePos.y;
        this.group.rotation.x = 0;
      }
    } else {
      // recoil recovery
      this.recoil = Math.max(0, this.recoil - dt * 6);
      this.group.position.z = this.basePos.z + this.recoil * 0.05;
      this.group.rotation.x = -this.recoil * 0.055;
    }

    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) {
        this.flash.visible = false;
        this.flashLight.intensity = 0;
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      (t.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / 0.07) * 0.9;
      if (t.life <= 0) {
        this.scene.remove(t.m);
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.v.y -= 9 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.life -= dt;
      (s.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life * 2.5);
      if (s.life <= 0) {
        this.scene.remove(s.m);
        this.sparks.splice(i, 1);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life < 1.5) {
        (d.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (d.life / 1.5) * 0.55);
      }
      if (d.life <= 0) {
        this.scene.remove(d.m);
        this.decals.splice(i, 1);
      }
    }
  }
}
