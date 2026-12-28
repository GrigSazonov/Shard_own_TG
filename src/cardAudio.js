// Звуки маленьких карт на сетке.
//
// card_appear.wav (~0.33 с) — обычное последовательное появление карт в десятке (по одной).
// Громкость APPEAR_VOLUME = 0.1.
//
// card_reveal_click.wav (~0.041 с) — щелчок, вырезанный из конца card_appear.wav (292.6–333.3 мс).
// Играет вместо card_appear при массовом открытии по клику:
//   • скип открытия десятки кликом (skip() в main.js, карты по диагоналям);
//   • волна всей десятки после скипа кристалла кликом (startWaveReveal()).
// Карта помечается card.appearClick = true, и onAppear в main.js выбирает звук.
//
// Полифония: на каждое появление — свой AudioBufferSourceNode, поэтому наложения не обрывают друг друга.
// Если несколько карт появляются в одном кадре / в пределах SAME_TICK_MS (например, две карты одной
// диагонали при скипе), звук играется один раз, чтобы одинаковые копии не складывались по громкости.
// Контекст Web Audio общий с crystalAudio.js, поэтому разблокировка по клику общая.

import { getCrystalAudioContext } from './crystalAudio.js';

const SAME_TICK_MS = 30;
const POOL_SIZE = 6;

function makeSound(src, volume) {
  const s = {
    src,
    volume,
    buffer: null,
    bufferPromise: null,
    lastPlayedAt: -Infinity,
    pool: [],
    poolIdx: 0,
  };
  return s;
}

const appear = makeSound('assets/sfx/card_appear.wav', 0.1);
const revealClick = makeSound('assets/sfx/card_reveal_click.wav', 0.2);

function url(s) {
  return (import.meta.env.BASE_URL || './') + s.src;
}

function loadBuffer(s) {
  const c = getCrystalAudioContext();
  if (!c || s.bufferPromise) return s.bufferPromise;
  s.bufferPromise = fetch(url(s))
    .then((r) => r.arrayBuffer())
    .then((ab) => new Promise((resolve, reject) => {
      const p = c.decodeAudioData(ab, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    }))
    .then((buf) => { s.buffer = buf; return buf; })
    .catch(() => { s.bufferPromise = null; return null; });
  return s.bufferPromise;
}

function ensurePool(s) {
  if (s.pool.length) return;
  for (let i = 0; i < POOL_SIZE; i++) {
    try {
      const a = new Audio(url(s));
      a.preload = 'auto';
      a.volume = s.volume;
      a.load();
      s.pool.push(a);
    } catch {}
  }
}

/** Предзагрузка обоих звуков рядом с preloadCrystalAudio(). */
export function preloadCardAppearAudio() {
  ensurePool(appear);
  ensurePool(revealClick);
  return Promise.all([
    loadBuffer(appear) || Promise.resolve(null),
    loadBuffer(revealClick) || Promise.resolve(null),
  ]);
}

function playWeb(c, s) {
  const src = c.createBufferSource();
  src.buffer = s.buffer;
  let out = src;
  if (s.volume !== 1) {
    const g = c.createGain();
    g.gain.value = s.volume;
    src.connect(g);
    out = g;
  }
  out.connect(c.destination);
  src.onended = () => {
    try { src.disconnect(); } catch {}
    if (out !== src) { try { out.disconnect(); } catch {} }
  };
  src.start(0);
}

function playEl(s) {
  ensurePool(s);
  if (!s.pool.length) return;
  // Берём свободный элемент пула, иначе самый давний по кругу.
  let a = s.pool.find((x) => x.paused || x.ended);
  if (!a) {
    a = s.pool[s.poolIdx];
    s.poolIdx = (s.poolIdx + 1) % s.pool.length;
  }
  try { a.volume = s.volume; } catch {}
  try { a.currentTime = 0; } catch {}
  try {
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

function play(s) {
  const now = performance.now();
  if (now - s.lastPlayedAt < SAME_TICK_MS) return;
  s.lastPlayedAt = now;

  const c = getCrystalAudioContext();
  if (c && s.buffer && c.state === 'running') {
    try { playWeb(c, s); return; } catch {}
  }
  if (c) {
    if (c.state !== 'running') {
      try {
        const p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
    if (!s.buffer) loadBuffer(s);
  }
  playEl(s);
}

/** Появление одной маленькой карты при обычном последовательном открытии. */
export function playCardAppearAudio() {
  play(appear);
}

/** Щелчок раскрытия маленькой карты при массовом открытии десятки по клику. */
export function playCardRevealClickAudio() {
  play(revealClick);
}
