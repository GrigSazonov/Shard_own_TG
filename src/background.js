import { Container, Sprite } from 'pixi.js';
import { makeBackgroundTexture, mixColor, DEFAULT_BG } from './art.js';

const RAY_TINT = 0x58c8f0;
const FOG_TINT = 0x2f6a7c;
const DUST_TINT = 0xbfeaff;

const brightness = (c) => Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255) / 255;
const REF_BRIGHTNESS = brightness(DEFAULT_BG);

function hueOf(c) {
  const m = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255);
  if (!m) return 0x808080;
  const k = 255 / m;
  return (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);
}

function tieTint(original, base, hueWeight = 0.5, fade = true) {
  const tinted = mixColor(original, hueOf(base), hueWeight);
  if (!fade) return tinted;
  return mixColor(0x000000, tinted, Math.min(1, brightness(base) / REF_BRIGHTNESS));
}

export class Background extends Container {
  constructor(w, h, rayTex, sparkTex) {
    super();
    this.w = w;
    this.h = h;
    this.time = 0;
    this.currentColor = DEFAULT_BG;

    this.base = new Sprite(makeBackgroundTexture(w, h));
    this.addChild(this.base);

    this.rays = [];
    for (let i = 0; i < 9; i++) {
      const r = new Sprite(rayTex);
      r.anchor.set(0.5, 0);
      r.x = (i + 0.5) * (w / 9) + (Math.random() - 0.5) * 80;
      r.y = -20;
      r.width = 50 + Math.random() * 130;
      r.height = h * (0.7 + Math.random() * 0.4);
      r.rotation = (Math.random() - 0.5) * 0.12;
      r.tint = 0x58c8f0;
      r.blendMode = 'add';
      r.base = 0.05 + Math.random() * 0.1;
      r.phase = Math.random() * 10;
      this.rays.push(r);
      this.addChild(r);
    }

    this.fog = [];
    for (let i = 0; i < 6; i++) {
      const f = new Sprite(sparkTex);
      f.anchor.set(0.5);
      f.width = 500 + Math.random() * 300;
      f.height = 160 + Math.random() * 80;
      f.offsetX = (Math.random() - 0.5) * 70;
      f.sway = 14 + Math.random() * 18;
      f.phase = Math.random() * Math.PI * 2;
      f.baseAlpha = 0.18 + Math.random() * 0.1;
      f.x = w / 2 + f.offsetX;
      f.y = h * (0.75 + Math.random() * 0.2);
      f.tint = 0x2f6a7c;
      f.alpha = f.baseAlpha;
      f.speed = 0.25 + Math.random() * 0.25;
      this.fog.push(f);
      this.addChild(f);
    }

    this.dust = [];
    for (let i = 0; i < 90; i++) {
      const d = new Sprite(sparkTex);
      d.anchor.set(0.5);
      d.scale.set(0.04 + Math.random() * 0.1);
      d.x = Math.random() * w;
      d.y = Math.random() * h;
      d.tint = 0xbfeaff;
      d.blendMode = 'add';
      d.base = 0.15 + Math.random() * 0.45;
      d.vy = -(4 + Math.random() * 14);
      d.phase = Math.random() * 10;
      this.dust.push(d);
      this.addChild(d);
    }
  }

  resize(w, h) {
    if (this.w === w && this.h === h) return;
    const sx = w / this.w;
    const sy = h / this.h;
    this.w = w;
    this.h = h;
    const old = this.base.texture;
    this.base.texture = makeBackgroundTexture(w, h, this.currentColor);
    old.destroy(true);
    this.rays.forEach((r, i) => {
      r.x = (i + 0.5) * (w / this.rays.length);
      r.height = h * 0.9;
    });
    for (const f of this.fog) {
      f.x = w / 2 + f.offsetX;
      f.y *= sy;
    }
    for (const d of this.dust) {
      d.x *= sx;
      d.y *= sy;
    }
  }

  setColor(color) {
    this.currentColor = color;
    const old = this.base.texture;
    this.base.texture = makeBackgroundTexture(this.w, this.h, color);
    old.destroy(true);
    const ray = tieTint(RAY_TINT, color);
    const fog = tieTint(FOG_TINT, color);
    const dust = tieTint(DUST_TINT, color, 0.35, false);
    for (const r of this.rays) r.tint = ray;
    for (const f of this.fog) f.tint = fog;
    for (const d of this.dust) d.tint = dust;
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const r of this.rays) r.alpha = r.base * (0.7 + 0.3 * Math.sin(t * 0.6 + r.phase));
    for (const f of this.fog) {
      f.x = this.w / 2 + f.offsetX + Math.sin(t * f.speed + f.phase) * f.sway;
      f.alpha = f.baseAlpha * (0.85 + 0.15 * Math.sin(t * 0.5 + f.phase));
    }
    for (const d of this.dust) {
      d.y += d.vy * dt;
      d.x += Math.sin(t * 0.5 + d.phase) * 6 * dt;
      if (d.y < -10) {
        d.y = this.h + 10;
        d.x = Math.random() * this.w;
      }
      d.alpha = d.base * (0.6 + 0.4 * Math.sin(t * 1.5 + d.phase));
    }
  }
}
