import { Container, Sprite } from 'pixi.js';

export class Particles extends Container {
  constructor(tex) {
    super();
    this.tex = tex;
    this.live = [];
  }

  burst(x, y, color, count, speed, halfW = 75, halfH = 97) {
    for (let i = 0; i < count; i++) {
      const p = new Sprite(this.tex);
      p.anchor.set(0.5);
      p.blendMode = 'add';
      p.tint = Math.random() < 0.3 ? 0xffffff : color;
      // spawn along the card edge, fly outward
      const a = Math.random() * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      const s = Math.min(Math.abs(halfW / (dx || 1e-6)), Math.abs(halfH / (dy || 1e-6)));
      p.x = x + dx * s;
      p.y = y + dy * s;
      const v = speed * (0.4 + Math.random() * 0.8);
      p.vx = dx * v;
      p.vy = dy * v;
      p.life = p.maxLife = 0.5 + Math.random() * 0.7;
      p.size = 0.12 + Math.random() * 0.25;
      p.scale.set(p.size);
      this.live.push(p);
      this.addChild(p);
    }
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.destroy();
        this.live.splice(i, 1);
        continue;
      }
      p.vx *= 1 - 2.5 * dt;
      p.vy *= 1 - 2.5 * dt;
      p.vy -= 20 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.life / p.maxLife;
      p.alpha = k;
      p.scale.set(p.size * (0.5 + 0.5 * k));
    }
  }
}
