export const BASE_RATES = { legendary: 0.005, epic: 0.08 };

const EPIC_MERCY_START = 20;
const EPIC_MERCY_STEP = 0.02;
const LEG_MERCY_START = 200;
const LEG_MERCY_STEP = 0.05;

// Primal Shard base rates
export const PRIMAL_BASE_RATES = { mythical: 0.005, legendary: 0.01, epic: 0.16 };

const PRIMAL_EPIC_MERCY_START = 20;
const PRIMAL_EPIC_MERCY_STEP = 0.02;
const PRIMAL_LEG_MERCY_START = 75;
const PRIMAL_LEG_MERCY_STEP = 0.01;
const PRIMAL_MYTH_MERCY_START = 200;
const PRIMAL_MYTH_MERCY_STEP = 0.01;

export function createGacha() {
  const state = {
    pulls: 0,
    sinceEpic: 0,
    sinceLeg: 0,
    double: false,
    counts: { rare: 0, epic: 0, legendary: 0 },
  };

  function chances() {
    const mult = state.double ? 2 : 1;
    const legBonus = Math.max(0, state.sinceLeg - LEG_MERCY_START + 1) * LEG_MERCY_STEP;
    const epicBonus = Math.max(0, state.sinceEpic - EPIC_MERCY_START + 1) * EPIC_MERCY_STEP;
    const legendary = Math.min(1, BASE_RATES.legendary * mult + legBonus);
    const epic = Math.min(1 - legendary, BASE_RATES.epic * mult + epicBonus);
    return { legendary, epic, rare: 1 - legendary - epic };
  }

  function pullOne() {
    const c = chances();
    const r = Math.random();
    let rarity;
    if (r < c.legendary) {
      rarity = 'legendary';
      state.sinceLeg = 0;
      state.sinceEpic++;
    } else if (r < c.legendary + c.epic) {
      rarity = 'epic';
      state.sinceEpic = 0;
      state.sinceLeg++;
    } else {
      rarity = 'rare';
      state.sinceEpic++;
      state.sinceLeg++;
    }
    state.pulls++;
    state.counts[rarity]++;
    return rarity;
  }

  return {
    state,
    chances,
    pull: (n) => Array.from({ length: n }, pullOne),
  };
}

export function createPrimalGacha() {
  const state = {
    pulls: 0,
    sinceEpic: 0,
    sinceLeg: 0,
    sinceMyth: 0,
    double: false,
    counts: { rare: 0, epic: 0, legendary: 0, mythical: 0 },
  };

  function chances() {
    const mult = state.double ? 2 : 1;
    const mythBonus = Math.max(0, state.sinceMyth - PRIMAL_MYTH_MERCY_START + 1) * PRIMAL_MYTH_MERCY_STEP;
    const legBonus = Math.max(0, state.sinceLeg - PRIMAL_LEG_MERCY_START + 1) * PRIMAL_LEG_MERCY_STEP;
    const epicBonus = Math.max(0, state.sinceEpic - PRIMAL_EPIC_MERCY_START + 1) * PRIMAL_EPIC_MERCY_STEP;
    const mythical = Math.min(1, PRIMAL_BASE_RATES.mythical * mult + mythBonus);
    const legendary = Math.min(1 - mythical, PRIMAL_BASE_RATES.legendary * mult + legBonus);
    const epic = Math.min(1 - mythical - legendary, PRIMAL_BASE_RATES.epic * mult + epicBonus);
    return { mythical, legendary, epic, rare: 1 - mythical - legendary - epic };
  }

  function pullOne() {
    const c = chances();
    const r = Math.random();
    let rarity;
    if (r < c.mythical) {
      rarity = 'mythical';
      state.sinceMyth = 0;
      state.sinceLeg = 0;  // мифик сбрасывает счётчик леги
      state.sinceEpic++;
    } else if (r < c.mythical + c.legendary) {
      rarity = 'legendary';
      state.sinceLeg = 0;
      state.sinceMyth++;
      state.sinceEpic++;
    } else if (r < c.mythical + c.legendary + c.epic) {
      rarity = 'epic';
      state.sinceEpic = 0;
      state.sinceLeg++;
      state.sinceMyth++;
    } else {
      rarity = 'rare';
      state.sinceEpic++;
      state.sinceLeg++;
      state.sinceMyth++;
    }
    state.pulls++;
    state.counts[rarity]++;
    return rarity;
  }

  return {
    state,
    chances,
    pull: (n) => Array.from({ length: n }, pullOne),
  };
}

// Sacred Shard base rates (жёлтый осколок: только Epic и Legendary, без Rare)
export const SACRED_BASE_RATES = { legendary: 0.06 };

const SACRED_LEG_MERCY_START = 12;
const SACRED_LEG_MERCY_STEP = 0.02;

export function createSacredGacha() {
  const state = {
    pulls: 0,
    sinceEpic: 0,
    sinceLeg: 0,
    double: false,
    counts: { rare: 0, epic: 0, legendary: 0 },
  };

  function chances() {
    const mult = state.double ? 2 : 1;
    const legBonus = Math.max(0, state.sinceLeg - SACRED_LEG_MERCY_START + 1) * SACRED_LEG_MERCY_STEP;
    const legendary = Math.min(1, SACRED_BASE_RATES.legendary * mult + legBonus);
    const epic = 1 - legendary;
    return { legendary, epic, rare: 0 };
  }

  function pullOne() {
    const c = chances();
    const r = Math.random();
    let rarity;
    if (r < c.legendary) {
      rarity = 'legendary';
      state.sinceLeg = 0;
      state.sinceEpic++;
    } else {
      rarity = 'epic';
      state.sinceEpic = 0;
      state.sinceLeg++;
    }
    state.pulls++;
    state.counts[rarity]++;
    return rarity;
  }

  return {
    state,
    chances,
    pull: (n) => Array.from({ length: n }, pullOne),
  };
}

// Zircon (Cursed Remnants) base rates: Epic 97.5%, Mythical 2.5% (no Legendary, no Rare).
// Mercy: after 24 zircons without a Mythical, +1% per further zircon until one drops.
export const ZIRCON_BASE_RATES = { mythical: 0.025 };

const ZIRCON_MYTH_MERCY_START = 24;
const ZIRCON_MYTH_MERCY_STEP = 0.01;

export function createZirconGacha() {
  const state = {
    pulls: 0,
    sinceEpic: 0,
    sinceLeg: 0,
    sinceMyth: 0,
    double: false,
    counts: { rare: 0, epic: 0, legendary: 0, mythical: 0 },
  };

  function chances() {
    const mult = state.double ? 2 : 1;
    const mythBonus = Math.max(0, state.sinceMyth - ZIRCON_MYTH_MERCY_START + 1) * ZIRCON_MYTH_MERCY_STEP;
    const mythical = Math.min(1, ZIRCON_BASE_RATES.mythical * mult + mythBonus);
    const epic = 1 - mythical;
    return { mythical, legendary: 0, epic, rare: 0 };
  }

  function pullOne() {
    const c = chances();
    const r = Math.random();
    let rarity;
    if (r < c.mythical) {
      rarity = 'mythical';
      state.sinceMyth = 0;
      state.sinceEpic++;
    } else {
      rarity = 'epic';
      state.sinceEpic = 0;
      state.sinceMyth++;
    }
    state.pulls++;
    state.counts[rarity]++;
    return rarity;
  }

  return {
    state,
    chances,
    pull: (n) => Array.from({ length: n }, pullOne),
  };
}
