// Слоты кристаллов: две «кнопки» слева и справа от 10-й карты (одиночной в последнем ряду 3-3-3-1),
// по центру под картами 1-й и 3-й колонок 3-го ряда. Оба слота всегда одного цвета.
// Тап по правому слоту = открытие x10 (десятка с VFX кристалла этого цвета).
// Тап по левому слоту = открытие x1 (одна карта сразу в увеличенном виде).
// Долгое нажатие (~450 мс) перебирает кристаллы по кругу: жёлтый → красный → войд → жёлтый …
// (с анимацией и лёгкой вибрацией). Текущий кристалл хранится в localStorage.
//
// Стартовый выбор (пикер): при каждой загрузке страницы, до первого выбора, на всех 10 местах карт
// раскладки 3-3-3-1, в левом месте рядом с 10-й картой (зеркало правого слота) и в самом правом слоте
// стоят маленькие кристаллы трёх цветов в случайном порядке. Первый тап по любому из них выбирает
// его цвет: правый слот становится этого цвета (сохраняется), остальные кристаллы пикера
// уменьшаются и гаснут, выбранный перелетает в правый слот. Десятка при этом НЕ открывается.
// Долгое нажатие во время пикера ничего не делает; после выбора всё работает как обычно.

const STORE_KEY = 'raid-crystal-slot';
const OLD_STORE_KEY = 'raid-crystal-slots'; // прежняя пара слотов [левый, правый]
const SHARDS = ['ancient', 'mythical', 'void']; // порядок перебора
const DEFAULT_SHARD = 'ancient'; // жёлтый
const LONG_PRESS_MS = 450;
const MOVE_SLOP = 10; // px: сдвиг больше — не тап и не долгое нажатие
const SWAP_OUT_MS = 160;
const PICK_OUT_MS = 220; // быстрое угасание кристаллов пикера, когда начинается открытие

const BASE = import.meta.env.BASE_URL || './';
const ART = {
  ancient: BASE + 'assets/vfx/crystal_yellow_v2.webp',
  mythical: BASE + 'assets/vfx/crystal_red_v2.webp',
  void: BASE + 'assets/vfx/crystal_void_v2.webp',
  zircon: BASE + 'assets/vfx/crystal_zircon_v1.webp',
};
const LABEL = { ancient: 'жёлтый кристалл', mythical: 'красный кристалл', void: 'кристалл войда', zircon: 'циркон' };

function loadShard() {
  try {
    const v = localStorage.getItem(STORE_KEY);
    if (SHARDS.includes(v)) return v;
    // Миграция со старой пары слотов: берём кристалл правого слота, если он там был сохранён.
    const old = JSON.parse(localStorage.getItem(OLD_STORE_KEY) || 'null');
    if (Array.isArray(old) && SHARDS.includes(old[1])) return old[1];
  } catch {}
  return DEFAULT_SHARD;
}

function saveShard(shard) {
  try { localStorage.setItem(STORE_KEY, shard); } catch {}
}

