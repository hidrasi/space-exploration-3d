// Procedural canvas textures: planet skins per kind, glow sprites, nebula
// puffs and the station hull plating. Everything is generated, no downloads.

import * as THREE from 'three';
import { fbm, mulberry32 } from './random.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const PALETTES = {
  hutan:   { sea: [16, 74, 120], low: [34, 120, 62], high: [128, 168, 92], peak: [232, 240, 230], cloud: 0.55 },
  lautan:  { sea: [10, 60, 140], low: [22, 110, 170], high: [90, 190, 220], peak: [240, 250, 255], cloud: 0.7 },
  vulkanik:{ sea: [38, 26, 24], low: [74, 48, 40], high: [140, 84, 52], peak: [255, 140, 40], cloud: 0.25 },
  es:      { sea: [120, 170, 210], low: [190, 222, 240], high: [235, 248, 255], peak: [255, 255, 255], cloud: 0.4 },
  kawah:   { sea: [96, 96, 104], low: [130, 128, 134], high: [176, 172, 176], peak: [220, 218, 222], cloud: 0.0 },
  gurun:   { sea: [168, 116, 62], low: [204, 152, 84], high: [238, 196, 128], peak: [255, 232, 190], cloud: 0.12 },
  kristal: { sea: [52, 34, 96], low: [96, 62, 160], high: [168, 120, 230], peak: [240, 220, 255], cloud: 0.3 },
};

function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

export function planetTexture(kind, seed) {
  const W = 512, H = 256;
  if (kind === 'gas') return gasGiantTexture(seed);
  const p = PALETTES[kind] || PALETTES.hutan;
  return canvasTex(W, H, (ctx) => {
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const v = y / H, lat = Math.abs(v - 0.5) * 2;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const n = fbm(u * 6, v * 3, seed, 6, 5);
        const detail = fbm(u * 24, v * 12, seed + 7, 24, 3);
        let col;
        const seaLevel = kind === 'lautan' ? 0.62 : 0.46;
        if (n < seaLevel) col = mix(p.sea, p.low, n / seaLevel * 0.55);
        else if (n < 0.72) col = mix(p.low, p.high, (n - seaLevel) / (0.72 - seaLevel));
        else col = mix(p.high, p.peak, Math.min(1, (n - 0.72) / 0.2));
        if (kind === 'vulkanik' && detail > 0.78) col = [255, 110 + detail * 90, 30]; // lava veins
        if (kind === 'kristal' && detail > 0.8) col = [235, 200, 255]; // crystal glints
        const ice = Math.max(0, lat - 0.82) * 5 * (kind === 'es' ? 0.4 : 1);
        col = mix(col, [245, 250, 255], Math.min(0.9, ice));
        const shade = 0.82 + detail * 0.36;
        const i = (y * W + x) * 4;
        img.data[i] = Math.min(255, col[0] * shade);
        img.data[i + 1] = Math.min(255, col[1] * shade);
        img.data[i + 2] = Math.min(255, col[2] * shade);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    if (kind === 'kawah') {
      const rng = mulberry32(seed);
      for (let i = 0; i < 260; i++) {
        const x = rng() * W, y = rng() * H, r = 2 + rng() * 13;
        ctx.strokeStyle = 'rgba(60,58,64,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(230,228,232,0.35)';
        ctx.beginPath(); ctx.arc(x - 1, y - 1, r, Math.PI, Math.PI * 1.7); ctx.stroke();
      }
    }
    if (p.cloud > 0) {
      const img2 = ctx.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = fbm(x / W * 8 + 3.1, y / H * 4, seed + 31, 8, 4);
        if (c > 0.58) {
          const a = Math.min(0.85, (c - 0.58) * 3.2) * p.cloud;
          const i = (y * W + x) * 4;
          img2.data[i] += (255 - img2.data[i]) * a;
          img2.data[i + 1] += (255 - img2.data[i + 1]) * a;
          img2.data[i + 2] += (255 - img2.data[i + 2]) * a;
        }
      }
      ctx.putImageData(img2, 0, 0);
    }
  });
}

function gasGiantTexture(seed) {
  const W = 512, H = 256;
  const bands = [[216, 178, 128], [186, 140, 96], [236, 208, 164], [170, 124, 88], [226, 190, 140], [196, 152, 108]];
  return canvasTex(W, H, (ctx) => {
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const warp = fbm(u * 5, v * 2.5, seed, 5, 4) * 0.16;
        const band = Math.abs(((v + warp) * 9) % 2 - 1);
        const idx = Math.floor((v + warp) * 9) % bands.length;
        const col = mix(bands[idx], bands[(idx + 1) % bands.length], band * 0.65);
        const detail = 0.9 + fbm(u * 20, v * 10, seed + 3, 20, 3) * 0.2;
        const i = (y * W + x) * 4;
        img.data[i] = Math.min(255, col[0] * detail);
        img.data[i + 1] = Math.min(255, col[1] * detail);
        img.data[i + 2] = Math.min(255, col[2] * detail);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Great storm oval.
    const g = ctx.createRadialGradient(W * 0.68, H * 0.62, 4, W * 0.68, H * 0.62, 46);
    g.addColorStop(0, 'rgba(255,120,70,0.95)');
    g.addColorStop(0.55, 'rgba(220,90,60,0.75)');
    g.addColorStop(1, 'rgba(220,90,60,0)');
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(W * 0.68, H * 0.62); ctx.scale(1.7, 0.62); ctx.translate(-W * 0.68, -H * 0.62);
    ctx.fillRect(0, 0, W, H); ctx.restore();
  });
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(0.16, inner.replace('1)', '0.5)'));
    g.addColorStop(0.45, inner.replace('1)', '0.16)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });
}

export function nebulaTexture(color, seed) {
  return canvasTex(256, 256, (ctx) => {
    const rng = mulberry32(seed);
    for (let i = 0; i < 46; i++) {
      const x = 40 + rng() * 176, y = 40 + rng() * 176, r = 26 + rng() * 74;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color + '55');
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    // Radial mask so the sprite has no square edge.
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(128, 128, 30, 128, 128, 128);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'source-over';
  });
}

export function hullTexture(base = '#8fa8bc', accent = '#ff9a3c') {
  return canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    const rng = mulberry32(42);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${40 + rng() * 60},${60 + rng() * 60},${80 + rng() * 60},${0.16 + rng() * 0.2})`;
      ctx.fillRect(rng() * 256, rng() * 256, 12 + rng() * 46, 8 + rng() * 30);
    }
    ctx.strokeStyle = 'rgba(20,34,48,0.65)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(256, i * 64); ctx.stroke();
    }
    ctx.fillStyle = accent; ctx.fillRect(0, 118, 256, 14);
    ctx.fillStyle = 'rgba(190,235,255,0.95)';
    for (let i = 0; i < 12; i++) ctx.fillRect(12 + i * 21, 60, 10, 6); // lit windows
  });
}
