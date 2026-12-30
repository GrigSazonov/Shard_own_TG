// Стартовый экран загрузки: до показа стартового пикера скачивает и декодирует блокирующий набор —
// арт кристаллов, осколки, пряжки, звуки и часть портретов low-res — с реальным прогрессом по байтам.
// Остальные low-res, затем hi-res портреты после скрытия оверлея докачиваются в фоне
// с низкой параллельностью, без декодирования, и интерфейс не блокируют.

import catalog from './set2.json';
import { getCrystalAudioContext } from './crystalAudio.js';

const BASE = import.meta.env.BASE_URL || './';
const CONCURRENCY = 6;
const BG_CONCURRENCY = 3;
const STALL_MS = 20000; // нет ни одного нового байта столько времени — считаем загрузку зависшей и идём дальше
const REQUEST_TIMEOUT_MS = 60000;
const DECODE_TIMEOUT_MS = 10000;
const DECODE_PHASE_TIMEOUT_MS = 20000; // максимум ожидания декодирования после скачивания
const DOWNLOAD_SHARE = 0.9; // 0..90% — скачивание, 90..100% — декодирование

const VFX_SHARDS = { yellow: [9, 9], red: [9, 9], void: [8, 8] };

function vfxList() {
  const vfx = [];
  for (const [color, counts] of Object.entries(VFX_SHARDS)) {
    counts.forEach((n, vi) => {
      const v = 'v' + (vi + 1);
      vfx.push(`assets/vfx/crystal_${color}_${v}.webp`);
      vfx.push(`assets/vfx/buckle_${color}_${v}.webp`);
      for (let i = 0; i < n; i++) vfx.push(`assets/vfx/shards_${color}_${v}/shard_${i}.webp`);
    });
  }
  return vfx;
}

const lowPath = (h) => BASE + `assets/${h.rarity}/low/${h.slug}.webp`;

// Каждый четвёртый low-res портрет из каждой группы (редкость + светлые/тёмные карты), чтобы
// первое открытие любого кристалла частично находило готовые портреты. Остальные грузятся по требованию.
const STARTUP_PORTRAIT_DIVISOR = 4;

function splitPortraits() {
  const groups = new Map();
  for (const h of catalog) {
    const key = h.rarity + (h.affinity === 'void' && h.rarity !== 'Myth' ? ':dark' : ':light');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(h);
  }
  const first = new Set();
  for (const list of groups.values()) {
    const count = Math.ceil(list.length / STARTUP_PORTRAIT_DIVISOR);
    for (let i = 0; i < count; i++) first.add(list[Math.floor(i * list.length / count)]);
  }
  return {
    first: catalog.filter((h) => first.has(h)),
    rest: catalog.filter((h) => !first.has(h)),
  };
}

/** Блокирующий набор: VFX + звуки + четверть low-res портретов. */
export function listStartupAssets() {
  const sfx = ['assets/sfx/crystal_open.wav', 'assets/sfx/card_appear.wav', 'assets/sfx/card_reveal_click.wav'];
  return [...[...vfxList(), ...sfx].map((p) => BASE + p), ...splitPortraits().first.map(lowPath)];
}

/** Фоновый набор: сначала оставшиеся low-res, затем hi-res портреты. */
export function listBackgroundAssets() {
  return [
    ...splitPortraits().rest.map(lowPath),
    ...catalog.map((h) => BASE + `assets/${h.rarity}/${h.slug}.webp`),
  ];
}

function ui() {
  const root = document.getElementById('boot-loader');
  const fill = document.getElementById('boot-fill');
  const pct = document.getElementById('boot-pct');
  let shown = 0;
  return {
    set(p) {
      const v = Math.max(shown, Math.min(1, p));
      shown = v;
      const n = Math.floor(v * 100);
      if (fill) fill.style.width = (v * 100).toFixed(1) + '%';
      if (pct) pct.textContent = n + '%';
      if (root) root.setAttribute('aria-valuenow', String(n));
    },
    hide() {
      if (!root) return;
      root.classList.add('boot-done');
      setTimeout(() => { root.remove(); }, 500);
    },
  };
}

function withTimeout(promise, ms, label) {
  let timer;
  const t = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout ' + label)), ms); });
  return Promise.race([promise, t]).finally(() => clearTimeout(timer));
}

