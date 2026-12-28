// Звук открытия кристалла (crystal_opening.wav) для всех трёх VFX кристаллов.
//
// Тайминг файла: 0–0.666 с — цифровая тишина, затем щелчки/нагнетание,
// кульминация (взрыв) с пиком на 2.840 с, хвост до 3.717 с.
// Визуальный взрыв кристалла — на buildupEnd = 2.3 с.
// Поэтому воспроизведение стартует с START_AT = 2.840 − 2.3 = 0.540 с (это ещё тишина,
// ничего слышимого не обрезается), и пик взрыва звука попадает ровно на визуальный взрыв.
// При скипе кликом звук перематывается на SKIP_AT (чуть раньше начала кульминации, ~2.70 с)
// и ускоряется до SKIP_RATE, как и сама анимация (timeScale = 2).

const SRC = 'assets/sfx/crystal_open.wav';
const START_AT = 0.52;
const SKIP_AT = 2.72;
const SKIP_RATE = 1;
const FADE_IN_SEC = 1.4;
const FADE_IN_POW = 2.2;
const FADE_IN_START = 0.06;
const FADE_CURVE = Float32Array.from({ length: 64 }, (_, i) => FADE_IN_START + (1 - FADE_IN_START) * Math.pow(i / 63, FADE_IN_POW));

let audio = null;
let ctx = null;
let buffer = null;
let bufferPromise = null;
let source = null;
let gain = null;
let gen = 0;
let active = false;
let skipped = false;
let startedAt = 0;     // время старта текущего фрагмента (performance.now)
let startedFrom = 0;   // позиция в файле, с которой стартовал текущий фрагмент
let startedRate = 1;
let pendingSkip = false;
let elFadeRaf = 0;

function url() {
  return (import.meta.env.BASE_URL || './') + SRC;
}

function ensureAudio() {
  if (audio) return audio;
  try {
    audio = new Audio(url());
    audio.preload = 'auto';
    try { audio.preservesPitch = false; } catch {}
    try { audio.mozPreservesPitch = false; } catch {}
    try { audio.webkitPreservesPitch = false; } catch {}
    audio.load();
  } catch {
    audio = null;
  }
  return audio;
}

