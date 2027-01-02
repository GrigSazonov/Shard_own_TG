import { Application, Container, Sprite, Texture, Text, Graphics } from 'pixi.js';
import { createGacha, createSacredGacha, createPrimalGacha, createZirconGacha } from './gacha.js';
import { buildLibraryPool, pickHero, splitByShard } from './heroes.js';
import { createCollection } from './collection.js';
import { Card, RARITY } from './card.js';
import { Background } from './background.js';
import { Particles } from './particles.js';
import { Lightning } from './lightning.js';
import { CrystalEffect } from './crystalEffect.js';
import { CrystalRedEffect } from './crystalRedEffect.js';
import { CrystalVoidEffect } from './crystalVoidEffect.js';
import { CrystalZirconEffect } from './crystalZirconEffect.js';
import { preloadCrystalAudio, unlockCrystalAudio, playCrystalAudio, skipCrystalAudio, stopCrystalAudio } from './crystalAudio.js';
import { preloadCardAppearAudio, playCardAppearAudio, playCardRevealClickAudio } from './cardAudio.js';
import { initTelegram, hapticImpact, createCloudSync, COLLECTION_RESET_VERSION, supportsFullscreen, isFullscreen, setFullscreen, onFullscreenChange } from './telegram.js';
import { createSettingsDrawer } from './settingsDrawer.js';
import { createSideDrawers } from './sideDrawers.js';
import { createVelocity, capturePointer, FLICK_SPEED, CAPTURE_PASSIVE } from './drawerMotion.js';
import { createCrystalSlots } from './crystalSlots.js';
import { runStartupLoader } from './preloader.js';
import { CARD_W, CARD_H, DEFAULT_BG, mixColor, makeSparkTexture, makeRayTexture, makeGlowTexture, makeSpikeTexture, makeDissolveMap } from './art.js';

// Orientation mode: 'portrait' (strict vertical, current), 'landscape' (reserved), 'auto' (follow window aspect).
const ORIENTATION_MODE = 'portrait';
// Max frame aspect (width / height) for the centered vertical column on wide screens.
const PORTRAIT_FRAME_ASPECT = 0.62;

const LAYOUTS = {
  portrait: {
    portrait: true,
    W: 540,
    H: 1000,
    // rowStep leaves room for the 2-line name label under each card
    grid: { cols: 3, gapX: 28, top: 58, rowStep: CARD_H + 60 },
    labelGap: 0,
    // 2-line names fill the 60px inter-row gap tightly; width clamped to column pitch (178) minus margin
    labelStyle: { fontSize: 27, lineHeight: 25, jokeFontSize: 22, jokeLineHeight: 24, maxW: 164 },
    // 30.12: zoomed card was ~3% too big in frame (bottom panel lost the VFX button row on 29.12,
    // so on height-limited screens the whole scene scaled up) -> 4.12 * 0.97
    zoomScale: 3.996,
    // zoomed label keeps its previous on-screen size instead of scaling with the bigger card
    zoomLabelScale: 2.06,
    zoomCardTop: 203,
  },
  landscape: {
    portrait: false,
    W: 1280,
    H: 720,
    grid: { cols: 5, gapX: 44, top: 108, rowStep: CARD_H + 70 },
    labelGap: 6,
    labelStyle: { fontSize: 18, lineHeight: 21, jokeFontSize: 15, jokeLineHeight: 16, maxW: CARD_W + 36 },
    zoomScale: 2.6,
  },
};

function getLayout() {
  if (ORIENTATION_MODE === 'portrait') return LAYOUTS.portrait;
  if (ORIENTATION_MODE === 'landscape') return LAYOUTS.landscape;
  return window.innerHeight > window.innerWidth ? LAYOUTS.portrait : LAYOUTS.landscape;
}

// Width of the app frame: full-bleed on phones, centered column on wide screens.
function getFrameWidth() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!layout.portrait) return vw;
  return Math.min(vw, Math.round(vh * PORTRAIT_FRAME_ASPECT));
}

let layout = getLayout();
let W = layout.W;
let H = layout.H;
let GRID = layout.grid;
let ZOOM_SCALE = layout.zoomScale;

const app = new Application();
boot();

