import { Texture } from 'pixi.js';
import { NAMES } from './names.js';
import catalog from './set2.json';
import jokeMap from './joke-map.json';

export const SUITS = {
  clubs: 0x2f9e4f,
  spades: 0x5c2d8a,
  hearts: 0xe23b3b,
  diamonds: 0x1f62f5,
};

const suitKeys = Object.keys(SUITS);
const DARK_SUIT = 'spades';
const AFFINITY_SUIT = { magic: 'diamonds', force: 'hearts', spirit: 'clubs', void: DARK_SUIT };

const ASSET_BASE = (import.meta.env.VITE_ASSET_BASE || './assets').replace(/\/+$/, '');

/** Ancient shards drop the colored suits, Void shards only the dark one, Mythical shards drop all suits including mythicals. */
export function splitByShard(pool) {
  const out = { ancient: {}, void: {}, mythical: {}, zircon: {} };
  for (const [rarity, list] of Object.entries(pool)) {
    if (rarity === 'mythical') {
      out.mythical.mythical = list;
      out.zircon.mythical = list;
      continue;
    }
    out.void[rarity] = list.filter((h) => h.suit === DARK_SUIT);
    out.ancient[rarity] = list.filter((h) => h.suit !== DARK_SUIT);
    out.mythical[rarity] = list.filter((h) => h.suit !== DARK_SUIT);
    if (rarity === 'epic') {
      out.zircon.epic = list;
    }
  }
  return out;
}

export function buildHeroPool() {
  const pool = {};
  let id = 0;
  for (const [rarity, names] of Object.entries(NAMES)) {
    pool[rarity] = names.map((name) => ({
      id: id++,
      name,
      rarity,
      suit: suitKeys[Math.floor(Math.random() * suitKeys.length)],
      seed: Math.random(),
    }));
  }
  return pool;
}

/** Stable pseudo-random seed from a string, so a joke card's drawn art never changes between runs. */
function seedFrom(text) {
  let x = 2166136261;
  for (let i = 0; i < text.length; i++) {
    x ^= text.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  return (x >>> 0) / 4294967296;
}

const LIBRARY_RARITY = { Myth: 'mythical', Leg: 'legendary', Epic: 'epic', Rare: 'rare' };

export function buildLibraryPool() {
  const pool = { rare: [], epic: [], legendary: [], mythical: [] };
  catalog.forEach((hero, i) => {
    const rarity = LIBRARY_RARITY[hero.rarity];
    const webp = `${hero.rarity}/low/${hero.slug}.webp`;
    pool[rarity].push({
      id: i,
      key: hero.slug,
      name: hero.name,
      nameEn: hero.nameEn || '',
      rarity,
      tier: rarity,
      suit: AFFINITY_SUIT[hero.affinity],
      seed: Math.random(),
      image: webp,
      uhd: `${hero.rarity}/${hero.slug}.webp`,
      joke: jokeMap.map[hero.slug] || hero.name,
      jokeSeed: seedFrom(jokeMap.map[hero.slug] || hero.slug),
    });
  });
  return pool;
}

/** Direct HTTP/HTTPS URL for a WebP portrait under ASSET_BASE. */
export function portraitPath(file) {
  return `${ASSET_BASE}/${file.replace(/^\/+/, '')}`;
}

export function portraitCandidates(file) {
  return [file];
}

const textureCache = new Map();

/** Loads a WebP portrait as a Pixi Texture with CORS support for CDN hosting. */
export function loadPortraitTexture(file) {
  if (textureCache.has(file)) return textureCache.get(file);
  const url = portraitPath(file);
  const pending = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(Texture.from(img));
    img.onerror = () => {
      textureCache.delete(file);
      reject(new Error(`Failed to load portrait: ${url}`));
    };
    img.src = url;
  });
  textureCache.set(file, pending);
  return pending;
}

export function pickHero(pool, rarity) {
  const list = pool[rarity];
  return list[Math.floor(Math.random() * list.length)];
}

