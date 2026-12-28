import { Container, Graphics } from 'pixi.js';

const LIFE = 0.5;
const HOLD = 0.3;
const FLICKER = 0.05;

/** Midpoint-displacement bolt from a to b. */
function boltPoints(x0, y0, x1, y1, depth) {
  let pts = [
    [x0, y0],
    [x1, y1],
  ];
  let spread = Math.hypot(x1 - x0, y1 - y0) * 0.18;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const off = (Math.random() - 0.5) * spread;
      next.push([(ax + bx) / 2 + (-(by - ay) / len) * off, (ay + by) / 2 + ((bx - ax) / len) * off], pts[i]);
    }
    pts = next;
    spread *= 0.55;
  }
  return pts;
}

class Bolt extends Graphics {
  constructor(x0, y0, x1, y1, color) {
    super();
    this.ends = { x0, y0, x1, y1 };
    this.color = color;
    this.blendMode = 'add';
    this.age = 0;
    this.nextFlicker = 0;
  }

  redraw() {
    const { x0, y0, x1, y1 } = this.ends;
    const pts = boltPoints(x0, y0, x1, y1, 6);
    this.clear();
    for (const [width, color, alpha] of [
      [16, this.color, 0.18],
      [7, this.color, 0.45],
      [2.5, 0xffffff, 1],
    ]) {
      this.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) this.lineTo(pts[i][0], pts[i][1]);
      this.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    }
  }

  update(dt) {
    this.age += dt;
    if (this.age >= this.nextFlicker) {
      this.nextFlicker = this.age + FLICKER;
      this.redraw();
    }
    this.alpha = this.age < HOLD ? 1 : 1 - (this.age - HOLD) / (LIFE - HOLD);
    return this.age < LIFE;
  }
}

export class Lightning extends Container {
  /** Two bolts from above the screen into the card top. */
  strike(x, y, color) {
    for (const side of [-1, 1]) {
      const fromX = x + side * (30 + Math.random() * 90);
      this.addChild(new Bolt(fromX, -20, x + side * 12, y, color));
    }
  }

  update(dt) {
    for (const b of [...this.children]) if (!b.update(dt)) b.destroy();
  }
}
