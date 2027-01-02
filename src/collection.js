import { portraitPath } from './heroes.js';
import { makePortraitCanvas } from './art.js';
import { RARITY } from './card.js';
import { setBackButton } from './telegram.js';
import { createSideMotion, FLICK_SPEED } from './drawerMotion.js';

const STORE = 'raid-collection';
const ACH_EPICS_KEY = 'raid-ach-all-epics';
const ACH_BANNER_MS = 4500;
const TIER = {
  mythical: { label: 'Мифик', color: '#ff4a3d', order: 0 },
  legendary: { label: 'Лега', color: '#ffb21e', order: 1 },
  epic: { label: 'Эпик', color: '#c23cff', order: 2 },
  rare: { label: 'Рарка', color: '#3d8bff', order: 3 },
};
const FILTERS = [
  ['all', 'Все'],
  ['mythical', 'Мифики'],
  ['legendary', 'Леги'],
  ['epic', 'Эпики'],
  ['rare', 'Рарки'],
];

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
}

/**
 * True when every epic-tier hero of the library is present in the owned box ({ key: count }).
 * The epic list is taken from the pool, so it follows the library size.
 */
export function hasAllEpics(heroes, box) {
  const epics = (heroes || []).filter((h) => h.tier === 'epic');
  if (!epics.length || !box) return false;
  return epics.every((h) => (Number(box[h.key]) || 0) > 0);
}

/**
 * Summoned heroes per hero set, persisted in localStorage (+ optional CloudStorage callback).
 * @param {{ heroesOf: (setId: string) => object[], faceOf?: () => string, onChange?: () => void, onSave?: (data: object) => void }} opts
 */
