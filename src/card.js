import { Container, Sprite, Texture, Text, Graphics } from 'pixi.js';
import { CARD_W, CARD_H, makePortraitTexture, makeSuitTexture, mixColor } from './art.js';
import { loadPortraitTexture } from './heroes.js';

export const RARITY = {
  rare:      { color: 0x3d8bff, stars: 3, k: 1,   pop: 1.12, spike: { peak: 0.6, rest: 0.12, size: 0.9 } },
  epic:      { color: 0xc23cff, stars: 4, k: 1.45, pop: 1.16, spike: { peak: 1,   rest: 0.15, size: 1   } },
  legendary: { color: 0xffb21e, stars: 5, k: 2.0,  pop: 1.35, spike: { peak: 1,   rest: 0.35, size: 1   } },
  mythical:  { color: 0xff3c6e, stars: 6, k: 2.5,  pop: 1.45, spike: { peak: 1,   rest: 0.45, size: 1.1 } },
};

const FLIP_TIME = 0.32;
const GRAY = [0x55, 0x5b, 0x63];
const RIM = 0.07;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - (1 - x) ** 3;
const easeOutSoft = (x) => 1 - (1 - x) ** 4;
const easeInOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

function timing(rarity, k, fast, zoom = false, wave = false) {
  // Волна после скипа кристалла: короткое появление, чтобы вся десятка улеглась меньше чем за секунду.
  if (wave) {
    if (rarity === 'mythical' || rarity === 'legendary') {
      return { intro: 0.04, burn: 0, white: 0.16, color: 0.12, settle: 0.18 };
    }
    return { intro: 0.05, burn: 0.14, white: 0.05, color: 0.12, settle: 0.18 };
  }
  if (zoom && (rarity === 'legendary' || rarity === 'mythical')) {
    return { intro: 0.16, burn: 0.42, white: 0.08, color: 0.3, settle: 0.3 };
  }
  if (rarity === 'mythical') {
    return fast
      ? { intro: 0.1, burn: 0, white: 1.3, color: 0.5, settle: 0.5 }
      : { intro: 0.3, burn: 0, white: 1.1, color: 0.6, settle: 0.6 };
  }
  if (rarity === 'legendary') {
    return fast
      ? { intro: 0.1, burn: 0, white: 1.1, color: 0.45, settle: 0.4 }
      : { intro: 0.25, burn: 0, white: 0.9, color: 0.5, settle: 0.5 };
  }
  if (fast) {
    const f = rarity === 'epic' ? 1.15 : 1;
    return { intro: 0.12, burn: 0.35 * f, white: 0.06, color: 0.22 * f, settle: 0.22 * f };
  }
  return { intro: 0.16, burn: 0.42 * k, white: 0.08 * k, color: 0.3 * k, settle: 0.3 * k };
}

export class Card extends Container {
  constructor(hero, shared, onFlash, face = 'portrait', { uhd = false } = {}) {
    super();
    this.hero = hero;
    this.rar = RARITY[hero.rarity];
    this.shared = shared;
    this.onFlash = onFlash;
    this.onAppear = null;  // вызывается один раз, когда карта начинает появляться на сетке
    this.appeared = false;
    this.baseScale = 1;
    this.t = 0;
    this.started = false;
    this.flashed = false;
    this.visible = false;
    this.setTiming(false);

    const color = this.rar.color;

    this.spikes = new Sprite(shared.spike);
    this.spikes.anchor.set(0.5);
    this.spikes.tint = color;
    this.spikes.blendMode = 'add';
    this.spikes.alpha = 0;

    this.glow = new Sprite(shared.glow);
    this.glow.anchor.set(0.5);
    this.glow.tint = color;
    this.glow.blendMode = 'add';
    this.glow.alpha = 0;

    this.slot = new Graphics()
      .rect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H)
      .fill({ color: 0x0c1c26, alpha: 0.55 })
      .stroke({ width: 1.5, color: 0x6fa9c4, alpha: 0.5 });

    this.face = face;
    this.portraitTex = hero.image ? Texture.EMPTY : makePortraitTexture(hero, color);
    this.portrait = new Sprite(this.portraitTex);
    this.portrait.anchor.set(0.5);
    this.portrait.width = CARD_W;
    this.portrait.height = CARD_H;
    this.portrait.alpha = 0;
    if (hero.image) {
      loadPortraitTexture(hero.image)
        .then((tex) => {
          if (this.destroyed || !tex) return;
          this.portraitTex = tex;
          if (this.face !== 'joke') this.showFace();
        })
        .catch(() => {});
    }

