// Procedural canvas textures — no external asset downloads needed.
import * as THREE from 'three';

function ctx2d(size: number) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return { c, x: c.getContext('2d') as CanvasRenderingContext2D };
}

function noise(x: CanvasRenderingContext2D, size: number, alpha: number, n: number) {
  for (let i = 0; i < n; i++) {
    const v = 110 + Math.random() * 130;
    x.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    x.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
}

function finish(c: HTMLCanvasElement, rep: number) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}

export function concrete(rep = 2, base = '#7d838d', shade = '#5f656e') {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = base; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 46; i++) {
    x.fillStyle = Math.random() > 0.5 ? shade : base;
    x.globalAlpha = 0.12 + Math.random() * 0.25;
    x.beginPath(); x.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 42, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 10; i++) {
    x.fillStyle = 'rgba(40,44,52,0.10)';
    x.fillRect(Math.random() * s, 0, 2 + Math.random() * 12, s);
  }
  noise(x, s, 0.10, 2000);
  return finish(c, rep);
}

export function floorTiles(rep = 5) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#3c4149'; x.fillRect(0, 0, s, s);
  x.strokeStyle = '#23272d'; x.lineWidth = 6;
  for (let i = 0; i <= 2; i++) {
    x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, s);
    x.moveTo(0, i * 128); x.lineTo(s, i * 128); x.stroke();
  }
  for (let i = 0; i < 30; i++) {
    x.fillStyle = 'rgba(150,158,168,0.08)';
    x.fillRect(Math.random() * s, Math.random() * s, 20 + Math.random() * 60, 10 + Math.random() * 40);
  }
  noise(x, s, 0.12, 2600);
  return finish(c, rep);
}

export function brushedMetal(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#8b929c'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 220; i++) {
    x.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
    x.fillRect(0, Math.random() * s, s, 1 + Math.random() * 2);
    x.fillStyle = `rgba(20,24,30,${Math.random() * 0.10})`;
    x.fillRect(0, Math.random() * s, s, 1 + Math.random() * 2);
  }
  noise(x, s, 0.06, 900);
  return finish(c, rep);
}

export function crateWood(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#7a6a4c'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 22; i++) {
    x.fillStyle = `rgba(90,74,48,${0.25 + Math.random() * 0.3})`;
    x.fillRect(0, i * 12, s, 6);
  }
  x.strokeStyle = '#4c402c'; x.lineWidth = 14; x.strokeRect(7, 7, s - 14, s - 14);
  x.strokeStyle = 'rgba(60,50,32,0.8)'; x.lineWidth = 8;
  x.beginPath(); x.moveTo(8, 8); x.lineTo(s - 8, s - 8); x.moveTo(s - 8, 8); x.lineTo(8, s - 8); x.stroke();
  noise(x, s, 0.12, 1600);
  return finish(c, rep);
}

export function hazard(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#d9a72c'; x.fillRect(0, 0, s, s);
  x.fillStyle = '#22242a';
  for (let i = -2; i < 8; i++) {
    x.save(); x.translate(i * 64, 0); x.rotate(0.5);
    x.fillRect(0, -40, 32, 340); x.restore();
  }
  noise(x, s, 0.14, 1200);
  return finish(c, rep);
}

export function screenMap() {
  const s = 128; const { c, x } = ctx2d(s);
  x.fillStyle = '#0a1420'; x.fillRect(0, 0, s, s);
  x.fillStyle = '#37d6ff';
  for (let i = 0; i < 7; i++) x.fillRect(12, 14 + i * 16, 20 + Math.random() * 80, 6);
  x.fillStyle = '#ffb347'; x.fillRect(12, 112, 50, 6);
  return finish(c, 1);
}

export function radialSprite() {
  const s = 128; const { c, x } = ctx2d(s);
  const g = x.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,220,150,0.8)');
  g.addColorStop(1, 'rgba(255,180,80,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- normal maps (generated from height fields via a Sobel filter) ----

function normalFromHeight(h: HTMLCanvasElement, strength: number, rep: number) {
  const s = h.width;
  const hs = (h.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, s, s).data;
  const out = document.createElement('canvas');
  out.width = out.height = s;
  const octx = out.getContext('2d') as CanvasRenderingContext2D;
  const img = octx.createImageData(s, s);
  const at = (x: number, y: number) => hs[((((y % s) + s) % s) * s + (((x % s) + s) % s)) * 4] / 255;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * s + x) * 4;
      img.data[i] = (dx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}

export function concreteNormal(rep = 2) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) {
    const v = 90 + Math.random() * 120;
    x.fillStyle = `rgba(${v},${v},${v},${0.2 + Math.random() * 0.3})`;
    x.beginPath(); x.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 34, 0, 7); x.fill();
  }
  noise(x, s, 0.25, 2600);
  return normalFromHeight(c, 1.4, rep);
}

export function floorNormal(rep = 5) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, s, s);
  x.strokeStyle = '#303030'; x.lineWidth = 7;
  for (let i = 0; i <= 2; i++) {
    x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, s);
    x.moveTo(0, i * 128); x.lineTo(s, i * 128); x.stroke();
  }
  noise(x, s, 0.3, 3200);
  return normalFromHeight(c, 1.1, rep);
}

export function gunMetal(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#2b2e33'; x.fillRect(0, 0, s, s);
  // micro scratches
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = `rgba(${Math.random() > 0.5 ? '160,165,175' : '18,20,24'},${0.08 + Math.random() * 0.15})`;
    x.lineWidth = 0.6 + Math.random();
    x.beginPath();
    const x0 = Math.random() * s, y0 = Math.random() * s, a = Math.random() * Math.PI;
    x.moveTo(x0, y0);
    x.lineTo(x0 + Math.cos(a) * (8 + Math.random() * 42), y0 + Math.sin(a) * (8 + Math.random() * 42));
    x.stroke();
  }
  noise(x, s, 0.07, 1200);
  return finish(c, rep);
}

export function gunNormal(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) {
    x.strokeStyle = `rgba(${Math.random() > 0.5 ? '190,190,190' : '60,60,60'},${0.15 + Math.random() * 0.2})`;
    x.lineWidth = 1;
    x.beginPath();
    const x0 = Math.random() * s, y0 = Math.random() * s, a = Math.random() * Math.PI;
    x.moveTo(x0, y0);
    x.lineTo(x0 + Math.cos(a) * (10 + Math.random() * 50), y0 + Math.sin(a) * (10 + Math.random() * 50));
    x.stroke();
  }
  noise(x, s, 0.25, 1600);
  return normalFromHeight(c, 0.8, rep);
}

export function polymer(rep = 1) {
  const s = 256; const { c, x } = ctx2d(s);
  x.fillStyle = '#22252a'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    const v = Math.random() * 40;
    x.fillStyle = `rgba(${40 + v},${42 + v},${46 + v},0.25)`;
    x.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  return finish(c, rep);
}