export function createCollection({ heroesOf, faceOf = () => 'portrait', onChange, onSave, achievementSet = '2' }) {
  const data = load();
  let filter = 'all';
  let openSet = null;

  const el = {
    root: document.getElementById('collection'),
    sheet: document.querySelector('.col-sheet'),
    grid: document.getElementById('col-grid'),
    progress: document.getElementById('col-progress'),
    filters: document.getElementById('col-filters'),
    close: document.getElementById('col-close'),
    reset: document.getElementById('col-reset'),
    ach: document.getElementById('col-ach'),
  };
  let bannerTimer = 0;
  let bannerHideTimer = 0;
  let phase = 'closed';
  let dragging = false;
  const COMMIT_PX = 48;
  const CLOSE_COMMIT_PX = 72;
  const motion = createSideMotion(el.root, el.sheet, 1);
  let revision = 0;
  let rendered = null;

  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
    revision++;
    onSave?.(data);
  };
  const owned = (setId) => (data[setId] ||= {});

  function record(setId, heroes) {
    const box = owned(setId);
    for (const hero of heroes) box[hero.key] = (box[hero.key] || 0) + 1;
    save();
    onChange?.();
    checkAchievements();
  }

  function mergeData(incoming) {
    if (!incoming || typeof incoming !== 'object') return false;
    let changed = false;
    for (const [setId, box] of Object.entries(incoming)) {
      if (!box || typeof box !== 'object') continue;
      const target = owned(setId);
      for (const [key, count] of Object.entries(box)) {
        const n = Number(count) || 0;
        if (n > (target[key] || 0)) {
          target[key] = n;
          changed = true;
        }
      }
    }
    if (changed) {
      try {
        localStorage.setItem(STORE, JSON.stringify(data));
      } catch {
        // Ignore
      }
      revision++;
      onChange?.();
      if (phase !== 'closed') render();
    }
    checkAchievements();
    return changed;
  }

  // ── Achievement: all epics opened ─────────────────────────────────────────

  function achStored() {
    try {
      return localStorage.getItem(ACH_EPICS_KEY) === '1';
    } catch {
      return false;
    }
  }

  function storeAch(earned) {
    try {
      if (earned) localStorage.setItem(ACH_EPICS_KEY, '1');
      else localStorage.removeItem(ACH_EPICS_KEY);
    } catch {
      // Ignore
    }
  }

  function showAchBanner() {
    let banner = document.getElementById('ach-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'ach-banner';
      banner.className = 'ach-banner';
      banner.setAttribute('role', 'status');
      document.body.appendChild(banner);
    }
    banner.innerHTML = '<span class="ach-kicker">Достижение</span><span class="ach-title">Все эпики открыты!</span>';
    clearTimeout(bannerTimer);
    clearTimeout(bannerHideTimer);
    banner.hidden = false;
    banner.classList.remove('is-out');
    void banner.offsetWidth;
    banner.classList.add('is-in');
    bannerTimer = setTimeout(() => {
      banner.classList.add('is-out');
      bannerHideTimer = setTimeout(() => {
        banner.hidden = true;
        banner.classList.remove('is-in', 'is-out');
      }, 450);
    }, ACH_BANNER_MS);
  }

  /**
   * Recomputes the "all epics" achievement from the current collection.
   * The banner is shown only when the achievement becomes earned (the earned flag is persisted),
   * and the achievement is dropped as soon as the epics are no longer all owned (e.g. after a reset).
   */
  function checkAchievements() {
    const earned = hasAllEpics(heroesOf(achievementSet), data[achievementSet]);
    if (el.ach) el.ach.hidden = !earned;
    const was = achStored();
    if (earned && !was) {
      storeAch(true);
      showAchBanner();
    } else if (!earned && was) {
      storeAch(false);
    }
    return earned;
  }

  /** Clears every set in the collection (same save path as the «Сбросить» button, so cloud sync follows). */
  function resetAll() {
    for (const key of Object.keys(data)) delete data[key];
    save();
    if (phase !== 'closed') render();
    onChange?.();
    checkAchievements();
  }

  const getData = () => data;
  const uniqueCount = (setId) => Object.keys(owned(setId)).length;

  function render() {
    rendered = { openSet, filter, face: faceOf(), revision, count: heroesOf(openSet).length, storedBox: owned(openSet) };
    const box = owned(openSet);
    const all = heroesOf(openSet);
    const byKey = new Map(all.map((h) => [h.key, h]));
    const items = Object.entries(box)
      .map(([key, count]) => ({ hero: byKey.get(key), count }))
      .filter((it) => it.hero && (filter === 'all' || it.hero.tier === filter))
      .sort((a, b) => TIER[a.hero.tier].order - TIER[b.hero.tier].order || b.count - a.count || a.hero.name.localeCompare(b.hero.name, 'ru'));

    const total = Object.values(box).reduce((s, n) => s + n, 0);
    const pool = filter === 'all' ? all : all.filter((h) => h.tier === filter);
    const missing = pool.length - items.length;
    const done = missing === 0 ? ' — все собраны!' : '';
    el.progress.textContent = `Собрано ${items.length} из ${pool.length}${done} · всего призывов ${total}`;

    for (const btn of el.filters.children) btn.classList.toggle('active', btn.dataset.filter === filter);

    el.grid.replaceChildren(
      ...items.map(({ hero, count }) => {
        const tier = TIER[hero.tier];
        const tile = document.createElement('div');
        tile.className = 'col-tile';
        tile.style.setProperty('--tier', tier.color);
        const joke = faceOf() === 'joke';
        tile.title = joke ? [hero.joke, hero.name, tier.label].join(' · ') : [hero.name, hero.nameEn, tier.label].filter(Boolean).join(' · ');
        let img;
        if (joke) {
          img = makePortraitCanvas({ suit: hero.suit, seed: hero.jokeSeed }, RARITY[hero.rarity].color);
          img.className = 'col-img';
        } else {
          img = document.createElement('img');
          img.loading = 'lazy';
          img.decoding = 'async';
          img.src = portraitPath(hero.image);
        }
        img.alt = joke ? hero.joke : hero.name;
        img.draggable = false;
        const badge = document.createElement('span');
        badge.className = 'col-count';
        badge.textContent = `×${count}`;
        const name = document.createElement('div');
        name.className = 'col-name';
        name.textContent = joke ? hero.joke : hero.name;
        tile.append(img, badge, name);
        return tile;
      }),
    );
    if (filter !== 'all') {
      const color = TIER[filter].color;
      for (let i = 0; i < missing; i++) {
        const slot = document.createElement('div');
        slot.className = 'col-tile';
        slot.style.setProperty('--tier', color);
        const frame = document.createElement('div');
        frame.className = 'col-slot';
        frame.textContent = '?';
        const name = document.createElement('div');
        name.className = 'col-name';
        name.textContent = '\u00a0';
        slot.append(frame, name);
        el.grid.append(slot);
      }
    } else if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'col-empty';
      empty.textContent = 'Пока пусто — открой пару осколков';
      el.grid.append(empty);
    }
  }

  function showSheet(setId) {
    openSet = setId;
    filter = 'all';
    const cached = rendered && rendered.openSet === openSet && rendered.filter === filter &&
      rendered.face === faceOf() && rendered.revision === revision &&
      rendered.count === heroesOf(openSet).length && rendered.storedBox === data[openSet];
    if (!cached) render();
    el.root.hidden = false;
    el.root.classList.add('is-shown', 'is-pulled', 'is-open');
    el.root.classList.remove('is-leaving');
    motion.prepare(0);
    setBackButton(true, close);
  }

  function hideSheet() {
    motion.reset();
    el.root.hidden = true;
    el.root.classList.remove('is-shown', 'is-pulled', 'is-open', 'is-dragging', 'is-leaving');
    openSet = null;
    phase = 'closed';
    dragging = false;
    setBackButton(false);
  }

  function unfold() {
    dragging = false;
    phase = 'opening';
    el.root.classList.remove('is-leaving');
    motion.animate(motion.travel, () => {
      phase = 'open';
    });
  }

  function beginDrag(setId) {
    if (phase !== 'closed') return false;
    showSheet(setId);
    phase = 'opening';
    dragging = true;
    motion.begin();
    return true;
  }

  function dragOpen(dx) {
    if (!dragging || phase !== 'opening') return;
    motion.drag(-dx);
  }

  function endDrag(velocity = 0, cancelled = false) {
    if (!dragging || phase !== 'opening') return false;
    motion.finishDrag();
    const distance = motion.position;
    const inward = -velocity; // positive = towards opening on the right drawer
    dragging = false;
    let commit = distance >= COMMIT_PX;
    if (inward >= FLICK_SPEED && distance >= 12) commit = true;
    else if (inward <= -FLICK_SPEED) commit = false;
    if (cancelled) commit = false;
    if (commit) {
      unfold();
      return true;
    }
    slideOut();
    return false;
  }

  function open(setId) {
    if (phase !== 'closed') return;
    showSheet(setId);
    unfold();
  }

  function beginCloseDrag() {
    if (phase !== 'open' && phase !== 'opening') return false;
    motion.begin();
    closeStart = motion.position;
    dragging = true;
    el.root.classList.remove('is-leaving');
    return true;
  }

  let closeStart = 0;

  function dragClose(dx) {
    if (!dragging || (phase !== 'open' && phase !== 'opening')) return;
    motion.drag(closeStart + Math.min(0, -dx));
  }

  function slideOut() {
    dragging = false;
    phase = 'closing';
    el.root.classList.add('is-leaving');
    motion.animate(motion.hiddenPosition, hideSheet);
  }

  function endCloseDrag(velocity = 0, cancelled = false) {
    if (!dragging || (phase !== 'open' && phase !== 'opening')) return false;
    motion.finishDrag();
    dragging = false;
    const distance = closeStart - motion.position;
    let commit = distance >= CLOSE_COMMIT_PX;
    if (velocity >= FLICK_SPEED && distance >= 12) commit = true;
    else if (velocity <= -FLICK_SPEED) commit = false;
    if (cancelled) commit = false;
    if (commit) {
      slideOut();
      return true;
    }
    unfold();
    return false;
  }

  function close() {
    if (phase === 'closed' || phase === 'closing') return;
    slideOut();
  }

  el.filters.replaceChildren(
    ...FILTERS.map(([id, label]) => {
      const btn = document.createElement('button');
      btn.className = 'col-filter';
      btn.dataset.filter = id;
      btn.textContent = label;
      btn.addEventListener('click', () => {
        filter = id;
        render();
      });
      return btn;
    }),
  );
  el.close.addEventListener('click', close);
  el.root.addEventListener('pointerdown', (e) => e.target === el.root && close());
  el.reset.addEventListener('click', () => {
    if (!confirm('Очистить коллекцию этого набора?')) return;
    data[openSet] = {};
    save();
    render();
    onChange?.();
    checkAchievements();
  });
  checkAchievements();
  window.addEventListener('keydown', (e) => e.code === 'Escape' && !el.root.hidden && close());

  const refresh = () => {
    if (phase !== 'closed') render();
  };

  return {
    record,
    open,
    close,
    beginDrag,
    dragOpen,
    endDrag,
    beginCloseDrag,
    dragClose,
    endCloseDrag,
    refresh,
    uniqueCount,
    mergeData,
    getData,
    resetAll,
    checkAchievements,
    get isOpen() { return phase !== 'closed'; },
    get isDragging() { return dragging; },
  };
}