// Жетон на цепочке: только у рабочих слотов x1 и x10, не у стартового пикера.
function addChainTag(b, side) {
  const bob = b.querySelector('.cs-bob');
  if (!bob || bob.querySelector('.cs-tag')) return;
  const id = 'cs-tag-' + side;
  const label = side === 'left' ? '×1' : '×10';
  const tag = document.createElement('span');
  tag.className = 'cs-tag';
  tag.setAttribute('aria-hidden', 'true');
  tag.innerHTML =
    '<span class="cs-tag-reveal"><span class="cs-tag-swing"><span class="cs-tag-wobble"><span class="cs-tag-idle">' +
    '<svg class="cs-tag-svg" viewBox="0 0 100 82" focusable="false">' +
    '<defs>' +
      '<linearGradient id="' + id + '-metal" x1="0" y1="0" x2="0.25" y2="1">' +
        '<stop offset="0" stop-color="#fff0b4"/>' +
        '<stop offset="0.2" stop-color="#d9aa51"/>' +
        '<stop offset="0.48" stop-color="#8c5a22"/>' +
        '<stop offset="0.55" stop-color="#f3cf7d"/>' +
        '<stop offset="0.78" stop-color="#b17a32"/>' +
        '<stop offset="1" stop-color="#603c19"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + id + '-text" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#fffbe2"/>' +
        '<stop offset="0.45" stop-color="#ffe9a8"/>' +
        '<stop offset="0.55" stop-color="#f4ca72"/>' +
        '<stop offset="1" stop-color="#d9a347"/>' +
      '</linearGradient>' +
    '</defs>' +
    '<g fill="none" stroke-linejoin="round">' +
      '<circle cx="50" cy="4.5" r="3.7" fill="#2a1b0e" stroke="#26180b" stroke-width="4.4"/>' +
      '<circle cx="50" cy="4.5" r="3.7" stroke="url(#' + id + '-metal)" stroke-width="2.6"/>' +
      '<ellipse cx="50" cy="12" rx="3.2" ry="5.2" stroke="#211408" stroke-width="4"/>' +
      '<ellipse cx="50" cy="12" rx="3.2" ry="5.2" stroke="#e5bd6b" stroke-width="2"/>' +
      '<rect x="48.2" y="16" width="3.6" height="8" rx="1.8" fill="#9d6a2e" stroke="#2b1b0c" stroke-width="1"/>' +
      '<ellipse cx="50" cy="27" rx="3.4" ry="5.4" stroke="#211408" stroke-width="4"/>' +
      '<ellipse cx="50" cy="27" rx="3.4" ry="5.4" stroke="#f0cd83" stroke-width="2"/>' +
    '</g>' +
    '<path d="M22 34 L43 34 L50 28 L57 34 L78 34 L85 41 L96 44 L92 53 L96 64 L85 68 L78 77 L57 77 L50 81 L43 77 L22 77 L15 68 L4 64 L8 53 L4 44 L15 41 Z" fill="url(#' + id + '-metal)" stroke="#24170c" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path d="M24 38.5 L76 38.5 L88 46 L88 63 L76 72.5 L24 72.5 L12 63 L12 46 Z" fill="#211a15" stroke="#4b3017" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path class="cs-tag-enamel" d="M25.5 40.5 L74.5 40.5 L85.5 47.2 L85.5 61.8 L74.5 70.5 L25.5 70.5 L14.5 61.8 L14.5 47.2 Z" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<path d="M24 35.5 L43 35.5 M57 35.5 L76 35.5" fill="none" stroke="#fff1bd" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path class="cs-tag-gem" d="M19 50 L23 55.5 L19 61 L15 55.5 Z M81 50 L85 55.5 L81 61 L77 55.5 Z" stroke="#e8c77f" stroke-width="1"/>' +
    '<text x="50" y="66.5" text-anchor="middle" class="cs-tag-emboss">' + label + '</text>' +
    '<text x="50" y="65" text-anchor="middle" class="cs-tag-label" fill="url(#' + id + '-text)">' + label + '</text>' +
    '</svg>' +
    '</span></span></span></span>';
  bob.appendChild(tag);
}

