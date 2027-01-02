const BG_COLOR = '#03070b';
const CHUNK_SIZE = 3800;
const META_KEY = 'rc_meta';
const CHUNK_PREFIX = 'rc_';
// Bumped by the one-time collection reset; cloud copies with an older value are discarded on load.
export const COLLECTION_RESET_VERSION = 1;

function getTg() {
  return typeof window !== 'undefined' ? window.Telegram?.WebApp || null : null;
}

function isInTelegram() {
  const tg = getTg();
  return Boolean(tg && tg.initData);
}

let backHandler = null;

function syncViewport() {
  const tg = getTg();
  const root = document.documentElement.style;
  const h = tg?.viewportStableHeight || tg?.viewportHeight || window.innerHeight;
  if (h > 0) root.setProperty('--tg-viewport-height', `${Math.round(h)}px`);

  const safeTop = (tg?.safeAreaInset?.top || 0) + (tg?.contentSafeAreaInset?.top || 0);
  const safeBottom = (tg?.safeAreaInset?.bottom || 0) + (tg?.contentSafeAreaInset?.bottom || 0);
  root.setProperty('--tg-safe-top', `${Math.round(safeTop)}px`);
  root.setProperty('--tg-safe-bottom', `${Math.round(safeBottom)}px`);
}

export function initTelegram() {
  syncViewport();
  window.addEventListener('resize', syncViewport);

  const tg = getTg();
  if (!tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
  // Свайп вниз не сворачивает мини-апп: не спорит со шторкой опций (Bot API 7.7+).
  try { tg.disableVerticalSwipes?.(); } catch (e) { /* старый клиент */ }
    // The game is always fullscreen when the Telegram client supports it.
    if (supportsFullscreen()) {
      try { tg.requestFullscreen(); } catch {}
    }
    try { localStorage.removeItem('raid-fullscreen'); } catch {}
    tg.disableVerticalSwipes?.();
    try { tg.lockOrientation?.(); } catch {}
    tg.setHeaderColor?.(BG_COLOR);
    tg.setBackgroundColor?.(BG_COLOR);
    const onTgResize = () => {
      syncViewport();
      window.dispatchEvent(new Event('tg-viewport'));
    };
    tg.onEvent?.('viewportChanged', onTgResize);
    tg.onEvent?.('safeAreaChanged', onTgResize);
    tg.onEvent?.('contentSafeAreaChanged', onTgResize);
    tg.onEvent?.('fullscreenChanged', onTgResize);
  } catch {
    // Ignore outside Telegram
  }
}


export function supportsFullscreen() {
  const tg = getTg();
  return Boolean(
    tg &&
    typeof tg.requestFullscreen === 'function' &&
    typeof tg.exitFullscreen === 'function' &&
    (!tg.isVersionAtLeast || tg.isVersionAtLeast('8.0'))
  );
}

export function isFullscreen() {
  return Boolean(getTg()?.isFullscreen);
}

export function setFullscreen(enabled) {
  const tg = getTg();
  try { localStorage.setItem('raid-fullscreen', enabled ? '1' : '0'); } catch {}
  if (!supportsFullscreen()) return;
  try {
    if (enabled) tg.requestFullscreen();
    else tg.exitFullscreen();
  } catch {}
}

export function onFullscreenChange(cb) {
  const tg = getTg();
  if (!tg?.onEvent) return;
  try {
    tg.onEvent('fullscreenChanged', () => cb(isFullscreen()));
  } catch {}
}

export function setBackButton(visible, onClick) {
  const tg = getTg();
  const bb = tg?.BackButton;
  if (!bb) return;
  try {
    if (backHandler) {
      bb.offClick?.(backHandler);
      backHandler = null;
    }
    if (visible && onClick) {
      backHandler = onClick;
      bb.onClick?.(backHandler);
      bb.show?.();
    } else {
      bb.hide?.();
    }
  } catch {
    // Ignore outside Telegram
  }
}

export function hapticImpact(style = 'light') {
  const tg = getTg();
  try {
    tg?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // Ignore outside Telegram
  }
}

// ── CloudStorage sync (chunked <= 4 KB per key) ──────────────────────────────