    this.hires = new Sprite(Texture.EMPTY);
    this.hires.anchor.set(0.5);
    this.hires.width = CARD_W;
    this.hires.height = CARD_H;
    this.hires.alpha = 0;
    this.scanMask = new Graphics();
    this.scanLine = new Graphics();
    this.scanLine.alpha = 0;
    this.hires.mask = this.scanMask;
    if (uhd && hero.uhd && face !== 'joke') {
      loadPortraitTexture(hero.uhd).then((tex) => {
        if (this.destroyed || !tex) return;
        this.hiresTex = tex;
      }).catch(() => {});
    }

    this.white = new Graphics().rect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H).fill(0xffffff);
    this.white.alpha = 0;

    const dc = document.createElement('canvas');
    dc.width = CARD_W;
    dc.height = CARD_H;
    this.dctx = dc.getContext('2d');
    this.dimg = this.dctx.createImageData(CARD_W, CARD_H);
    this.dtex = Texture.from(dc);
    this.dissolve = new Sprite(this.dtex);
    this.dissolve.anchor.set(0.5);
    this.dissolve.alpha = 0;

    this.border = new Graphics()
      .rect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H)
      .stroke({ width: 3, color: mixColor(color, 0xffffff, 0.25) });
    this.border.alpha = 0;

    this.stars = new Text({
      text: '★'.repeat(this.rar.stars),
      style: { fontFamily: 'Segoe UI Symbol, sans-serif', fontSize: 15, fill: 0xffd34a, stroke: { color: 0x2a1a00, width: 3 } },
    });
    this.stars.position.set(-CARD_W / 2 + 6, -CARD_H / 2 + 3);
    this.stars.alpha = 0;

    this.suit = new Sprite(makeSuitTexture(hero.suit));
    this.suit.anchor.set(0, 1);
    this.suit.width = 28;
    this.suit.height = 28;
    this.suit.position.set(-CARD_W / 2 + 6, CARD_H / 2 - 6);
    this.suit.alpha = 0;

    this.label = new Text({ text: '', style: {} });
    this.labelGap = 6;
    this.labelScale = 1;
    this.labelFitX = 1;
    this.labelStyle = { fontSize: 18, lineHeight: 21, jokeFontSize: 15, jokeLineHeight: 16, maxW: CARD_W + 36 };
    this.applyLabel();
    this.showFace();
    this.body = new Container();
    this.body.addChild(
      this.spikes,
      this.glow,
      this.slot,
      this.portrait,
      this.hires,
      this.scanMask,
      this.scanLine,
      this.white,
      this.dissolve,
      this.border,
      this.stars,
      this.suit,
    );
    this.addChild(this.body, this.label);
  }

  setLabelScale(k) {
    this.labelScale = k;
    this.label.scale.set(this.labelFitX * k, k);
  }

  setLabelStyle(style) {
    if (style) Object.assign(this.labelStyle, style);
    this.applyLabel();
  }

  setLabelGap(gap) {
    this.labelGap = gap;
    this.label.y = (CARD_H / 2) * (this.body?.scale.y ?? 1) + gap;
  }

  applyLabel() {
    const hero = this.hero;
    const joke = this.face === 'joke';
    const caption = joke ? hero.joke : hero.nameEn ? `${hero.name}\n${hero.nameEn}` : hero.name;
    Object.assign(this.label, {
      text: caption,
      style: {
        fontFamily: 'Segoe UI, Roboto, sans-serif',
        fontSize: !joke && hero.nameEn ? this.labelStyle.fontSize : this.labelStyle.jokeFontSize,
        fontWeight: '600',
        fill: 0xe8f2f7,
        stroke: { color: 0x000000, width: 4 },
        align: 'center',
        wordWrap: joke || !hero.nameEn,
        wordWrapWidth: CARD_W + 36,
        lineHeight: !joke && hero.nameEn ? this.labelStyle.lineHeight : this.labelStyle.jokeLineHeight,
      },
    });
    const maxW = this.labelStyle.maxW;
    this.label.scale.set(1);
    this.labelFitX = 1;
    if (!joke && hero.nameEn && this.label.width > maxW) this.labelFitX = maxW / this.label.width;
    this.label.scale.set(this.labelFitX * this.labelScale, this.labelScale);
    if (!this.labelPlaced) {
      this.labelPlaced = true;
      this.label.anchor.set(0.5, 0);
      this.label.position.set(0, CARD_H / 2 + this.labelGap);
      this.label.alpha = 0;
    }
  }

  showFace() {
    this.portrait.texture = this.face === 'joke' ? this.jokeTexture() : this.portraitTex;
    this.portrait.width = CARD_W;
    this.portrait.height = CARD_H;
    if (this.face === 'joke') {
      this.hires.alpha = 0;
      this.scanLine.alpha = 0;
    }
  }

  /** Starts the top-to-bottom scan that replaces the low-res portrait with hi-res. */
  startHiresScan() {
    if (this.scan || this.hiresDone || this.face === 'joke' || !this.hero.uhd) return;
    this.scan = { t: 0, live: false };
  }

  updateHiresScan(dt) {
    if (!this.scan || !this.hiresTex) return;
    if (!this.scan.live) {
      this.scan.live = true;
      this.hires.texture = this.hiresTex;
      this.hires.width = CARD_W;
      this.hires.height = CARD_H;
      this.hires.alpha = this.portrait.alpha;
      this.hires.tint = this.portrait.tint;
    }
    this.scan.t += dt;
    const p = Math.min(1, this.scan.t / 1.65);
    const h = CARD_H * p;
    this.scanMask.clear().rect(-CARD_W / 2, -CARD_H / 2, CARD_W, h).fill(0xffffff);
    this.scanLine.clear()
      .rect(-CARD_W / 2, -1.5, CARD_W, 3)
      .fill({ color: 0xffffff, alpha: 0.95 });
    this.scanLine.y = -CARD_H / 2 + h;
    this.scanLine.alpha = p < 1 ? 1 : 0;
    if (p < 1) return;
    this.hires.mask = null;
    this.scanMask.clear();
    this.scanMask.visible = false;
    this.hiresDone = true;
    this.scan = null;
    this.scanLine.alpha = 0;
  }

  jokeTexture() {
    this.jokeTex ??= makePortraitTexture({ suit: this.hero.suit, seed: this.hero.jokeSeed ?? this.hero.seed }, this.rar.color);
    return this.jokeTex;
  }

  flipTo(face, delay = 0) {
    if (face === this.face && !this.flip) return;
    if (!this.visible) {
      this.flip = null;
      this.scale.x = this.baseScale;
      this.face = face;
      this.showFace();
      this.applyLabel();
      return;
    }
    this.flip = { face, t: -delay };
  }

  updateFlip(dt) {
    const f = this.flip;
    if (!f) return;
    f.t += dt;
    if (f.t < 0) return;
    const half = FLIP_TIME / 2;
    if (f.t < half) {
      this.scale.x = this.baseScale * (1 - f.t / half);
      return;
    }
    if (this.face !== f.face) {
      this.face = f.face;
      this.showFace();
      this.applyLabel();
    }
    if (f.t >= FLIP_TIME) {
      this.scale.x = this.baseScale;
      this.flip = null;
    } else {
      this.scale.x = this.baseScale * ((f.t - half) / half);
    }
  }

  setTiming(fast, zoom = false, wave = false) {
    this.fast = fast;
    this.zoomPace = zoom;
    this.wave = wave;
    this.phases = timing(this.hero.rarity, this.rar.k, fast, zoom, wave);
    const zoomLikeRare = zoom && (this.hero.rarity === 'legendary' || this.hero.rarity === 'mythical');
    this.pop = wave ? this.rar.pop : fast ? 1.04 : (zoomLikeRare ? RARITY.rare.pop : this.rar.pop);
    const p = this.phases;
    this.total = p.intro + p.burn + p.white + p.color + p.settle;
    this.handoff = this.total - p.settle * 0.6;
  }

  start({ delay = 0, fast = false, skipIntro = false, zoom = false, wave = false } = {}) {
    if (fast !== this.fast || zoom !== this.zoomPace || wave !== !!this.wave) this.setTiming(fast, zoom, wave);
    this.wavePreview = wave;
    this.started = true;
    this.t = skipIntro ? this.phases.intro : -delay;
    if (skipIntro) this.visible = true;
  }

  get revealing() {
    return this.started && this.t >= this.phases.intro;
  }

  get done() {
    return this.started && this.t >= this.total;
  }

  drawDissolve(threshold) {
    const map = this.shared.dissolveMap;
    const d = this.dimg.data;
    const c = this.rar.color;
    const rr = (c >> 16) & 255, rg = (c >> 8) & 255, rb = c & 255;
    for (let i = 0, j = 0; i < map.length; i++, j += 4) {
      const v = map[i];
      if (v < threshold) {
        d[j] = d[j + 1] = d[j + 2] = 255;
      } else if (v < threshold + RIM) {
        const f = (v - threshold) / RIM;
        d[j] = lerp(255, rr, f);
        d[j + 1] = lerp(255, rg, f);
        d[j + 2] = lerp(255, rb, f);
      } else {
        d[j] = GRAY[0];
        d[j + 1] = GRAY[1];
        d[j + 2] = GRAY[2];
      }
      d[j + 3] = 255;
    }
    this.dctx.putImageData(this.dimg, 0, 0);
    this.dtex.source.update();
  }

  update(dt) {
    this.updateFlip(dt);
    if (!this.started) return;
    this.t = Math.min(this.t + dt, this.total);
    if (this.t < 0 && this.wavePreview) {
      // До прихода волны свечений карта уже стоит в своём слоте рубашкой.
      this.visible = true;
      this.slot.alpha = 0.85;
      this.label.alpha = 0;
      this.body.scale.set(1);
      return;
    }
    this.visible = this.t >= 0;
    if (!this.visible) return;
    if (!this.appeared) {
      this.appeared = true;
      this.onAppear?.(this);
    }
    this.animate(dt);
    this.updateHiresScan(dt);
    this.label.y = (CARD_H / 2) * this.body.scale.y + this.labelGap;
  }

  animate(dt) {
    const t = this.t;
    const p = this.phases;
    const tBurn = p.intro;
    const tWhite = tBurn + p.burn;
    const tColor = tWhite + p.white;
    const tSettle = tColor + p.color;
    const sp = this.rar.spike;
    const pop = this.pop;
    const isLeg = this.hero.rarity === 'legendary' && !this.zoomPace;
    const whitePeak = this.hero.rarity === 'epic' ? 0.7 : 1;

    this.spikes.rotation += dt * 0.15;

    if (t < tBurn) {
      const a = t / p.intro;
      this.slot.alpha = a;
      this.label.alpha = a;
      this.body.scale.set(1);
      if (isLeg) this.glow.alpha = 0.35 * a;
      return;
    }

    this.label.alpha = 1;
    this.slot.alpha = 0;

    if (t < tWhite) {
      const b = (t - tBurn) / p.burn;
      this.dissolve.alpha = 1;
      this.drawDissolve(lerp(-RIM, 1.02, b));
      this.body.scale.set(lerp(1, pop, easeOut(b)));
      this.glow.alpha = 0.4 + 0.6 * b;
      this.glow.scale.set(1 + 0.04 * b);
      this.spikes.alpha = b * sp.peak;
      this.spikes.scale.set((0.9 + 0.2 * b) * sp.size);
      return;
    }

    if (!this.flashed) {
      this.flashed = true;
      this.parent?.addChild(this);
      this.onFlash?.(this);
    }
    this.dissolve.alpha = 0;
    this.portrait.alpha = 1;

    if (t < tColor) {
      const w = (t - tWhite) / p.white;
      this.white.alpha = whitePeak;
      this.portrait.tint = this.rar.color;
      this.body.scale.set(isLeg ? lerp(pop * 1.08, pop, easeOut(clamp01(w * 4))) : pop);
      const flicker = isLeg ? 0.1 * Math.sin(t * 40) : 0;
      this.glow.alpha = 1;
      this.glow.scale.set(1.04 + flicker * 0.3);
      this.spikes.alpha = sp.peak;
      this.spikes.scale.set(sp.size * (1.05 + flicker));
      return;
    }

    if (t < tSettle) {
      const c = (t - tColor) / p.color;
      this.white.alpha = whitePeak * (1 - clamp01(c * 1.8));
      this.portrait.tint = mixColor(this.rar.color, 0xffffff, easeInOut(c));
      this.glow.alpha = 1 - 0.3 * c;
      this.glow.scale.set(lerp(1.04, 1.0, c));
      this.body.scale.set(pop);
      this.spikes.alpha = sp.peak * (1 - 0.5 * c);
      return;
    }

    const s = clamp01((t - tSettle) / p.settle);
    this.white.alpha = 0;
    this.portrait.tint = 0xffffff;
    this.body.scale.set(lerp(pop, 1, easeOutSoft(s)));
    this.border.alpha = s;
    this.stars.alpha = s;
    this.suit.alpha = s;
    const idle = this.done ? 0.06 * Math.sin(performance.now() / 400 + this.hero.seed * 10) : 0;
    const restGlow = isLeg ? 0.75 : this.hero.rarity === 'epic' ? 0.6 : 0.4;
    this.glow.alpha = lerp(0.7, restGlow, s) + idle;
    this.glow.scale.set(1);
    this.spikes.alpha = Math.max(0, lerp(0.5 * sp.peak, sp.rest, s) + (sp.rest ? idle : 0));
    this.spikes.scale.set(lerp(1.05, 0.95, s) * sp.size);
  }
}