async function boot() {
  initTelegram();

  const fsWrap = document.getElementById('fullscreen-wrap');
  const fsToggle = document.getElementById('fullscreen');
  if (fsWrap && fsToggle && supportsFullscreen()) {
    fsWrap.hidden = false;
    fsToggle.checked = isFullscreen() || localStorage.getItem('raid-fullscreen') !== '0';
    fsToggle.addEventListener('change', () => setFullscreen(fsToggle.checked));
    onFullscreenChange((active) => {
      fsToggle.checked = active;
      try { localStorage.setItem('raid-fullscreen', active ? '1' : '0'); } catch {}
    });
  }

  await app.init({
    width: getFrameWidth(),
    height: window.innerHeight,
    background: 0x03070b,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.body.prepend(app.canvas);
  window.__appReady = true;

  const sparkTex = makeSparkTexture();
  const shared = {
    glow: makeGlowTexture(),
    spike: makeSpikeTexture(),
    dissolveMap: makeDissolveMap(CARD_W, CARD_H),
  };

  const root = new Container();
  app.stage.addChild(root);

  const bg = new Background(W, H, makeRayTexture(), sparkTex);
  const cardLayer = new Container();
  const particles = new Particles(sparkTex);

  // Верхняя полоска теперь рисуется DOM-шторкой настроек (#settings-drawer), Pixi-полоска скрыта.
  const header = new Container();
  header.visible = false;
  const headerBg = new Graphics();
  header.addChild(headerBg);

  function updateHeader() {
    headerBg
      .clear()
      .rect(0, 0, W, 52)
      .fill({ color: 0x07141c, alpha: 0.85 })
      .moveTo(0, 52)
      .lineTo(W, 52)
      .stroke({ width: 1.5, color: 0x5fc7ee, alpha: 0.5 });
  }
  updateHeader();

  const flash = new Sprite(Texture.WHITE);
  flash.width = W;
  flash.height = H;
  flash.alpha = 0;
  flash.blendMode = 'add';

  const lightning = new Lightning();

  root.addChild(bg, cardLayer, particles, header, lightning, flash);

  const zoomLayer = new Container();
  root.addChild(zoomLayer);

  // Тестовый оверлей эффекта кристалла (поверх всей сцены)
  const crystalVfx = new CrystalEffect(W, H);
  root.addChild(crystalVfx);
  const crystalRedVfx = new CrystalRedEffect(W, H);
  root.addChild(crystalRedVfx);
  const crystalVoidVfx = new CrystalVoidEffect(W, H);
  root.addChild(crystalVoidVfx);
  const crystalZirconVfx = new CrystalZirconEffect(W, H);
  root.addChild(crystalZirconVfx);

  let cards = [];
  let zoomCard = null;
  let zoomSource = null;
  let zoomPhase = null;
  let shake = 0;

  function slotPosition(i, n) {
    if (n === 1) return { x: W / 2, y: layout.portrait ? H * 0.44 : H / 2 - 30 };
    const col = i % GRID.cols;
    const row = Math.floor(i / GRID.cols);
    const totalRows = Math.ceil(n / GRID.cols);
    const colsInRow = row === totalRows - 1 && n % GRID.cols !== 0 ? n % GRID.cols : GRID.cols;
    const rowWidth = colsInRow * CARD_W + (colsInRow - 1) * GRID.gapX;
    return {
      x: (W - rowWidth) / 2 + CARD_W / 2 + col * (CARD_W + GRID.gapX),
      y: GRID.top + row * GRID.rowStep + CARD_H / 2,
    };
  }

  let crystalSlots = null;
  function fit() {
    const next = getLayout();
    const orientationChanged = next.portrait !== layout.portrait;
    if (orientationChanged) {
      layout = next;
      W = layout.W;
      H = layout.H;
      GRID = layout.grid;
      ZOOM_SCALE = layout.zoomScale;
      bg.resize(W, H);
      updateHeader();
      flash.width = W;
      flash.height = H;
      crystalVfx.resize(W, H);
      crystalRedVfx.resize(W, H);
      crystalVoidVfx.resize(W, H);
      crystalZirconVfx.resize(W, H);
      cards.forEach((c, i) => {
        c.setLabelGap(layout.labelGap ?? 6);
        c.setLabelStyle(layout.labelStyle);
        if (c.singleRest) {
          placeSingleRest(c);
        } else {
          const pos = slotPosition(i, cards.length);
          c.position.set(pos.x, pos.y);
        }
      });
      if (zoomCard && zoomPhase === 'reveal') {
        if (singleZoomActive) placeSingleZoom();
        else {
          zoomCard.position.set(W / 2, zoomTargetY());
          zoomCard.scale.set(ZOOM_SCALE);
        }
      }
    }
    const vw = getFrameWidth();
    const vh = window.innerHeight;
    document.documentElement.style.setProperty('--app-w', vw + 'px');
    document.documentElement.classList.toggle('framed', vw < window.innerWidth);
    if (app.renderer.width !== vw || app.renderer.height !== vh) {
      app.renderer.resize(vw, vh);
    }
    const uiEl = document.getElementById('ui');
    const uiH = uiEl ? uiEl.offsetHeight : 0;
    const availH = Math.max(200, vh - uiH);
    const s = Math.min(vw / W, availH / H);
    root.scale.set(s);
    root.baseX = (vw - W * s) / 2;
    root.baseY = Math.max(0, (availH - H * s) / 2);
    root.position.set(root.baseX, root.baseY);
    layoutCrystalSlots();
    const pad = 40;
    const covX = -root.baseX / s - pad;
    const covY = -root.baseY / s - pad;
    const covW = vw / s + pad * 2;
    const covH = vh / s + pad * 2;
    crystalVfx.setCoverBounds(covX, covY, covW, covH);
    crystalRedVfx.setCoverBounds(covX, covY, covW, covH);
    crystalVoidVfx.setCoverBounds(covX, covY, covW, covH);
    crystalZirconVfx.setCoverBounds(covX, covY, covW, covH);
  }
  window.addEventListener('resize', fit);
  window.addEventListener('tg-viewport', fit);
  const uiContainer = document.getElementById('ui');
  if (uiContainer && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(fit).observe(uiContainer);
  }
  fit();
  requestAnimationFrame(fit);

  bg.setColor(DEFAULT_BG);
  app.renderer.background.color = mixColor(DEFAULT_BG, 0x000000, 0.82);

  const SHARDS = {
    ancient:  { label: 'Сакральный', gacha: createSacredGacha() },
    void:     { label: 'Тёмный',     gacha: createGacha() },
    mythical: { label: 'Мифический', gacha: createPrimalGacha() },
    zircon:   { label: 'Циркон',     gacha: createZirconGacha() },
  };
  const library = buildLibraryPool();
  const libraryHeroes = Object.values(library).flat();
  const pools = splitByShard(library);
  const cloud = createCloudSync(libraryHeroes);

  let setId = localStorage.getItem('raid-set') === '1' ? '1' : '2';
  let shardId = localStorage.getItem('raid-shard') === 'void' ? 'void' : localStorage.getItem('raid-shard') === 'mythical' ? 'mythical' : 'ancient';
  let gacha = SHARDS[shardId].gacha;
  let busy = false;

  const ui = {
    double: document.getElementById('double'),
    stats: document.getElementById('stats'),
    set1: document.getElementById('set1'),
    set2: document.getElementById('set2'),
  };

  // Слот кристалла справа от 10-й карты, ровно под картой 3-й колонки 3-го ряда (заменил кнопки VFX).
  function layoutCrystalSlots() {
    if (!crystalSlots) return;
    const pos = slotPosition(9, 10); // 10-я карта в раскладке десятки, даже если карт сейчас нет
    const rect = app.canvas.getBoundingClientRect();
    const sc = root.scale.x;
    const cx = rect.left + root.baseX + pos.x * sc;
    const cy = rect.top + root.baseY + pos.y * sc;
    const hw = (CARD_W / 2) * sc;
    const hh = (CARD_H / 2) * sc;
    // Карта над слотом: 3-я колонка 3-го ряда (индекс 8 в раскладке десятки 3-3-3-1).
    const above = slotPosition(8, 10);
    const aboveX = rect.left + root.baseX + above.x * sc;
    if (import.meta.env.DEV) window.__slotDbg = { rect: [rect.left, rect.top], baseX: root.baseX, baseY: root.baseY, sc, tenth: pos, above, cards: cards.map((c) => [c.x, c.y]) };
    crystalSlots.layout(
      { left: cx - hw, right: cx + hw, top: cy - hh, bottom: cy + hh, width: hw * 2, height: hh * 2 },
      { left: rect.left, right: rect.right },
      aboveX,
      pickerLayout(rect, sc),
      rect.left + root.baseX + slotPosition(6, 10).x * sc, // левый слот — под картой 1-й колонки 3-го ряда
    );
  }

  // Стартовый пикер: центры всех 10 мест карт раскладки десятки и центр левого места рядом с 10-й картой
  // (зеркало правого слота — под картой 1-й колонки 3-го ряда, индекс 6).
  function pickerLayout(rect, sc) {
    const cards = [];
    for (let i = 0; i < 10; i++) {
      const p = slotPosition(i, 10);
      cards.push({ x: rect.left + root.baseX + p.x * sc, y: rect.top + root.baseY + p.y * sc });
    }
    const col1 = slotPosition(6, 10);
    return { cards, leftX: rect.left + root.baseX + col1.x * sc };
  }

  const COLLECTION_SET = '2';

  const scheduleCloudSave = () =>
    cloud.scheduleSave(() => ({
      collectionData: collection.getData(),
      setId,
      shardId: shardId === 'zircon' ? 'ancient' : shardId,
    }));

  const collection = createCollection({
    heroesOf: () => libraryHeroes,
    faceOf: () => (setId === '1' ? 'joke' : 'portrait'),
    onSave: scheduleCloudSave,
  });

  // Верхняя шторка-ролет с настройками (технические заглушки).
  let sideDrawers = null;
  const settingsDrawer = createSettingsDrawer({ isBlocked: () => collection.isOpen || Boolean(sideDrawers?.isLeftOpen) });

  const faceOfSet = (id) => (id === '1' ? 'joke' : 'portrait');
  const FLIP_STAGGER = 0.045;

  function applySet(id, saveCloud = true) {
    const changed = setId !== id;
    setId = id;
    localStorage.setItem('raid-set', id);
    ui.set1.classList.toggle('active', id === '1');
    ui.set2.classList.toggle('active', id === '2');
    if (changed) {
      cards.forEach((card, i) => card.flipTo(faceOfSet(id), i * FLIP_STAGGER));
      collection.refresh();
      if (saveCloud) scheduleCloudSave();
    }
  }

  function applyShard(id, saveCloud = true) {
    const changed = shardId !== id;
    shardId = id;
    gacha = SHARDS[id].gacha;
    gacha.state.double = ui.double.checked;
    if (id !== 'zircon') localStorage.setItem('raid-shard', id);
    renderStats();
    if (changed && saveCloud) scheduleCloudSave();
  }

  applySet(setId, false);
  ui.set1.addEventListener('click', () => applySet('1'));
  ui.set2.addEventListener('click', () => applySet('2'));

  // Merge Telegram CloudStorage on startup (takes max count per hero)
  cloud.loadAndMerge((cloudData, prefs) => {
    if ((prefs?.reset || 0) < COLLECTION_RESET_VERSION) {
      // Cloud copy predates the one-time reset — don't restore it, overwrite it with the current collection.
      scheduleCloudSave();
    } else {
      collection.mergeData(cloudData);
    }
    if (!localStorage.getItem('raid-set') && (prefs?.set === '1' || prefs?.set === '2')) {
      applySet(prefs.set, false);
    }
    if (!localStorage.getItem('raid-shard') && prefs?.shard && SHARDS[prefs.shard]) {
      applyShard(prefs.shard, false);
    }
  });

  function pct(x) {
    return (x * 100).toFixed(x < 0.01 ? 2 : 1) + '%';
  }

  function renderStats() {
    const s = gacha.state;
    const c = gacha.chances();
    if (shardId === 'zircon') {
      ui.stats.textContent =
        `${SHARDS.zircon.label}: открыто ${s.pulls} · Epic ${s.counts.epic} · Mythical ${s.counts.mythical}` +
        ` · без мифика ${s.sinceMyth}` +
        ` · шанс: Epic ${pct(c.epic)}, Mythical ${pct(c.mythical)}`;
      return;
    }
    const mythPart = s.counts.mythical !== undefined
      ? ` · Mythical ${s.counts.mythical} · без мифика ${s.sinceMyth}`
      : '';
    ui.stats.textContent =
      `${SHARDS[shardId].label}: открыто ${s.pulls} · Epic ${s.counts.epic} · Legendary ${s.counts.legendary}${mythPart}` +
      ` · без эпика ${s.sinceEpic} / без леги ${s.sinceLeg}` +
      ` · шанс: Epic ${pct(c.epic)}, Legendary ${pct(c.legendary)}` +
      (c.mythical !== undefined ? `, Mythical ${pct(c.mythical)}` : '');
  }

  function setBusy(v) {
    busy = v;
    // Пока идёт VFX кристалла или открытие десятки — все три кнопки заблокированы и приглушены.
    if (crystalSlots) crystalSlots.setLocked(v);
    if (v) summonedAt = performance.now();
  }

  const SKIP_LOCK_MS = 1000;
  let summonedAt = 0;

  function canSkip() {
    return busy && performance.now() - summonedAt >= SKIP_LOCK_MS;
  }

  function onFlash(card) {
    const r = card.hero.rarity;
    const color = RARITY[r].color;
    const pop = card.pop;
    const n = r === 'mythical' ? 130 : r === 'legendary' ? 90 : r === 'epic' ? 55 : 25;
    const speed = r === 'mythical' ? 520 : r === 'legendary' ? 420 : r === 'epic' ? 320 : 220;
    particles.burst(card.x, card.y, color, n, speed, (CARD_W / 2) * pop, (CARD_H / 2) * pop);
    if (r === 'mythical') {
      lightning.strike(card.x, card.y - (CARD_H / 2) * pop, 0xff3c6e);
      hapticImpact('heavy');
    } else if (r === 'legendary') {
      lightning.strike(card.x, card.y - (CARD_H / 2) * pop, 0xffe7a0);
      hapticImpact('heavy');
    } else if (r === 'epic') {
      hapticImpact('medium');
    }
    if (r !== 'rare') {
      flash.tint = color;
      flash.alpha = r === 'mythical' ? 0.75 : r === 'legendary' ? 0.55 : 0.21;
      shake = r === 'mythical' ? 20 : r === 'legendary' ? 14 : 5;
    }
  }

  function summon(n, forced, opts = {}) {
    if (crystalPullPending) cancelPendingCrystalPull();
    if (busy) return;
    hapticImpact('light');
    stopWaveSweep();
    for (const c of cards) c.destroy({ children: true });
    const rarities = forced ?? gacha.pull(n);
    n = rarities.length;
    cards = rarities.map((rarity, i) => {
      const card = new Card(pickHero(pools[shardId], rarity), shared, onFlash, faceOfSet(setId));
      card.setLabelGap(layout.labelGap ?? 6);
      card.setLabelStyle(layout.labelStyle);
      const pos = slotPosition(i, n);
      card.position.set(pos.x, pos.y);
      card.eventMode = 'static';
      card.cursor = 'pointer';
      card.hitArea = { contains(x, y) { return x >= -CARD_W / 2 && x <= CARD_W / 2 && y >= -CARD_H / 2 && y <= CARD_H / 2; } };
      card.on('pointerdown', () => {
        if (!card.done || card.spent) return;
        if (zoomIsOpen()) return;
        if (!consumeClickCooldown()) return;
        zoomJustOpened = true;
        zoomOpen(card);
      });
      // Массовое открытие по клику (card.appearClick) — только щелчок, обычное появление по одной — card_appear.
      card.onAppear = (c) => (c.appearClick ? playCardRevealClickAudio() : playCardAppearAudio());
      cardLayer.addChild(card);
      return card;
    });
    if (!forced) {
      for (const c of cards) if (c.hero.rarity === 'legendary' && ++legCount % LEG_PAUSE_EVERY === 0) c.legPause = true;
    }
    if (!forced) collection.record(COLLECTION_SET, cards.map((c) => c.hero));
    renderStats();
    setBusy(true);
    nextIdx = 0;
    if (slotReveal && n === 10) slotReveal = { mode: opts.instantWave ? 'wave' : 'seq', t: 0, started10: false, leftShown: false };
    if (opts.instantWave && n > 1) {
      startWaveReveal();
      return;
    }
    stopWaveSweep();
    if (n > 1 && !forced) multiCount++;
    slowAt = n > 1 && !forced && multiCount % SLOW_EVERY === 0 ? randInt(...SLOW_GAP) : Infinity;
    advanceQueue();
  }

  let nextIdx = 0;
  const SLOW_EVERY = 3;
  const SLOW_GAP = [3, 6];
  const SLOW_FACTOR = 1.5;
  const LEG_PAUSE_EVERY = 5;
  const LEG_PAUSE = 0.9;
  let multiCount = 0;
  let legCount = 0;
  let slowAt = Infinity;
  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  function advanceQueue() {
    while (nextIdx < cards.length) {
      const prev = cards[nextIdx - 1];
      if (prev && prev.t < prev.handoff) return;
      let delay = 0;
      if (prev && nextIdx === slowAt) {
        delay = prev.handoff * (SLOW_FACTOR - 1);
        slowAt += randInt(...SLOW_GAP);
      }
      const card = cards[nextIdx++];
      if (card.legPause) delay += LEG_PAUSE;
      cardLayer.addChild(card);
      card.start({ delay });
    }
  }

  // ── Волна свечений: вся десятка сразу после скипа кристалла кликом ─────────
  // Все 10 карт сразу стоят в своих слотах рубашкой, затем слева направо и
  // сверху вниз по ним пробегает волна: каждая карта раскрывается со свечением
  // своей редкости и вспышкой частиц (onFlash), плюс световая полоса по сетке.
  const GLOW_WAVE_STEP = 0.045;
  let waveSweep = null;

  function startWaveReveal() {
    nextIdx = cards.length;
    cards.forEach((card, i) => {
      cardLayer.addChild(card);
      card.visible = true;
      card.slot.alpha = 0.85;
      card.appearClick = true;
      card.start({ delay: i * GLOW_WAVE_STEP, fast: true, wave: true });
    });
    startWaveSweep();
  }

  function startWaveSweep() {
    stopWaveSweep();
    if (!cards.length) return;
    const xs = cards.map((c) => c.x);
    const ys = cards.map((c) => c.y);
    const left = Math.min(...xs) - CARD_W / 2;
    const right = Math.max(...xs) + CARD_W / 2;
    const top = Math.min(...ys) - CARD_H / 2;
    const bottom = Math.max(...ys) + CARD_H / 2;
    const sweep = new Sprite(shared.glow);
    sweep.anchor.set(0.5);
    sweep.blendMode = 'add';
    sweep.eventMode = 'none';
    sweep.tint = 0xdff4ff;
    sweep.width = (right - left) * 0.55;
    sweep.height = (bottom - top) * 1.25;
    sweep.alpha = 0;
    sweep.y = (top + bottom) / 2;
    cardLayer.addChild(sweep);
    const lastDelay = (cards.length - 1) * GLOW_WAVE_STEP;
    waveSweep = { sprite: sweep, t: 0, dur: lastDelay + 0.3, from: left - sweep.width * 0.3, to: right + sweep.width * 0.3 };
  }

  function stopWaveSweep() {
    if (!waveSweep) return;
    waveSweep.sprite.destroy();
    waveSweep = null;
  }

  function updateWaveSweep(dt) {
    if (!waveSweep) return;
    const w = waveSweep;
    w.t += dt;
    const p = Math.min(1, w.t / w.dur);
    w.sprite.x = w.from + (w.to - w.from) * p;
    w.sprite.alpha = 0.55 * Math.sin(Math.PI * p);
    if (p >= 1) stopWaveSweep();
  }

  const SKIP_WAVE_START = 0.15;
  const WAVE_STEP = 0.05;

  function skip() {
    hapticImpact('light');
    if (slotReveal && slotReveal.mode === 'seq') slotReveal = { mode: 'skip', t: 0 };
    cards.forEach((c, i) => {
      if (c.revealing) return;
      const diagonal = (i % GRID.cols) + Math.floor(i / GRID.cols);
      const delay = c.hero.rarity === 'legendary' || c.started ? 0 : SKIP_WAVE_START + diagonal * WAVE_STEP;
      c.appearClick = true;
      c.start({ delay, fast: true });
    });
    nextIdx = cards.length;
  }

  // Глобальный мораторий между кликами, чтобы нельзя было прокликивать события.
  const CLICK_COOLDOWN_MS = 1500;
  let lastActionClickAt = -Infinity;
  function consumeClickCooldown() {
    const now = performance.now();
    if (now - lastActionClickAt < CLICK_COOLDOWN_MS) return false;
    lastActionClickAt = now;
    return true;
  }

  app.canvas.addEventListener('pointerdown', () => {
    // Клик по экрану во время анимации кристалла — скип к взрыву.
    if (crystalPullPending && activeCrystalVfx && activeCrystalVfx.playing) {
      if (performance.now() - crystalPlayAt >= CRYSTAL_SKIP_ARM_MS && consumeClickCooldown()) {
        activeCrystalVfx.skipToExplosion();
        skipCrystalAudio();
      }
      return;
    }
    if (zoomJustOpened) { zoomJustOpened = false; return; }
    if (zoomIsOpen()) {
      if (!consumeClickCooldown()) return;
      zoomClose();
      return;
    }
    if (canSkip()) {
      if (!consumeClickCooldown()) return;
      skip();
    }
  });
  // ── VFX-кнопки кристаллов = вскрытие десятки своего осколка ─────────────────
  // Клик: стереть поле → проиграть VFX → по окончании VFX появляется первая карта
  // и десятка открывается как обычно. Пока идёт открытие, повторные клики игнорируются.
  const crystalVfxByShard = { ancient: crystalVfx, mythical: crystalRedVfx, void: crystalVoidVfx, zircon: crystalZirconVfx };
  let crystalPullSeq = 0;
  let crystalPullPending = false;
  let activeCrystalVfx = null;
  let crystalPlayAt = 0;
  const CRYSTAL_SKIP_ARM_MS = 80;

  function stopAllCrystalVfx() {
    stopCrystalAudio();
    crystalVfx.stop();
    crystalRedVfx.stop();
    crystalVoidVfx.stop();
    crystalZirconVfx.stop();
  }

  function clearCardField() {
    zoomClose(true);
    for (const c of cards) c.destroy({ children: true });
    cards = [];
    nextIdx = 0;
    stopWaveSweep();
  }

  function startCrystalTenPull(shard, effect, count = 10) {
    // Во время VFX или открытия десятки кнопки не срабатывают и не перезапускают открытие.
    if (busy || crystalPullPending) return;
    if (!consumeClickCooldown()) return;
    const seq = ++crystalPullSeq;
    stopAllCrystalVfx();
    clearCardField();
    applyShard(shard);
    crystalPullPending = true;
    activeCrystalVfx = effect;
    crystalPlayAt = performance.now();
    // Разблокируем Web Audio синхронно на жесте пользователя, а сам звук запускаем в onStart,
    // ровно когда текстуры кристалла готовы и анимация реально стартует.
    unlockCrystalAudio();
    setBusy(true);
    // Каждое открытие через слот/пикер: слот полностью прячется (без полупрозрачного «призрака»
    // busy-состояния) и возвращается как «12-я карта» во время раскрытия десятки.
    crystalSlots.hideUntilReveal();
    slotReveal = { mode: 'seq', t: 0, started10: false, leftShown: false, single: count === 1 };
    hapticImpact('light');
    const onStart = () => {
      if (seq !== crystalPullSeq) return;
      crystalPlayAt = performance.now();
      playCrystalAudio();
    };
    const finish = (info) => {
      if (seq !== crystalPullSeq) return;
      crystalPullPending = false;
      activeCrystalVfx = null;
      setBusy(false);
      // x1 (левый слот): одна карта сразу в увеличенном виде, с полным появлением.
      if (count === 1) {
        summonSingleZoom();
        return;
      }
      // Скип кликом: вся десятка сразу, с волной свечений. Без скипа — обычное открытие по одной.
      summon(10, undefined, { instantWave: !!(info && info.skipped) });
    };
    effect.play(finish, onStart).catch((err) => {
      console.error('Crystal VFX:', err);
      finish();
    });
  }

  // ── Правый слот как «12-я карта» после первого открытия из стартового пикера ─────────────
  // Места: 10 карт, левое место рядом с 10-й картой = 11-е (пустое), правый слот = 12-е.
  // При каждом открытии через слот или пикер слот скрыт с момента тапа и появляется по логике
  // раскрытия карт.
  const SLOT_CARD_INDEX = 11;
  let slotReveal = null; // { mode: 'seq' | 'wave' | 'skip', t, started10 }

  function startPickerPull(shard) {
    startCrystalTenPull(shard, crystalVfxByShard[shard], shard === 'ancient' ? 1 : 10);
  }

  function showSlotAsCard(fast, clickSound) {
    if (!slotReveal) return;
    const doubleSpeed = !slotReveal.single;
    slotReveal = null;
    crystalSlots.revealLeftAsCard(fast, doubleSpeed);
    crystalSlots.revealAsCard(fast, doubleSpeed);
    if (clickSound) playCardRevealClickAudio();
    else playCardAppearAudio();
  }

  // Левый слот — «11-я карта»: место слева от 10-й карты.
  function showLeftSlotAsCard(fast, clickSound) {
    if (!slotReveal || slotReveal.leftShown) return;
    slotReveal.leftShown = true;
    crystalSlots.revealLeftAsCard(fast, !slotReveal.single);
    if (clickSound) playCardRevealClickAudio();
    else playCardAppearAudio();
  }

  const LEFT_SLOT_CARD_INDEX = 10;

  function updateSlotReveal(dt) {
    const sr = slotReveal;
    if (!sr || crystalPullPending) return;
    // x1: слоты возвращаются, когда закрыт увеличенный просмотр одной карты.
    if (sr.single) return;
    if (cards.length < 10) return;
    if (sr.mode === 'wave') {
      // Волна свечений после скипа кристалла: слот встаёт в волну на своём месте (индекс 11).
      sr.t += dt;
      const tenthWave = 9 * GLOW_WAVE_STEP;
      if (sr.t >= tenthWave + (LEFT_SLOT_CARD_INDEX - 9) * GLOW_WAVE_STEP / 2) showLeftSlotAsCard(true, true);
      if (sr.t >= tenthWave + (SLOT_CARD_INDEX - 9) * GLOW_WAVE_STEP / 2) showSlotAsCard(true, true);
      return;
    }
    if (sr.mode === 'skip') {
      // Клик-скип: диагональная волна, диагональ слота = колонка 2 + ряд 3.
      sr.t += dt;
      const diagOf = (i) => (i % GRID.cols) + Math.floor(i / GRID.cols);
      const tenthSkip = SKIP_WAVE_START + diagOf(9) * WAVE_STEP;
      const slotSkip = (i) => {
        const original = SKIP_WAVE_START + diagOf(i) * WAVE_STEP;
        return original > tenthSkip ? tenthSkip + (original - tenthSkip) / 2 : original;
      };
      if (sr.t >= slotSkip(LEFT_SLOT_CARD_INDEX)) showLeftSlotAsCard(true, true);
      if (sr.t >= slotSkip(SLOT_CARD_INDEX)) showSlotAsCard(true, true);
      return;
    }
    // Последовательное раскрытие: 11-е место пустое, поэтому слот (12-е) стартует через два
    // интервала передачи после начала 10-й карты — как если бы 11-я карта была.
    const tenth = cards[9];
    if (!tenth || !tenth.started) return;
    if (!sr.started10) {
      sr.started10 = true;
      sr.t = 0;
      sr.gap = tenth.handoff;
    }
    sr.t += dt;
    if (sr.t >= sr.gap / 2) showLeftSlotAsCard(false, false);
    if (sr.t >= sr.gap) showSlotAsCard(false, false);
  }

  // Обычные кнопки открытия во время VFX отменяют ожидающую десятку,
  // чтобы она не появилась поверх нового открытия после конца анимации.
  function cancelPendingCrystalPull() {
    if (!crystalPullPending) return;
    crystalPullSeq++;
    crystalPullPending = false;
    activeCrystalVfx = null;
    stopAllCrystalVfx();
    setBusy(false);
    if (slotReveal) showSlotAsCard(true, false);
  }

  // Стартовая загрузка: ждём, пока основная база скачается и прогреется, только потом создаём пикер.
  preloadCrystalAudio();
  preloadCardAppearAudio();
  await runStartupLoader({
    effects: [crystalVfx, crystalRedVfx, crystalVoidVfx, crystalZirconVfx],
    audio: [preloadCrystalAudio, preloadCardAppearAudio],
  });

  crystalSlots = createCrystalSlots({
    onTap: (shard) => startCrystalTenPull(shard, crystalVfxByShard[shard], shard === 'zircon' || shard === 'ancient' ? 1 : 10),
    onTapSingle: (shard) => startCrystalTenPull(shard, crystalVfxByShard[shard], 1),
    onPick: (shard) => startPickerPull(shard),
    haptic: hapticImpact,
  });
  layoutCrystalSlots();

  ui.double.addEventListener('change', () => {
    for (const shard of Object.values(SHARDS)) shard.gacha.state.double = ui.double.checked;
    renderStats();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || collection.isOpen || settingsDrawer.isOpen || sideDrawers?.isLeftOpen) return;
    if (e.target instanceof Element && e.target.closest('#side-tabs')) return;
    if (!consumeClickCooldown()) return;
    if (zoomIsOpen()) { zoomClose(); return; }
    if (!busy) summon(10);
    else if (canSkip()) skip();
  });
  // Любой первый жест пользователя разблокирует общий AudioContext (в т.ч. открытие по пробелу).
  window.addEventListener('pointerdown', unlockCrystalAudio, { capture: true });
  window.addEventListener('keydown', unlockCrystalAudio, { capture: true });
  // Предзагружаем текстуры всех трёх кристаллов и осколков в фоне сразу на старте,
  // чтобы первое вскрытие не ждало скачивания PNG и не рассинхронизировалось со звуком.
  Promise.allSettled([crystalVfx.load(), crystalRedVfx.load(), crystalVoidVfx.load(), crystalZirconVfx.load()]);
  applyShard(shardId, false);

  sideDrawers = createSideDrawers({
    collection,
    settingsDrawer,
    openCollection: () => collection.open(COLLECTION_SET),
    beginCollectionDrag: () => collection.beginDrag(COLLECTION_SET),
    isBlocked: () => busy || zoomIsOpen(),
  });

  // ── Swipe: left opens the collection, right closes it ─────────────────────
  const SWIPE_MIN_DX = 65;
  const SWIPE_AXIS_RATIO = 1.4;
  const SWIPE_MAX_MS = 700;
  let swipe = null;
  let swipeSuppressUntil = 0;
  const swipeVelocity = createVelocity('x');

  const isInteractiveTarget = (t) =>
    t instanceof Element && Boolean(t.closest('button, input, label, select, a, textarea, #settings-drawer, #settings-scrim, #left-drawer'));

  window.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    swipe = null;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;
    if (sideDrawers?.isLeftOpen) return;
    swipe = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
      collectionWasOpen: collection.isOpen,
      zoomWasOpen: zoomIsOpen(),
      axis: null,
      pulling: false,
      closing: false,
    };
    swipeVelocity.reset(e);
  }, CAPTURE_PASSIVE);

  window.addEventListener('pointermove', (e) => {
    const s = swipe;
    if (!s || s.id !== e.pointerId) return;
    swipeVelocity.add(e);
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      s.axis = Math.abs(dx) > Math.abs(dy) * SWIPE_AXIS_RATIO ? 'x' : 'y';
    }
    if (s.axis !== 'x') return;
    if (s.collectionWasOpen) {
      if (dx <= 0 && !s.closing) return;
      if (!s.closing) {
        if (!collection.beginCloseDrag()) return;
        s.closing = true;
        capturePointer(document.getElementById('collection'), e.pointerId);
      }
      collection.dragClose(dx);
      return;
    }
    if (s.pulling) {
      collection.dragOpen(dx);
      return;
    }
    if (s.zoomWasOpen || busy || dx >= 0) return;
    if (collection.isOpen) return;
    if (zoomIsOpen()) zoomClose(true);
    if (!collection.beginDrag(COLLECTION_SET)) return;
    s.pulling = true;
    capturePointer(document.getElementById('collection'), e.pointerId);
    collection.dragOpen(dx);
  }, CAPTURE_PASSIVE);

  window.addEventListener('pointerup', (e) => {
    const s = swipe;
    if (s && s.id !== e.pointerId) return;
    swipe = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const dt = performance.now() - s.t;
    swipeVelocity.add(e);
    const velocity = swipeVelocity.get();

    if (s.pulling) {
      collection.dragOpen(dx);
      collection.endDrag(velocity);
      swipeSuppressUntil = performance.now() + 400;
      return;
    }

    if (s.closing) {
      collection.dragClose(dx);
      collection.endCloseDrag(velocity);
      swipeSuppressUntil = performance.now() + 400;
      return;
    }

    const flick = Math.abs(velocity) >= FLICK_SPEED && Math.abs(dx) >= 18;
    if (dt > SWIPE_MAX_MS) return;
    if ((!flick && Math.abs(dx) < SWIPE_MIN_DX) || Math.abs(dx) <= Math.abs(dy) * SWIPE_AXIS_RATIO) return;

    if (s.collectionWasOpen) {
      if (dx > 0 && collection.isOpen) {
        collection.close();
        swipeSuppressUntil = performance.now() + 400;
      }
      return;
    }
    if (dx < 0 && !collection.isOpen && !s.zoomWasOpen && !busy) {
      // A swipe that began on a card may have zoomed it on pointerdown, undo that cleanly.
      if (zoomIsOpen()) zoomClose(true);
      collection.open(COLLECTION_SET);
      swipeSuppressUntil = performance.now() + 400;
    }
  }, CAPTURE_PASSIVE);

  window.addEventListener('touchmove', (e) => {
    if (swipe && (swipe.pulling || swipe.closing) && e.cancelable) e.preventDefault();
  }, { passive: false });

  window.addEventListener('pointercancel', (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    if (swipe.pulling) collection.endDrag(0, true);
    if (swipe.closing) collection.endCloseDrag(0, true);
    swipe = null;
  }, CAPTURE_PASSIVE);

  // Swallow the click / pointerdown that follows a completed swipe.
  const suppressAfterSwipe = (e) => {
    if (performance.now() < swipeSuppressUntil) {
      e.stopPropagation();
      e.preventDefault();
    }
  };
  window.addEventListener('click', suppressAfterSwipe, true);
  app.canvas.addEventListener('pointerdown', suppressAfterSwipe, true);

  // ── Zoom-просмотр карты ───────────────────────────────────────────────────────
  const ZOOM_FLY = 0.3;
  const ZOOM_DISMISS = 0.25;
  let zoomDismissFrom = 0;
  let zoomT = 0;
  let zoomFromX = 0, zoomFromY = 0;
  let zoomFromScale = 1;
  const DIM_HOLD = 4;
  const DIM_FADE = 0.35;
  const DIM_ALPHA = 0.25;

  const easeOutCubic = (x) => 1 - (1 - x) ** 3;
  let zoomJustOpened = false;

  function zoomTargetY() {
    if (!layout.portrait || !zoomCard) return H / 2;
    // Place the zoomed card top near the middle of row 1; card + label then end around row 4, above #ui.
    return (layout.zoomCardTop ?? 160) + (CARD_H / 2) * ZOOM_SCALE;
  }

  function zoomOpen(sourceCard) {
    zoomClose(true);
    hapticImpact('light');
    zoomCard = new Card(sourceCard.hero, shared, (c) => {
      const r = c.hero.rarity;
      const color = RARITY[r].color;
      const pop = c.pop;
      particles.burst(
        W / 2,
        H / 2,
        color,
        r === 'mythical' ? 130 : r === 'legendary' ? 90 : r === 'epic' ? 55 : 25,
        r === 'mythical' ? 520 : r === 'legendary' ? 420 : r === 'epic' ? 320 : 220,
        (CARD_W / 2) * pop * ZOOM_SCALE,
        (CARD_H / 2) * pop * ZOOM_SCALE,
      );
      if (r === 'epic') {
        flash.tint = color;
        flash.alpha = 0.21;
        shake = 5;
      }
    }, sourceCard.face, { uhd: sourceCard.hero.rarity === 'legendary' || sourceCard.hero.rarity === 'mythical' || sourceCard.hero.rarity === 'epic' || sourceCard.hero.rarity === 'rare' });

    zoomSource = sourceCard;
    zoomCard.setLabelGap(layout.labelGap ?? 6);
    zoomCard.setLabelStyle(layout.labelStyle);
    if (layout.zoomLabelScale) zoomCard.setLabelScale(layout.zoomLabelScale / ZOOM_SCALE);
    sourceCard.spent = true;
    sourceCard.dimWait = 0;
    sourceCard.dimFade = 0;
    sourceCard.alpha = DIM_ALPHA;
    sourceCard.eventMode = 'none';
    sourceCard.cursor = 'default';

    zoomFromX = sourceCard.x;
    zoomFromY = sourceCard.y;
    zoomFromScale = sourceCard.singleRest ? SINGLE_APPEAR_SCALE : 1;
    if (sourceCard.singleRest) sourceCard.alpha = 0;
    zoomCard.position.set(zoomFromX, zoomFromY);
    zoomCard.scale.set(zoomFromScale);
    zoomCard.portrait.alpha = 0;
    zoomCard.border.alpha = 0;
    zoomCard.stars.alpha = 0;
    zoomCard.suit.alpha = 0;
    zoomCard.label.alpha = 0;
    zoomCard.glow.alpha = RARITY[sourceCard.hero.rarity].spike.rest;
    zoomCard.spikes.alpha = RARITY[sourceCard.hero.rarity].spike.rest;
    zoomCard.white.alpha = 1;
    zoomCard.dissolve.alpha = 0;
    zoomCard.slot.alpha = 0;
    zoomLayer.addChild(zoomCard);
    zoomCard.visible = true;
    zoomPhase = 'fly';
    zoomT = 0;
  }

  // ── x1: одна карта из левого слота сразу в увеличенном виде ─────────────────
  // Карта появляется уже в размере zoom и проигрывает полное появление (с интро), как на сетке.
  // Её копия скрыта до закрытия просмотра; после закрытия она остаётся открытой в том же центре,
  // а оба слота кристаллов возвращаются с анимацией появления.
  let singleZoomActive = false;
  let singleZoomJumped = false;
  const SINGLE_APPEAR_SCALE = 1.7;
  const SINGLE_ZOOM_TWEEN = 0.1;

  /** Текущий масштаб x1-карты: 1.7, затем быстрый рост (0.1 с, ease-out) до полного zoom. */
  function singleZoomScale() {
    if (!singleZoomJumped) return SINGLE_APPEAR_SCALE;
    const p = Math.min(1, Math.max(0, (zoomCard.t - singleSettleStart(zoomCard)) / SINGLE_ZOOM_TWEEN));
    return SINGLE_APPEAR_SCALE + (ZOOM_SCALE - SINGLE_APPEAR_SCALE) * easeOutCubic(p);
  }

  /** x1-карта: всегда в центре обычного zoom-просмотра, поэтому скачок размера не сдвигает карту. */
  function placeSingleZoom() {
    if (!zoomCard) return;
    zoomCard.position.set(W / 2, zoomTargetY());
    zoomCard.scale.set(singleZoomScale());
  }

  /** x1-карта после закрытия просмотра остаётся в центре zoom в размере 1.7. */
  function placeSingleRest(card) {
    card.position.set(W / 2, layout.portrait ? (layout.zoomCardTop ?? 160) + (CARD_H / 2) * ZOOM_SCALE : H / 2);
    if (!card.flip) card.scale.set(SINGLE_APPEAR_SCALE);
    else {
      card.scale.x = (card.scale.x / card.baseScale) * SINGLE_APPEAR_SCALE;
      card.scale.y = SINGLE_APPEAR_SCALE;
    }
    card.baseScale = SINGLE_APPEAR_SCALE;
    card.setLabelScale(layout.zoomLabelScale ? layout.zoomLabelScale / ZOOM_SCALE : 1);
  }

  function restoreSingleRest(source) {
    if (!source || source.destroyed) return;
    placeSingleRest(source);
    source.alpha = 1;
    source.spent = false;
    source.dimWait = 0;
    source.dimFade = 0;
    source.eventMode = 'static';
    source.cursor = 'pointer';
  }

  /** Начало финальной фазы появления (settle) — сразу перед завершением и сканированием. */
  function singleSettleStart(card) {
    const p = card.phases;
    return p.intro + p.burn + p.white + p.color;
  }

  function summonSingleZoom() {
    stopWaveSweep();
    for (const c of cards) c.destroy({ children: true });
    const [rarity] = gacha.pull(1);
    const card = new Card(pickHero(pools[shardId], rarity), shared, onFlash, faceOfSet(setId));
    card.setLabelGap(layout.labelGap ?? 6);
    card.setLabelStyle(layout.labelStyle);
    card.singleRest = true;
    placeSingleRest(card);
    card.eventMode = 'static';
    card.cursor = 'pointer';
    card.hitArea = { contains(x, y) { return x >= -CARD_W / 2 && x <= CARD_W / 2 && y >= -CARD_H / 2 && y <= CARD_H / 2; } };
    card.on('pointerdown', () => {
      if (!card.done || card.spent) return;
      if (zoomIsOpen()) return;
      if (!consumeClickCooldown()) return;
      zoomJustOpened = true;
      zoomOpen(card);
    });
    card.onAppear = (c) => (c.appearClick ? playCardRevealClickAudio() : playCardAppearAudio());
    card.visible = false;
    cardLayer.addChild(card);
    cards = [card];
    nextIdx = 1;
    collection.record(COLLECTION_SET, [card.hero]);
    renderStats();
    setBusy(true);
    openSingleZoom(card);
  }

  function openSingleZoom(sourceCard) {
    zoomClose(true);
    hapticImpact('light');
    const uhd = ['legendary', 'mythical', 'epic', 'rare'].includes(sourceCard.hero.rarity);
    zoomCard = new Card(sourceCard.hero, shared, (c) => {
      // Вспышка как при обычном появлении на сетке, но в масштабе увеличенной карты.
      const r = c.hero.rarity;
      const color = RARITY[r].color;
      const pop = c.pop;
      const n = r === 'mythical' ? 130 : r === 'legendary' ? 90 : r === 'epic' ? 55 : 25;
      const speed = r === 'mythical' ? 520 : r === 'legendary' ? 420 : r === 'epic' ? 320 : 220;
      particles.burst(c.x, c.y, color, n, speed * Math.sqrt(fxScale()), (CARD_W / 2) * pop * fxScale(), (CARD_H / 2) * pop * fxScale());
      if (r === 'mythical') {
        lightning.strike(c.x, c.y - (CARD_H / 2) * pop * fxScale(), 0xff3c6e);
        hapticImpact('heavy');
      } else if (r === 'legendary') {
        lightning.strike(c.x, c.y - (CARD_H / 2) * pop * fxScale(), 0xffe7a0);
        hapticImpact('heavy');
      } else if (r === 'epic') {
        hapticImpact('medium');
      }
      if (r !== 'rare') {
        flash.tint = color;
        flash.alpha = r === 'mythical' ? 0.75 : r === 'legendary' ? 0.55 : 0.21;
        shake = r === 'mythical' ? 20 : r === 'legendary' ? 14 : 5;
      }
    }, sourceCard.face, { uhd });
    zoomCard.onAppear = () => playCardAppearAudio();
    // Размер эффектов вспышки — по текущему размеру карты (до скачка x1-карта меньше полного zoom).
    const fxScale = () => Math.abs(zoomCard.scale.x) || ZOOM_SCALE;
    zoomSource = sourceCard;
    zoomCard.setLabelGap(layout.labelGap ?? 6);
    zoomCard.setLabelStyle(layout.labelStyle);
    if (layout.zoomLabelScale) zoomCard.setLabelScale(layout.zoomLabelScale / ZOOM_SCALE);
    sourceCard.spent = false;
    // x1: появление в центре zoom-просмотра, в 1,7 раза больше маленькой карты; до полного zoom —
    // быстрый рост на месте (0,1 с) в начале финальной фазы (settle), перед сканированием.
    singleZoomJumped = false;
    zoomLayer.addChild(zoomCard);
    placeSingleZoom();
    zoomCard.start({ fast: false });
    zoomPhase = 'reveal';
    zoomT = 0;
    singleZoomActive = true;
  }

  /** Закрытие x1-просмотра: показать карту открытой на сетке и вернуть слоты кристаллов. */
  function finishSingleZoom(source) {
    if (!singleZoomActive) return;
    singleZoomActive = false;
    if (source && !source.destroyed && cards.includes(source)) {
      placeSingleRest(source);
      source.visible = true;
      source.start({ fast: false });
      source.t = source.total;
      source.appeared = true;
      source.flashed = true;
      source.update(0);
    }
    if (slotReveal && slotReveal.single) {
      slotReveal = null;
      crystalSlots.revealLeftAsCard(false);
      crystalSlots.revealAsCard(false);
      playCardAppearAudio();
    }
  }

  function zoomClose(instant = false) {
    if (!zoomCard) return;
    if (instant) {
      const src = zoomSource;
      zoomLayer.removeChild(zoomCard);
      zoomCard.destroy({ children: true });
      zoomCard = null;
      zoomPhase = null;
      zoomSource = null;
      if (singleZoomActive) finishSingleZoom(src);
      else if (src && src.singleRest) restoreSingleRest(src);
      return;
    }
    const r = zoomCard.hero.rarity;
    const color = RARITY[r].color;
    // x1 до скачка меньше полного zoom — закрытие и его частицы от текущего размера.
    const zs = singleZoomActive ? (Math.abs(zoomCard.scale.x) || ZOOM_SCALE) : ZOOM_SCALE;
    zoomDismissFrom = zs;
    const bx = singleZoomActive ? zoomCard.x : W / 2;
    const by = singleZoomActive ? zoomCard.y : H / 2;
    particles.burst(bx, by, color, 60, 300, CARD_W * zs * 0.4, CARD_H * zs * 0.4);
    zoomPhase = 'dismiss';
    zoomT = 0;
  }

  function zoomIsOpen() { return zoomCard !== null; }

  function zoomUpdate(dt) {
    if (!zoomCard) return;
    zoomT += dt;

    if (zoomPhase === 'fly') {
      const p = Math.min(zoomT / ZOOM_FLY, 1);
      const e = easeOutCubic(p);
      zoomCard.x = zoomFromX + (W / 2 - zoomFromX) * e;
      zoomCard.y = zoomFromY + (zoomTargetY() - zoomFromY) * e;
      zoomCard.scale.set(zoomFromScale + (ZOOM_SCALE - zoomFromScale) * e);
      if (p >= 1) {
        zoomCard.position.set(W / 2, zoomTargetY());
        zoomCard.scale.set(ZOOM_SCALE);
        zoomCard.portrait.alpha = 0;
        zoomCard.border.alpha = 0;
        zoomCard.stars.alpha = 0;
        zoomCard.suit.alpha = 0;
        zoomCard.label.alpha = 0;
        zoomCard.white.alpha = 0;
        zoomCard.dissolve.alpha = 0;
        zoomCard.slot.alpha = 0;
        zoomCard.flashed = false;
        zoomCard.started = false;
        zoomCard.t = 0;
        zoomCard.start({ fast: false, skipIntro: true, zoom: true });
        zoomPhase = 'reveal';
        zoomT = 0;
      }
      return;
    }

    if (zoomPhase === 'reveal') {
      zoomCard.update(dt);
      if (singleZoomActive) {
        // Быстрый рост до максимального размера в начале финальной фазы, перед сканированием.
        if (!singleZoomJumped && zoomCard.t >= singleSettleStart(zoomCard)) singleZoomJumped = true;
        placeSingleZoom();
      } else {
        zoomCard.scale.set(ZOOM_SCALE);
      }
      if (zoomCard.done && (!singleZoomActive || zoomCard.t >= singleSettleStart(zoomCard) + SINGLE_ZOOM_TWEEN)) zoomCard.startHiresScan();
      return;
    }

    if (zoomPhase === 'dismiss') {
      const p = Math.min(zoomT / ZOOM_DISMISS, 1);
      zoomCard.alpha = 1 - p;
      zoomCard.scale.set((zoomDismissFrom || ZOOM_SCALE) * (1 - p * 0.3));
      if (p >= 1) {
        zoomLayer.removeChild(zoomCard);
        zoomCard.destroy({ children: true });
        zoomCard = null;
        zoomPhase = null;
        if (zoomSource) {
          if (singleZoomActive) finishSingleZoom(zoomSource);
          else if (zoomSource.singleRest) restoreSingleRest(zoomSource);
          else zoomSource.dimWait = DIM_HOLD;
          zoomSource = null;
        }
      }
    }
  }

  function updateDim(dt) {
    for (const card of cards) {
      if (card.dimWait > 0) {
        card.dimWait -= dt;
        if (card.dimWait > 0) continue;
        card.dimWait = 0;
        card.dimFade = DIM_FADE;
      }
      if (!(card.dimFade > 0)) continue;
      card.dimFade -= dt;
      const p = 1 - Math.max(0, card.dimFade) / DIM_FADE;
      card.alpha = DIM_ALPHA + (1 - DIM_ALPHA) * p;
      if (card.dimFade > 0) continue;
      card.dimFade = 0;
      card.alpha = 1;
      card.spent = false;
      card.eventMode = 'static';
      card.cursor = 'pointer';
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) app.ticker.lastTime = performance.now();
  });

  if (import.meta.env.DEV) {
    window.__cardPos = () => cards.map((c) => [c.x, c.y]);
    window.__cardDetails = () => {
      const rect = (o) => { const b = o.getBounds(); return [b.x, b.y, b.width, b.height].map((v) => +v.toFixed(1)); };
      return { cards: cards.map((c) => ({ x: c.x, y: c.y, sx: +c.scale.x.toFixed(3), sy: +c.scale.y.toFixed(3), alpha: +c.alpha.toFixed(2), visible: c.visible, single: !!c.singleRest, face: c.face, label: +c.label.scale.y.toFixed(3), body: rect(c.border), labelRect: rect(c.label) })), cardLayer: cardLayer.children.length, zoomLayer: zoomLayer.children.length };
    };
    window.__summon = (rarities) => summon(rarities.length, rarities);
    window.__speed = 1;
    window.__zoom = () => zoomCard ? { phase: zoomPhase, single: singleZoomActive, jumped: singleZoomJumped, scale: +zoomCard.scale.x.toFixed(3), x: zoomCard.x, y: zoomCard.y, t: +zoomCard.t.toFixed(3), settle: +singleSettleStart(zoomCard).toFixed(3), total: +zoomCard.total.toFixed(3), done: zoomCard.done, scan: !!zoomCard.scan, rarity: zoomCard.hero.rarity, labelScale: +zoomCard.label.scale.y.toFixed(3) } : null;
    window.__faces = () =>
      cards.map((c) => ({ key: c.hero.key, face: c.face, name: c.hero.name, joke: c.hero.joke, label: c.label.text, suit: c.hero.suit, rarity: c.hero.rarity, tier: c.hero.tier, sx: +c.scale.x.toFixed(3), spent: !!c.spent, alpha: +c.alpha.toFixed(2), visible: c.visible }));
    window.__cards = () =>
      cards.map((c) => {
        if (!c.started) return `${c.hero.rarity}:wait`;
        if (c.t < 0) return `${c.hero.rarity}:in ${(-c.t).toFixed(2)}s${c.fast ? ' fast' : ''}`;
        return `${c.hero.rarity}:${c.done ? 'done' : 't=' + c.t.toFixed(2)}${c.fast ? ' fast' : ''}${c.flashed ? '+flash' : ''}`;
      });
  }

  // Keep application updates running, but give drawer animations the compositor and GPU.
  // The last rendered frame remains visible underneath the drawer.
  const drawerElements = ['collection', 'left-drawer', 'settings-drawer'].map((id) => document.getElementById(id));
  const originalApplicationRender = app.render;
  const renderApplication = originalApplicationRender.bind(app);
  let lastDrawerRender = 0;
  let drawerWasActive = false;
  app.render = () => {
    const [col, leftDrawer, settings] = drawerElements;
    const active = !col.hidden || !leftDrawer.hidden ||
      settings.classList.contains('is-open') || settings.classList.contains('is-moving');
    const now = performance.now();
    if (active && !busy) {
      drawerWasActive = true;
      if (!lastDrawerRender) {
        lastDrawerRender = now;
        renderApplication();
        return;
      }
      // Background remains subtly alive while an open drawer is idle.
      const moving = col.classList.contains('is-moving') || leftDrawer.classList.contains('is-moving') ||
        settings.classList.contains('is-moving');
      if (moving || now - lastDrawerRender < 100) return;
    } else if (drawerWasActive) {
      drawerWasActive = false;
      lastDrawerRender = 0;
      renderApplication();
      return;
    }
    if (active && !busy) lastDrawerRender = now;
    else lastDrawerRender = 0;
    renderApplication();
  };

  app.ticker.remove(originalApplicationRender, app);
  app.ticker.add(app.render, app, -25);

  app.ticker.add((ticker) => {
    const speed = import.meta.env.DEV ? (window.__speed || 1) : 1;
    const dt = Math.min(ticker.deltaMS / 1000, 0.05) * speed;
    bg.update(dt);
    particles.update(dt);
    lightning.update(dt);
    zoomUpdate(dt);
    updateDim(dt);
    sideDrawers?.sync();

    for (const c of cards) c.update(dt);
    updateWaveSweep(dt);
    advanceQueue();
    updateSlotReveal(dt);
    if (busy && !crystalPullPending && !singleZoomActive && cards.every((c) => c.done)) setBusy(false);
    const cursor = zoomIsOpen() ? 'pointer' : canSkip() ? 'pointer' : '';
    if (app.canvas.style.cursor !== cursor) app.canvas.style.cursor = cursor;

    flash.alpha = Math.max(0, flash.alpha - dt * 2.2);
    crystalVfx.update(dt);
    crystalRedVfx.update(dt);
    crystalVoidVfx.update(dt);
    crystalZirconVfx.update(dt);
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 40);
      root.position.set(root.baseX + (Math.random() - 0.5) * shake, root.baseY + (Math.random() - 0.5) * shake);
    } else {
      root.position.set(root.baseX, root.baseY);
    }
  });
}