export function createCrystalSlots({ onTap, onTapSingle, onPick, haptic }) {
  const rootEl = document.getElementById('crystal-slots');
  const buttons = [...rootEl.querySelectorAll('button.crystal-slot')];
  const btn = buttons.find((b) => b.dataset.side === 'right') || buttons[0];
  const leftBtn = buttons.find((b) => b.dataset.side === 'left') || null;
  const slots = leftBtn ? [leftBtn, btn] : [btn];
  let shard = loadShard();
  let locked = false;
  let picker = null; // { items: [{ el, shard, kind, index }], choosing }

  // Предзагрузка картинок всех кристаллов (включая циркон).
  for (const s of Object.keys(ART)) {
    const img = new Image();
    img.src = ART[s];
    if (img.decode) img.decode().catch(() => {});
  }

  const nextShard = () => SHARDS[(SHARDS.indexOf(shard) + 1) % SHARDS.length];

  const rightShardFor = () => (!picker && shard === 'ancient' ? 'zircon' : shard);

  function setTagLabel(b, text) {
    for (const el of b.querySelectorAll('.cs-tag-label, .cs-tag-emboss')) {
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function render() {
    const rightShard = rightShardFor();
    for (const b of slots) {
      const s = b === btn ? rightShard : shard;
      b.dataset.shard = s;
      const img = b.querySelector('.cs-img');
      if (img.getAttribute('src') !== ART[s]) img.src = ART[s];
    }
    setTagLabel(btn, rightShard === 'zircon' ? '×1' : '×10');
    btn.setAttribute(
      'aria-label',
      picker
        ? 'Выбрать кристалл: ' + LABEL[shard]
        : rightShard === 'zircon'
          ? 'Открыть одну карту (x1): ' + LABEL.zircon + '. Долгое нажатие — сменить на ' + LABEL[nextShard()]
          : 'Открыть десятку (x10): ' + LABEL[shard] + '. Долгое нажатие — сменить на ' + LABEL[nextShard()],
    );
    if (leftBtn) {
      leftBtn.setAttribute(
        'aria-label',
        'Открыть одну карту (x1): ' + LABEL[shard] + '. Долгое нажатие — сменить на ' + LABEL[nextShard()],
      );
    }
  }

  function setShard(s) {
    shard = s;
    const rightShard = rightShardFor();
    for (const b of slots) {
      const bs = b === btn ? rightShard : shard;
      b.dataset.shard = bs;
      const img = b.querySelector('.cs-img');
      if (img.getAttribute('src') !== ART[bs]) img.src = ART[bs];
    }
    setTagLabel(btn, rightShard === 'zircon' ? '×1' : '×10');
  }

  // ── Стартовый пикер ──────────────────────────────────────────────────────
  function mixedOrder(n) {
    // Все три цвета присутствуют и распределены поровну (±1), порядок случайный при каждой загрузке.
    const offset = Math.floor(Math.random() * SHARDS.length);
    const arr = Array.from({ length: n }, (_, i) => SHARDS[(i + offset) % SHARDS.length]);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makePick(kind, index, s, phase) {
    const el = document.createElement('div');
    el.className = 'crystal-slot crystal-pick';
    el.dataset.kind = kind;
    el.dataset.shard = s;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Выбрать кристалл: ' + LABEL[s]);
    el.innerHTML = '<span class="cs-fly"><span class="cs-bob"><img class="cs-img" alt="" draggable="false" /></span></span>';
    el.querySelector('.cs-img').src = ART[s];
    for (const part of el.querySelectorAll('.cs-bob, .cs-img')) part.style.animationDelay = phase;
    bindPick(el, () => choose({ el, shard: s, kind }));
    rootEl.appendChild(el);
    return { el, shard: s, kind, index };
  }

  function bindPick(el, onSelect) {
    let press = null;
    const clear = () => {
      press = null;
      el.classList.remove('is-pressed');
    };
    el.addEventListener('pointerdown', (e) => {
      if (locked || !picker || picker.choosing) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.isPrimary) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      el.classList.add('is-pressed');
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!press || press.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_SLOP) {
        press.moved = true;
        el.classList.remove('is-pressed');
      }
    });
    el.addEventListener('pointerup', (e) => {
      if (!press || press.id !== e.pointerId) return;
      // Только короткий тап без сдвига: долгое нажатие и свайп (коллекция) ничего не выбирают.
      const fire = !press.moved && performance.now() - press.t < LONG_PRESS_MS;
      clear();
      if (fire && !locked) onSelect();
    });
    el.addEventListener('pointercancel', clear);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function startPicker() {
    const order = mixedOrder(12); // 10 мест карт + левое место + правый слот
    const items = [];
    for (let i = 0; i < 10; i++) items.push(makePick('card', i, order[i], (-0.29 * i).toFixed(2) + 's'));
    items.push(makePick('left', -1, order[10], '-1.45s'));
    // Правый слот — тоже часть пикера: случайный цвет, тап выбирает его.
    setShard(order[11]);
    btn.classList.add('is-picker');
    // Левый слот во время пикера спрятан: на его месте стоит кристалл пикера (kind 'left').
    if (leftBtn) leftBtn.classList.add('slot-await');
    picker = { items, choosing: false, rightShard: order[11] };
    rootEl.classList.add('picker-on');
    render();
  }

  function choose(item) {
    if (!picker || picker.choosing || locked) return;
    picker.choosing = true;
    const chosen = item.shard;
    shard = chosen;
    saveShard(chosen);
    rootEl.classList.add('picker-choosing');
    // Первый тап сразу открывает десятку выбранного цвета. Все кристаллы пикера, включая правый слот,
    // быстро гаснут; правый слот потом появится как «12-я карта» во время раскрытия десятки.
    for (const it of picker.items) it.el.classList.add('pick-out');
    btn.classList.add('pick-out');
    setShard(chosen);
    onPick ? onPick(chosen) : onTap(chosen);
    setTimeout(() => {
      if (!picker) return;
      for (const it of picker.items) it.el.remove();
      picker = null;
      btn.classList.remove('pick-out', 'is-picker');
      rootEl.classList.remove('picker-on', 'picker-choosing');
      render();
    }, PICK_OUT_MS + 40);
  }

  let awaitingReveal = false;
  let awaitingLeft = false;

  function swap() {
    shard = nextShard();
    saveShard(shard);
    try { haptic?.('light'); } catch {}
    for (const b of slots) {
      b.classList.remove('cs-swap-in');
      b.classList.add('cs-swap-out');
    }
    setTimeout(() => {
      render();
      for (const b of slots) {
        b.classList.remove('cs-swap-out');
        void b.offsetWidth;
        b.classList.add('cs-swap-in');
        setTimeout(() => b.classList.remove('cs-swap-in'), 360);
      }
    }, SWAP_OUT_MS);
  }

  function bindSlot(b, side) {
    let press = null;
    const isRight = side === 'right';

    const clearPress = () => {
      if (!press) return;
      clearTimeout(press.timer);
      press = null;
      b.classList.remove('is-pressed', 'is-holding');
    };

    const fireTap = () => {
      if (isRight) {
        if (shard === 'ancient') (onTapSingle || onTap)('zircon');
        else onTap(shard);
      } else {
        (onTapSingle || onTap)(shard);
      }
    };

    b.addEventListener('pointerdown', (e) => {
      if (locked || b.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.isPrimary) return;
      clearPress();
      if (picker && picker.choosing) return;
      b.classList.add('is-pressed');
      try { b.setPointerCapture(e.pointerId); } catch {}
      const picking = !!picker;
      press = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        picking,
        moved: false,
        longFired: false,
        // Во время пикера долгое нажатие ничего не делает (выбор — только коротким тапом).
        timer: picking ? 0 : setTimeout(() => {
          if (!press || press.moved) return;
          press.longFired = true;
          b.classList.remove('is-pressed');
          b.classList.add('is-holding');
          swap();
        }, LONG_PRESS_MS),
      };
    });

    b.addEventListener('pointermove', (e) => {
      if (!press || press.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_SLOP) {
        press.moved = true;
        clearTimeout(press.timer);
        b.classList.remove('is-pressed');
      }
    });

    b.addEventListener('pointerup', (e) => {
      if (!press || press.id !== e.pointerId) return;
      const picking = press.picking;
      const held = performance.now() - press.t;
      const fire = !press.moved && !press.longFired && !(picking && held >= LONG_PRESS_MS);
      clearPress();
      if (!fire || locked) return;
      if (picking) {
        if (isRight) choose({ el: btn, shard, kind: 'right' });
        return;
      }
      fireTap();
    });

    b.addEventListener('pointercancel', clearPress);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    // Клавиатура (Enter/Space) — как тап. Клики указателем обрабатываются в pointerup.
    b.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      if (locked) return;
      if (picker) {
        if (isRight) choose({ el: btn, shard, kind: 'right' });
        return;
      }
      fireTap();
    });
  }

  bindSlot(btn, 'right');
  if (leftBtn) bindSlot(leftBtn, 'left');
  addChainTag(btn, 'right');
  if (leftBtn) addChainTag(leftBtn, 'left');

  // Восстанавливаем фазу маятника относительно покачивания кристалла.
  // Задержки CSS сохраняют запаздывание жетона; правый слот движется в противофазе.
  function syncChainTags(b) {
    const bob = b && b.querySelector('.cs-bob');
    if (!bob || !bob.getAnimations) return;
    const anims = bob.getAnimations({ subtree: true });
    const base = anims.find((a) => a.animationName === 'cs-bob');
    if (!base || base.currentTime == null) return;
    for (const a of anims) {
      if (a.animationName === 'cs-tag-swing' || a.animationName === 'cs-tag-idle') {
        a.currentTime = base.currentTime;
      }
    }
  }
  for (const b of slots) {
    syncChainTags(b);
    b.addEventListener('animationstart', (e) => {
      if (e.animationName === 'cs-bob' || e.animationName === 'cs-tag-swing' || e.animationName === 'cs-tag-idle') {
        syncChainTags(b);
      }
    });
  }

  startPicker();
  render();

  let lastLayout = null;

  function placePick(el, cx, cy, w, h) {
    el.style.width = w.toFixed(2) + 'px';
    el.style.height = h.toFixed(2) + 'px';
    el.style.transform = 'translate(' + (cx - w / 2).toFixed(2) + 'px, ' + (cy - h / 2).toFixed(2) + 'px)';
  }

  function layoutPicker() {
    if (!picker || !lastLayout) return;
    const { cards, leftX, w, h } = lastLayout;
    for (const it of picker.items) {
      if (it.kind === 'card') {
        const c = cards[it.index];
        if (c) placePick(it.el, c.x, c.y, w, h);
      } else if (it.kind === 'left') {
        placePick(it.el, leftX, cards.tenthY, w, h);
      }
    }
  }

  return {
    buttons,
    getShard: () => shard,
    setLocked(v) {
      locked = v;
      for (const btn of buttons) {
        btn.disabled = v;
        btn.classList.toggle('is-locked', v);
        syncChainTags(btn);
      }
      if (picker) for (const it of picker.items) it.el.classList.toggle('is-locked', v);
    },
    /**
     * Ставит слот справа от 10-й карты.
     * card — прямоугольник 10-й карты, frame — канвас, centerX — центр X карты над слотом
     * (3-я колонка 3-го ряда); всё в CSS-пикселях страницы.
     */
    isPicking: () => !!picker,
    /**
     * Спрятать оба слота до их появления «как карты»: левый — как 11-я карта (место слева от 10-й),
     * правый — как 12-я. Левый во время пикера тоже спрятан (там кристалл пикера).
     */
    hideUntilReveal() {
      awaitingReveal = true;
      awaitingLeft = true;
      for (const b of slots) {
        b.classList.remove('slot-reveal-in', 'slot-reveal-fast', 'slot-reveal-double');
        b.classList.add('slot-await');
      }
    },
    isAwaitingLeft: () => awaitingLeft,
    /** Показать левый слот с анимацией появления карты (fast — как при быстром вскрытии/волне). */
    revealLeftAsCard(fast = false, doubleSpeed = false) {
      if (!leftBtn || !awaitingLeft) return;
      awaitingLeft = false;
      leftBtn.classList.remove('slot-await');
      leftBtn.classList.remove('slot-reveal-in', 'slot-reveal-fast');
      void leftBtn.offsetWidth;
      leftBtn.classList.toggle('slot-reveal-double', doubleSpeed);
      leftBtn.classList.add(fast ? 'slot-reveal-fast' : 'slot-reveal-in');
      syncChainTags(leftBtn);
      setTimeout(() => leftBtn.classList.remove('slot-reveal-in', 'slot-reveal-fast'), 900);
    },
    isAwaitingReveal: () => awaitingReveal,
    /** Показать слот с анимацией появления карты (fast — как при быстром вскрытии/волне). */
    revealAsCard(fast = false, doubleSpeed = false) {
      if (!awaitingReveal) return;
      awaitingReveal = false;
      btn.classList.remove('slot-await');
      btn.classList.remove('slot-reveal-in', 'slot-reveal-fast');
      void btn.offsetWidth;
      btn.classList.toggle('slot-reveal-double', doubleSpeed);
      btn.classList.add(fast ? 'slot-reveal-fast' : 'slot-reveal-in');
      syncChainTags(btn);
      setTimeout(() => btn.classList.remove('slot-reveal-in', 'slot-reveal-fast'), 900);
    },
    layout(card, frame, centerX, pick, leftCenterX) {
      // Не залезать на 10-ю карту и не выходить за край канваса.
      const half = Math.max(20, Math.min(centerX - card.right, frame.right - centerX));
      const w = Math.max(44, Math.min(half * 2 * 0.92, card.width * 1.25));
      const h = Math.max(60, card.height * 0.98);
      const cy = (card.top + card.bottom) / 2;
      btn.style.width = w.toFixed(2) + 'px';
      btn.style.height = h.toFixed(2) + 'px';
      btn.style.transform = 'translate(' + (centerX - w / 2).toFixed(2) + 'px, ' + (cy - h / 2).toFixed(2) + 'px)';
      if (leftBtn) {
        // Левый слот — зеркало правого относительно центра 10-й карты.
        const lx = leftCenterX ?? (pick ? pick.leftX : (card.left + card.right) - centerX);
        leftBtn.style.width = w.toFixed(2) + 'px';
        leftBtn.style.height = h.toFixed(2) + 'px';
        leftBtn.style.transform = 'translate(' + (lx - w / 2).toFixed(2) + 'px, ' + (cy - h / 2).toFixed(2) + 'px)';
      }
      // Жетон висит у нижнего края кристалла, но всегда выше нижней панели,
      // с запасом на покачивание и поворот.
      const ui = document.getElementById('ui');
      let limit = window.innerHeight;
      if (ui) {
        const ur = ui.getBoundingClientRect();
        if (ur.height > 0 && getComputedStyle(ui).visibility !== 'hidden') limit = Math.min(limit, ur.top);
      }
      const slotTop = cy - h / 2;
      const bottom = Math.min(h * 1.02, limit - slotTop - h * 0.025 - 4);
      for (const b of slots) {
        const tag = b.querySelector('.cs-tag');
        if (!tag) continue;
        const tw = Math.min(w * 0.76, Math.max(40, h * 0.435));
        const th = tw * 0.82;
        tag.style.width = tw.toFixed(2) + 'px';
        tag.style.height = th.toFixed(2) + 'px';
        tag.style.top = (bottom - th).toFixed(2) + 'px';
      }
      if (pick) {
        // Кристаллы пикера того же размера, что и кристалл слота.
        lastLayout = { cards: Object.assign(pick.cards.slice(), { tenthY: cy }), leftX: pick.leftX, w, h };
        layoutPicker();
      }
    },
  };
}