async function decodeImage(blob) {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(blob);
    if (bmp && bmp.close) bmp.close();
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    if (img.decode) await img.decode();
    else await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeAudio(blob) {
  const c = getCrystalAudioContext();
  if (!c) return;
  const ab = await blob.arrayBuffer();
  await new Promise((resolve, reject) => {
    const p = c.decodeAudioData(ab, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}

/** Скачивает один файл, считая байты; возвращает Blob (или null, если он не нужен). */
async function fetchCounted(url, onChunk, keepBlob, stopSignal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => ctrl.abort();
  if (stopSignal) stopSignal.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const len = Number(res.headers.get('content-length')) || 0;
    const enc = res.headers.get('content-encoding');
    const chunks = [];
    let got = 0;
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (keepBlob) chunks.push(value);
        got += value.byteLength;
        onChunk(value.byteLength, len > 0 && !enc ? len : 0);
      }
    } else {
      const buf = await res.arrayBuffer();
      if (keepBlob) chunks.push(buf);
      got += buf.byteLength;
      onChunk(got, len > 0 && !enc ? len : 0);
    }
    return { blob: keepBlob ? new Blob(chunks, { type: res.headers.get('content-type') || '' }) : null, got };
  } finally {
    clearTimeout(timer);
    if (stopSignal) stopSignal.removeEventListener('abort', onAbort);
  }
}

/** Скачивает и декодирует блокирующий набор с прогрессом по байтам. */
async function downloadAll(urls, onProgress, onDecoded) {
  const n = urls.length;
  const sizes = new Array(n).fill(0);
  const got = new Array(n).fill(0);
  const done = new Array(n).fill(false);
  const failed = [];
  const stop = new AbortController();
  let lastByteAt = performance.now();
  let next = 0;
  const decodeJobs = [];

  const report = () => {
    let known = 0, knownCount = 0, loaded = 0;
    for (let i = 0; i < n; i++) if (sizes[i] > 0) { known += sizes[i]; knownCount++; }
    const avg = knownCount ? known / knownCount : 20000;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const size = sizes[i] > 0 ? sizes[i] : Math.max(avg, got[i]);
      total += size;
      loaded += done[i] ? size : Math.min(got[i], size);
    }
    onProgress(total ? loaded / total : 0);
  };

  const stall = setInterval(() => {
    if (performance.now() - lastByteAt > STALL_MS) {
      console.warn('[loader] загрузка зависла, продолжаем без оставшихся файлов');
      stop.abort();
    }
  }, 1000);

  const worker = async () => {
    while (next < n && !stop.signal.aborted) {
      const i = next++;
      const url = urls[i];
      let blob = null;
      try {
        const r = await fetchCounted(url, (chunk, len) => {
          got[i] += chunk;
          if (len > 0) sizes[i] = len;
          lastByteAt = performance.now();
          report();
        }, true, stop.signal);
        blob = r.blob;
        sizes[i] = Math.max(got[i], 1);
      } catch (err) {
        failed.push(url);
        console.warn('[loader] не загрузился', url, err && err.message ? err.message : err);
        if (!sizes[i]) sizes[i] = Math.max(got[i], 1);
      }
      done[i] = true;
      report();
      if (blob) {
        const isAudio = /\.wav(\?|$)/i.test(url);
        decodeJobs.push(
          withTimeout(isAudio ? decodeAudio(blob) : decodeImage(blob), DECODE_TIMEOUT_MS, url)
            .catch((err) => { console.warn('[loader] не декодировался', url, err && err.message ? err.message : err); })
            .then(() => onDecoded()),
        );
      } else {
        onDecoded();
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, n) }, worker));
  clearInterval(stall);
  if (stop.signal.aborted) {
    for (let i = 0; i < n; i++) if (!done[i]) { failed.push(urls[i]); onDecoded(); }
  }
  await withTimeout(Promise.allSettled(decodeJobs), DECODE_PHASE_TIMEOUT_MS, 'decode').catch((err) => console.warn('[loader]', err.message));
  let bytes = 0;
  for (let i = 0; i < n; i++) bytes += got[i];
  return { failed, bytes, count: n };
}

/** Фоновая докачка оставшихся low-res и затем hi-res портретов: только скачивание в HTTP-кэш, без декодирования. */
function startBackgroundDownload() {
  const urls = listBackgroundAssets();
  const stats = { count: urls.length, done: 0, failed: 0, bytes: 0, finished: false };
  window.__bgLoadStats = stats;
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      try {
        const r = await fetchCounted(url, () => {}, false, null);
        stats.bytes += r.got;
      } catch (err) {
        stats.failed++;
      }
      stats.done++;
    }
  };
  Promise.all(Array.from({ length: BG_CONCURRENCY }, worker)).then(() => { stats.finished = true; });
}

/**
 * Полный стартовый цикл. Возвращает статистику. Никогда не бросает исключение.
 */
export async function runStartupLoader({ effects = [], audio = [] } = {}) {
  const view = ui();
  const stats = { bytes: 0, count: 0, failed: [], ms: 0 };
  const t0 = performance.now();
  view.set(0);
  try {
    const urls = listStartupAssets();
    let decodedCount = 0;
    let dlFrac = 0;
    const show = () => view.set(DOWNLOAD_SHARE * dlFrac + (1 - DOWNLOAD_SHARE) * (decodedCount / urls.length));
    const dl = await downloadAll(urls, (p) => { dlFrac = p; show(); }, () => { decodedCount++; show(); });
    stats.bytes = dl.bytes;
    stats.count = dl.count;
    stats.failed = dl.failed;
    // Текстуры кристаллов и звуки через штатную загрузку игры (берутся из уже скачанного).
    await withTimeout(Promise.allSettled([
      ...effects.map((e) => Promise.resolve().then(() => e.load())),
      ...audio.map((fn) => Promise.resolve().then(fn)),
    ]), 10000, 'assets').catch((err) => console.warn('[loader]', err.message));
  } catch (err) {
    console.warn('[loader] ошибка загрузки', err);
  }
  view.set(1);
  stats.ms = Math.round(performance.now() - t0);
  window.__loaderStats = stats;
  await new Promise((r) => setTimeout(r, 150));
  view.hide();
  try { startBackgroundDownload(); } catch (err) { console.warn('[loader] фон', err); }
  return stats;
}