function hasCloudStorage() {
  const tg = getTg();
  return Boolean(
    isInTelegram() &&
    tg?.CloudStorage &&
    typeof tg.CloudStorage.getItems === 'function' &&
    typeof tg.CloudStorage.setItem === 'function' &&
    (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.9'))
  );
}

function cloudGetItems(keys) {
  const cs = getTg().CloudStorage;
  return new Promise((resolve, reject) => {
    cs.getItems(keys, (err, values) => (err ? reject(err) : resolve(values || {})));
  });
}

function cloudSetItem(key, value) {
  const cs = getTg().CloudStorage;
  return new Promise((resolve, reject) => {
    cs.setItem(key, value, (err, ok) => (err ? reject(err) : resolve(ok)));
  });
}

function encodeCollection(data, slugToIdx) {
  const parts = [];
  for (const [setId, box] of Object.entries(data || {})) {
    if (!box || typeof box !== 'object') continue;
    const entries = [];
    for (const [slug, count] of Object.entries(box)) {
      const n = Number(count) || 0;
      if (n <= 0) continue;
      const idx = slugToIdx.get(slug);
      const key = idx !== undefined ? idx.toString(36) : `~${slug}`;
      entries.push(`${key}:${n.toString(36)}`);
    }
    if (entries.length) parts.push(`${setId}|${entries.join(',')}`);
  }
  return parts.join(';');
}

function decodeCollection(raw, idxToSlug) {
  const out = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    if (!part) continue;
    const sep = part.indexOf('|');
    if (sep < 0) continue;
    const setId = part.slice(0, sep);
    const body = part.slice(sep + 1);
    const box = (out[setId] ||= {});
    for (const item of body.split(',')) {
      if (!item) continue;
      const c = item.indexOf(':');
      if (c < 0) continue;
      const k = item.slice(0, c);
      const count = parseInt(item.slice(c + 1), 36);
      if (!(count > 0)) continue;
      const slug = k.startsWith('~') ? k.slice(1) : idxToSlug[parseInt(k, 36)];
      if (slug) box[slug] = count;
    }
  }
  return out;
}

export function createCloudSync(heroes) {
  const slugToIdx = new Map();
  const idxToSlug = [];
  heroes.forEach((h, i) => {
    slugToIdx.set(h.key, i);
    idxToSlug[i] = h.key;
  });

  let saveTimer = null;
  let lastMetaChunks = 0;

  async function loadAndMerge(onMerge) {
    if (!hasCloudStorage()) return;
    try {
      const metaRes = await cloudGetItems([META_KEY]);
      const metaRaw = metaRes?.[META_KEY];
      if (!metaRaw) return;
      const meta = JSON.parse(metaRaw);
      const count = Number(meta?.n) || 0;
      lastMetaChunks = count;
      let combined = '';
      if (count > 0) {
        const keys = Array.from({ length: count }, (_, i) => `${CHUNK_PREFIX}${i}`);
        const chunks = await cloudGetItems(keys);
        for (const k of keys) combined += chunks?.[k] || '';
      }
      const parsed = decodeCollection(combined, idxToSlug);
      onMerge(parsed, { set: meta?.set, shard: meta?.shard, reset: Number(meta?.reset) || 0 });
    } catch {
      // CloudStorage unavailable or empty — localStorage remains source of truth
    }
  }

  function scheduleSave(getState) {
    if (!hasCloudStorage()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const { collectionData, setId, shardId } = getState();
        const encoded = encodeCollection(collectionData, slugToIdx);
        const chunks = [];
        for (let i = 0; i < encoded.length; i += CHUNK_SIZE) {
          chunks.push(encoded.slice(i, i + CHUNK_SIZE));
        }
        await Promise.all(chunks.map((chunk, i) => cloudSetItem(`${CHUNK_PREFIX}${i}`, chunk)));
        const meta = JSON.stringify({ v: 1, n: chunks.length, set: setId, shard: shardId, reset: COLLECTION_RESET_VERSION });
        await cloudSetItem(META_KEY, meta);
        lastMetaChunks = chunks.length;
      } catch {
        // Ignore transient network errors
      }
    }, 800);
  }

  return { loadAndMerge, scheduleSave };
}
