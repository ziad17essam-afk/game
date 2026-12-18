// The test room: a detailed industrial room to show off the stylized semi-realistic look.
import * as THREE from 'three';
import * as TEX from './textures';

export interface RoomData {
  colliders: THREE.Box3[];
  worldMeshes: THREE.Mesh[];
}

export function buildRoom(scene: THREE.Scene): RoomData {
  const colliders: THREE.Box3[] = [];
  const worldMeshes: THREE.Mesh[] = [];
  const W = 20, D = 14, H = 4.2;

  const add = (m: THREE.Mesh, solid = true) => {
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); worldMeshes.push(m);
    if (solid) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  // ---- floor / ceiling ----
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      map: TEX.floorTiles(6), normalMap: TEX.floorNormal(6), normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.92, metalness: 0.06, color: 0xb8bec7,
    })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor); worldMeshes.push(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H;
  scene.add(ceil); worldMeshes.push(ceil);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0x2c313a, roughness: 0.75, metalness: 0.35 });
  for (let i = -2; i <= 2; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.24, 0.36), beamMat);
    beam.position.set(0, H - 0.13, i * 3);
    beam.castShadow = true;
    scene.add(beam);
  }

  // ---- walls + baseboards ----
  const wallMat = new THREE.MeshStandardMaterial({
    map: TEX.concrete(2), normalMap: TEX.concreteNormal(2), normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.95, metalness: 0.03, color: 0x9aa2ac,
  });
  const wall = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.32), wallMat);
    m.position.set(x, y, z); m.rotation.y = ry;
    return add(m, false);
  };
  wall(W, H, 0, H / 2, -D / 2, 0);
  wall(W, H, 0, H / 2, D / 2, 0);
  wall(D, H, -W / 2, H / 2, 0, Math.PI / 2);
  wall(D, H, W / 2, H / 2, 0, Math.PI / 2);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x272c33, roughness: 0.6, metalness: 0.35 });
  const trim = (len: number, x: number, z: number, ry: number) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.07), trimMat);
    t.position.set(x, 0.1, z); t.rotation.y = ry;
    t.receiveShadow = true; scene.add(t);
  };
  trim(W, 0, -D / 2 + 0.19, 0); trim(W, 0, D / 2 - 0.19, 0);
  trim(D, -W / 2 + 0.19, 0, Math.PI / 2); trim(D, W / 2 - 0.19, 0, Math.PI / 2);

  // hazard stripe on floor near back wall
  const hazard = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.55, 0.55),
    new THREE.MeshStandardMaterial({ map: TEX.hazard(2), roughness: 0.7 })
  );
  hazard.rotation.x = -Math.PI / 2; hazard.position.set(0, 0.012, -D / 2 + 1.0);
  hazard.receiveShadow = true; scene.add(hazard);

  // ---- columns ----
  const colMat = new THREE.MeshStandardMaterial({
    map: TEX.concrete(1, '#6c727c', '#525862'), normalMap: TEX.concreteNormal(1), normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.9,
  });
  for (const x of [-6.5, 6.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, H, 0.85), colMat);
    col.position.set(x, H / 2, -1.2);
    add(col);
  }

  // ---- crates (some stacked) ----
  const crateMat = new THREE.MeshStandardMaterial({ map: TEX.crateWood(1), roughness: 0.85 });
  const crates: [number, number, number, number][] = [
    [-7.6, -4.4, 1.25, 0.2], [-6.3, -4.8, 1.1, -0.35], [-7.0, -4.55, 1.05, 0.55],
    [7.4, -4.2, 1.3, -0.15], [6.1, -4.7, 1.05, 0.4], [7.05, -3.05, 1.0, 0.1],
    [-8.2, 2.2, 1.15, 0.3], [8.2, 2.6, 1.2, -0.25],
  ];
  for (const [x, z, s, ry] of crates) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    m.position.set(x, s / 2, z); m.rotation.y = ry;
    add(m);
  }

  // ---- barrels with rings ----
  const barrelGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.16, 22);
  const ringGeo = new THREE.TorusGeometry(0.435, 0.035, 8, 22);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.5, metalness: 0.7 });
  const barrels: [number, number, number][] = [
    [-3.2, -5.3, 0x8c2f24], [-2.3, -5.5, 0x8c2f24], [3.4, -5.2, 0x2c4a6e], [4.2, -5.5, 0x2c4a6e], [-8.6, 4.6, 0x8c2f24],
  ];
  for (const [x, z, col] of barrels) {
    const mat = new THREE.MeshStandardMaterial({ map: TEX.brushedMetal(1), color: col, roughness: 0.55, metalness: 0.6 });
    const b = new THREE.Mesh(barrelGeo, mat);
    b.position.set(x, 0.58, z);
    add(b);
    for (const dy of [0.36, -0.36]) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.58 + dy, z);
      scene.add(ring);
    }
  }

  // ---- pipes along back wall ----
  const pipeMat = new THREE.MeshStandardMaterial({ map: TEX.brushedMetal(2), color: 0x6d757f, roughness: 0.45, metalness: 0.85 });
  for (const y of [2.55, 2.95]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W - 1.2, 12), pipeMat);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(0, y, -D / 2 + 0.42);
    pipe.castShadow = true; scene.add(pipe);
    for (const x of [-6, 0, 6]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), pipeMat);
      fl.rotation.z = Math.PI / 2; fl.position.set(x, y, -D / 2 + 0.42);
      scene.add(fl);
    }
  }
  for (const x of [-8.4, 8.4]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, H, 12), pipeMat);
    pipe.position.set(x, H / 2, -D / 2 + 0.42);
    pipe.castShadow = true; scene.add(pipe);
  }

  // ---- desk with glowing monitors ----
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.35 });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 1.05), deskMat);
  deskTop.position.set(7.6, 0.8, -5.4);
  add(deskTop);
  for (const [lx, lz] of [[6.5, -5.8], [8.7, -5.8], [6.5, -5.0], [8.7, -5.0]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), deskMat);
    leg.position.set(lx, 0.4, lz);
    scene.add(leg);
  }
  const screenTex = TEX.screenMap();
  for (let i = 0; i < 3; i++) {
    const sx = 6.9 + i * 0.72;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 10), deskMat);
    stand.position.set(sx, 0.93, -5.55); scene.add(stand);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.045), new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.4, metalness: 0.6 }));
    frame.position.set(sx, 1.25, -5.58); frame.rotation.y = (i - 1) * -0.35;
    scene.add(frame);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0a0e14, map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.15 })
    );
    screen.position.copy(frame.position); screen.rotation.copy(frame.rotation);
    screen.translateZ(0.028);
    scene.add(screen);
  }

  // ---- doorway + exit sign ----
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 2.2), trimMat);
  doorFrame.position.set(-W / 2 + 0.16, 1.3, 3.2);
  add(doorFrame, false);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 2.35, 1.75),
    new THREE.MeshStandardMaterial({ map: TEX.brushedMetal(1), color: 0x4a525c, roughness: 0.5, metalness: 0.7 })
  );
  door.position.set(-W / 2 + 0.42, 1.18, 2.45); door.rotation.y = 0.55;
  add(door, true);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.22, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x08120a, emissive: 0x22ff66, emissiveIntensity: 2 })
  );
  exitSign.position.set(-W / 2 + 0.2, 2.75, 3.2);
  scene.add(exitSign);

  // ---- lighting ----
  scene.add(new THREE.HemisphereLight(0x2c3542, 0x121418, 0.45));

  const sun = new THREE.DirectionalLight(0xffe8c8, 1.15);
  sun.position.set(6, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  sun.shadow.camera.far = 40; sun.shadow.bias = -0.0006;
  scene.add(sun);

  const panelMat = new THREE.MeshStandardMaterial({ color: 0xfff3dd, emissive: 0xffe2b0, emissiveIntensity: 2.4 });
  for (const [x, z] of [[-4.5, -2.5], [4.5, -2.5], [-4.5, 2.5], [4.5, 2.5]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.55), panelMat);
    panel.position.set(x, H - 0.06, z);
    scene.add(panel);
    const lamp = new THREE.PointLight(0xffd9a8, 26, 15, 2);
    lamp.position.set(x, H - 0.45, z);
    scene.add(lamp);
  }
  const fill1 = new THREE.PointLight(0x86a8ff, 9, 16, 2);
  fill1.position.set(-8, 3, 5.5); scene.add(fill1);
  const fill2 = new THREE.PointLight(0xff9a5c, 7, 14, 2);
  fill2.position.set(8, 2.4, -5.5); scene.add(fill2);

  scene.fog = new THREE.FogExp2(0x0c1016, 0.016);
  scene.background = new THREE.Color(0x0c1016);

  return { colliders, worldMeshes };
}