/** Общий AudioContext (его же использует звук появления карт, src/cardAudio.js). */
export function getCrystalAudioContext() {
  return ensureCtx();
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function loadBuffer() {
  const c = ensureCtx();
  if (!c || bufferPromise) return bufferPromise;
  bufferPromise = fetch(url())
    .then((r) => r.arrayBuffer())
    .then((ab) => new Promise((resolve, reject) => {
      // callback-форма работает и в старых WebView
      const p = c.decodeAudioData(ab, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    }))
    .then((buf) => { buffer = buf; return buf; })
    .catch(() => { bufferPromise = null; return null; });
  return bufferPromise;
}

/** Предзагрузка: декодируем в AudioBuffer (если есть Web Audio), иначе греем <audio>. */
export function preloadCrystalAudio() {
  ensureAudio();
  return loadBuffer() || Promise.resolve(null);
}

/** Разблокировка AudioContext синхронно в обработчике клика пользователя (важно для мобильных WebView). */
export function unlockCrystalAudio() {
  ensureAudio();
  const c = ensureCtx();
  if (c && c.state !== 'running') {
    try {
      const p = c.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }
  loadBuffer();
}

function webAudioReady() {
  return !!(ctx && buffer && ctx.state === 'running');
}

function stopSource() {
  if (source) {
    try { source.onended = null; source.stop(); } catch {}
    try { source.disconnect(); } catch {}
    source = null;
  }
}

function position() {
  if (!active) return 0;
  return startedFrom + ((performance.now() - startedAt) / 1000) * startedRate;
}

function startWeb(from, rate, fadeIn = false) {
  stopSource();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  if (!gain) {
    gain = ctx.createGain();
    gain.connect(ctx.destination);
  }
  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  if (fadeIn) {
    gain.gain.setValueCurveAtTime(FADE_CURVE, now, FADE_IN_SEC);
  } else {
    gain.gain.setValueAtTime(1, now);
  }
  src.connect(gain);
  src.start(0, Math.max(0, Math.min(from, buffer.duration - 0.01)));
  source = src;
  startedAt = performance.now();
  startedFrom = from;
  startedRate = rate;
}

function cancelElFade() {
  if (elFadeRaf) {
    cancelAnimationFrame(elFadeRaf);
    elFadeRaf = 0;
  }
}

function startEl(from, rate, fadeIn = false) {
  const a = ensureAudio();
  if (!a) return;
  cancelElFade();
  try { a.pause(); } catch {}
  try { a.playbackRate = rate; } catch {}
  try { a.volume = fadeIn ? FADE_IN_START : 1; } catch {}
  const apply = () => { try { a.currentTime = from; } catch {} };
  if (a.readyState >= 1) apply();
  else a.addEventListener('loadedmetadata', apply, { once: true });
  try {
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
  startedAt = performance.now();
  startedFrom = from;
  startedRate = rate;
  if (fadeIn) {
    const t0 = startedAt;
    const step = () => {
      if (!active || skipped) { cancelElFade(); return; }
      const k = Math.min(1, (performance.now() - t0) / (FADE_IN_SEC * 1000));
      try { a.volume = FADE_IN_START + (1 - FADE_IN_START) * Math.pow(k, FADE_IN_POW); } catch {}
      if (k < 1) elFadeRaf = requestAnimationFrame(step);
      else elFadeRaf = 0;
    };
    elFadeRaf = requestAnimationFrame(step);
  }
}

function startFrom(from, rate) {
  if (webAudioReady()) startWeb(from, rate);
  else startEl(from, rate);
}

/** Запуск звука вместе со стартом анимации кристалла. Вызывать синхронно из обработчика клика. */
export function playCrystalAudio() {
  const myGen = ++gen;
  active = true;
  skipped = false;
  pendingSkip = false;
  stopSource();
  if (audio) { try { audio.pause(); } catch {} }

  const c = ensureCtx();
  if (c && c.state !== 'running') {
    try {
      const p = c.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }

  if (webAudioReady()) {
    startWeb(START_AT, 1, true);
    return;
  }
  if (c) {
    // Ждём resume() и декодирование буфера (обычно <20 мс), с фолбэком на <audio>.
    const resumeP = c.state === 'running' ? Promise.resolve() : Promise.resolve(c.resume()).catch(() => {});
    const bufP = buffer ? Promise.resolve(buffer) : (loadBuffer() || Promise.resolve(null));
    const fallbackTimer = setTimeout(() => {
      if (myGen !== gen || !active || source) return;
      startEl(pendingSkip ? SKIP_AT : START_AT, pendingSkip ? SKIP_RATE : 1, !pendingSkip);
    }, 180);
    Promise.all([resumeP, bufP]).then(() => {
      if (myGen !== gen || !active) return;
      clearTimeout(fallbackTimer);
      if (source || (audio && !audio.paused)) return;
      if (webAudioReady()) startWeb(pendingSkip ? SKIP_AT : START_AT, pendingSkip ? SKIP_RATE : 1, !pendingSkip);
      else startEl(pendingSkip ? SKIP_AT : START_AT, pendingSkip ? SKIP_RATE : 1, !pendingSkip);
    });
    return;
  }
  startEl(START_AT, 1, true);
}

/** Скип кликом: перемотка к взрыву и ускорение хвоста, как у визуала. */
export function skipCrystalAudio() {
  if (!active || skipped) return;
  skipped = true;
  pendingSkip = true;
  const pos = position();
  const from = pos < SKIP_AT ? SKIP_AT : pos;
  if (source) {
    startWeb(from, SKIP_RATE);
  } else if (audio && !audio.paused) {
    startEl(from, SKIP_RATE);
  }
  // иначе звук ещё не стартовал (ждёт декодирования) — pendingSkip учтётся при старте
}

/** Остановка и сброс (stop/отмена анимации, перезапуск). Короткий фэйд, чтобы не было щелчка. */
export function stopCrystalAudio() {
  gen++;
  active = false;
  skipped = false;
  pendingSkip = false;
  cancelElFade();
  if (source && ctx && gain) {
    const s = source;
    source = null;
    try {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.04);
      s.onended = null;
      s.stop(now + 0.05);
      setTimeout(() => { try { s.disconnect(); } catch {} }, 120);
    } catch {
      try { s.stop(); } catch {}
    }
  } else {
    stopSource();
  }
  if (audio) {
    try { audio.pause(); } catch {}
    try { audio.playbackRate = 1; } catch {}
    try { audio.currentTime = 0; } catch {}
  }
}
