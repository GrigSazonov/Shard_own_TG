// Звук появления маленькой карты на сетке (card_appear.wav, ~0.33 с).
// Играет в момент, когда карта начинает свою анимацию появления (t пересекает 0):
// в обычной десятке — по одной, в волне после скипа кристалла — с шагом GLOW_WAVE_STEP,
// при скипе открытия кликом — по диагоналям.
//
// Полифония: на каждое появление — свой AudioBufferSourceNode, поэтому наложения не обрывают друг друга.
// Если несколько карт появляются в одном кадре / в пределах SAME_TICK_MS (например, две карты одной
// диагонали при скипе), звук играется один раз, чтобы одинаковые копии не складывались по громкости.
// Контекст Web Audio общий с crystalAudio.js, поэтому разблокировка по клику общая.

import { getCrystalAudioContext } from './crystalAudio.js';

const SRC = 'assets/sfx/card_appear.wav';
const VOLUME = 1;
const SAME_TICK_MS = 30;
const POOL_SIZE = 6;

let buffer = null;
let bufferPromise = null;
let lastPlayedAt = -Infinity;
let pool = [];
let poolIdx = 0;

function url() {
  return (import.meta.env.BASE_URL || './') + SRC;
}

function loadBuffer() {
  const c = getCrystalAudioContext();
  if (!c || bufferPromise) return bufferPromise;
  bufferPromise = fetch(url())
    .then((r) => r.arrayBuffer())
    .then((ab) => new Promise((resolve, reject) => {
      const p = c.decodeAudioData(ab, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    }))
    .then((buf) => { buffer = buf; return buf; })
    .catch(() => { bufferPromise = null; return null; });
  return bufferPromise;
}

function ensurePool() {
  if (pool.length) return;
  for (let i = 0; i < POOL_SIZE; i++) {
    try {
      const a = new Audio(url());
      a.preload = 'auto';
      a.volume = VOLUME;
      a.load();
      pool.push(a);
    } catch {}
  }
}

/** Предзагрузка рядом с preloadCrystalAudio(). */
export function preloadCardAppearAudio() {
  ensurePool();
  return loadBuffer() || Promise.resolve(null);
}

function playWeb(c) {
  const src = c.createBufferSource();
  src.buffer = buffer;
  let out = src;
  if (VOLUME !== 1) {
    const g = c.createGain();
    g.gain.value = VOLUME;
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

function playEl() {
  ensurePool();
  if (!pool.length) return;
  // Берём свободный элемент пула, иначе самый давний по кругу.
  let a = pool.find((x) => x.paused || x.ended);
  if (!a) {
    a = pool[poolIdx];
    poolIdx = (poolIdx + 1) % pool.length;
  }
  try { a.currentTime = 0; } catch {}
  try {
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

/** Появление одной маленькой карты. */
export function playCardAppearAudio() {
  const now = performance.now();
  if (now - lastPlayedAt < SAME_TICK_MS) return;
  lastPlayedAt = now;

  const c = getCrystalAudioContext();
  if (c && buffer && c.state === 'running') {
    try { playWeb(c); return; } catch {}
  }
  if (c) {
    if (c.state !== 'running') {
      try {
        const p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
    if (!buffer) loadBuffer();
  }
  playEl();
}
