import { Texture } from 'pixi.js';
import { SUITS } from './heroes.js';

export const CARD_W = 150;
export const CARD_H = 195;

const hex = (c) => '#' + c.toString(16).padStart(6, '0');

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function mixColor(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (
    (Math.round(ar + (br - ar) * t) << 16) |
    (Math.round(ag + (bg - ag) * t) << 8) |
    Math.round(ab + (bb - ab) * t)
  );
}
export { mixColor };

/** Rough playing-card suit, drawn the same way as portraits. */
export function makeSuitTexture(suit) {
  const S = 64;
  const [c, g] = canvas(S, S);
  const color = hex(SUITS[suit]);
  g.fillStyle = color;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineWidth = 3;
  g.lineJoin = 'round';
  const cx = S / 2, cy = S / 2 - 2;
  if (suit === 'hearts') {
    g.beginPath();
    g.arc(cx - 9, cy - 4, 10, 0, Math.PI * 2);
    g.arc(cx + 9, cy - 4, 10, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(cx - 18, cy);
    g.lineTo(cx + 18, cy);
    g.lineTo(cx, cy + 22);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (suit === 'diamonds') {
    g.beginPath();
    g.moveTo(cx, cy - 20);
    g.lineTo(cx + 16, cy);
    g.lineTo(cx - 16, cy);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(cx - 16, cy + 4);
    g.lineTo(cx + 16, cy + 4);
    g.lineTo(cx, cy + 24);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (suit === 'clubs') {
    for (const [x, y] of [[cx, cy - 10], [cx - 10, cy + 4], [cx + 10, cy + 4]]) {
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.fill();
    }
    g.fillRect(cx - 3, cy + 8, 6, 14);
    g.strokeRect(cx - 3, cy + 8, 6, 14);
  } else {
    g.beginPath();
    g.moveTo(cx, cy - 20);
    g.quadraticCurveTo(cx + 26, cy + 2, cx + 10, cy + 8);
    g.quadraticCurveTo(cx, cy + 2, cx, cy + 8);
    g.quadraticCurveTo(cx, cy + 2, cx - 10, cy + 8);
    g.quadraticCurveTo(cx - 26, cy + 2, cx, cy - 20);
    g.fill();
    g.fillRect(cx - 3, cy + 8, 6, 14);
    g.stroke();
  }
  return Texture.from(c);
}

export function makeSparkTexture() {
  const [c, g] = canvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return Texture.from(c);
}

export function makeRayTexture() {
  const [c, g] = canvas(64, 512);
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(255,255,255,0)');
  h.addColorStop(0.5, 'rgba(255,255,255,1)');
  h.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 512);
  g.globalCompositeOperation = 'destination-in';
  const v = g.createLinearGradient(0, 0, 0, 512);
  v.addColorStop(0, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 512);
  return Texture.from(c);
}

export const DEFAULT_BG = 0x131107;

export function makeBackgroundTexture(w, h, base = DEFAULT_BG) {
  const [c, g] = canvas(w, h);
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, hex(base));
  lin.addColorStop(0.55, hex(mixColor(base, 0x000000, 0.45)));
  lin.addColorStop(1, hex(mixColor(base, 0x000000, 0.82)));
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  const glow = mixColor(base, 0xffffff, 0.35);
  const lum = (c) => Math.max(c >> 16, (c >> 8) & 255, c & 255);
  const glowAlpha = 0.35 * Math.min(1, lum(base) / lum(DEFAULT_BG));
  const rad = g.createRadialGradient(w / 2, h * 0.35, 0, w / 2, h * 0.35, w * 0.6);
  rad.addColorStop(0, `rgba(${glow >> 16},${(glow >> 8) & 255},${glow & 255},${glowAlpha})`);
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, w, h);
  return Texture.from(c);
}

/** Soft halo around a card-sized hole; tinted per rarity in Pixi. */
export function makeGlowTexture() {
  const pad = 90;
  const [c, g] = canvas(CARD_W + pad * 2, CARD_H + pad * 2);
  g.shadowColor = '#fff';
  g.fillStyle = '#fff';
  for (const blur of [60, 30, 12]) {
    g.shadowBlur = blur;
    g.fillRect(pad, pad, CARD_W, CARD_H);
  }
  g.shadowBlur = 0;
  g.globalCompositeOperation = 'destination-out';
  g.fillRect(pad + 14, pad + 14, CARD_W - 28, CARD_H - 28);
  return Texture.from(c);
}

/** Spiky "electric" aura used by Epic / Legendary reveals. */
const SPIKE_LENGTH = 1.1;

export function makeSpikeTexture() {
  const size = 512;
  const [c, g] = canvas(size, size);
  const cx = size / 2, cy = size / 2;
  g.filter = 'blur(3px)';
  g.translate(cx, cy);
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + Math.random() * 0.05;
    const dx = Math.cos(a), dy = Math.sin(a);
    // start on the card rectangle's edge
    const s = Math.min(Math.abs(CARD_W / 2 / (dx || 1e-6)), Math.abs(CARD_H / 2 / (dy || 1e-6)));
    const len = (25 + Math.random() * 70) * SPIKE_LENGTH;
    const w = 4 + Math.random() * 6;
    const grd = g.createLinearGradient(dx * s, dy * s, dx * (s + len), dy * (s + len));
    grd.addColorStop(0, 'rgba(255,255,255,0.9)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(dx * s - dy * w, dy * s + dx * w);
    g.lineTo(dx * (s + len), dy * (s + len));
    g.lineTo(dx * s + dy * w, dy * s - dx * w);
    g.closePath();
    g.fill();
  }
  return Texture.from(c);
}

/** Placeholder hero portrait: affinity backdrop + hooded silhouette + glowing eyes. */
export function makePortraitTexture(hero, rarityColor) {
  return Texture.from(makePortraitCanvas(hero, rarityColor));
}

/** Same joke-style art as a plain canvas (also used for collection thumbnails). */
export function makePortraitCanvas(hero, rarityColor) {
  const S = 2;
  const W = CARD_W * S, H = CARD_H * S;
  const [c, g] = canvas(W, H);
  const aff = SUITS[hero.suit];
  const rnd = mulberry(Math.floor(hero.seed * 1e9));

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, hex(mixColor(aff, 0xffffff, 0.15)));
  bg.addColorStop(0.6, hex(mixColor(aff, 0x000000, 0.55)));
  bg.addColorStop(1, hex(mixColor(aff, 0x000000, 0.85)));
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const light = g.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, W * 0.7);
  light.addColorStop(0, 'rgba(255,255,255,0.35)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);

  const body = hex(mixColor(aff, 0x000000, 0.8));
  const headR = W * (0.15 + rnd() * 0.04);
  const headY = H * (0.38 + rnd() * 0.04);
  const shoulderW = W * (0.42 + rnd() * 0.1);

  g.fillStyle = body;
  g.beginPath();
  g.moveTo(W / 2 - shoulderW, H);
  g.quadraticCurveTo(W / 2 - shoulderW, headY + headR * 1.4, W / 2, headY + headR * 1.1);
  g.quadraticCurveTo(W / 2 + shoulderW, headY + headR * 1.4, W / 2 + shoulderW, H);
  g.closePath();
  g.fill();

  if (rnd() > 0.4) {
    g.beginPath();
    g.moveTo(W / 2, headY - headR * 2.1);
    g.quadraticCurveTo(W / 2 + headR * 1.9, headY, W / 2 + headR * 1.4, headY + headR * 1.6);
    g.lineTo(W / 2 - headR * 1.4, headY + headR * 1.6);
    g.quadraticCurveTo(W / 2 - headR * 1.9, headY, W / 2, headY - headR * 2.1);
    g.fill();
  } else {
    g.beginPath();
    g.ellipse(W / 2, headY, headR, headR * 1.2, 0, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = hex(mixColor(rarityColor, 0xffffff, 0.3));
  g.globalAlpha = 0.5;
  g.lineWidth = 3;
  g.stroke();
  g.globalAlpha = 1;

  const eyeY = headY + headR * 0.05;
  g.shadowColor = hex(rarityColor);
  g.shadowBlur = 18;
  g.fillStyle = hex(mixColor(rarityColor, 0xffffff, 0.5));
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.ellipse(W / 2 + sx * headR * 0.42, eyeY, headR * 0.16, headR * 0.07, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.shadowBlur = 0;

  const vig = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  return c;
}

/** Burn order map: low values (edges + noise) burn first. */
export function makeDissolveMap(w, h) {
  const map = new Float32Array(w * h);
  const grid = [8, 16, 32].map((n) => ({ n, v: Array.from({ length: (n + 1) * (n + 1) }, Math.random) }));
  const sample = ({ n, v }, x, y) => {
    const gx = x * n, gy = y * n;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const i = iy * (n + 1) + ix;
    const a = v[i], b = v[i + 1], c = v[i + n + 1], d = v[i + n + 2];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const noise = sample(grid[0], u, v) * 0.55 + sample(grid[1], u, v) * 0.3 + sample(grid[2], u, v) * 0.15;
      const edge = Math.min(u, 1 - u, v, 1 - v) * 2;
      map[y * w + x] = edge * 0.55 + noise * 0.45;
    }
  }
  return map;
}

function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
