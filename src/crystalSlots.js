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
};
const LABEL = { ancient: 'жёлтый кристалл', mythical: 'красный кристалл', void: 'кристалл войда' };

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

export function createCrystalSlots({ onTap, onTapSingle, onPick, haptic }) {
  const rootEl = document.getElementById('crystal-slots');
  const buttons = [...rootEl.querySelectorAll('button.crystal-slot')];
  const btn = buttons.find((b) => b.dataset.side === 'right') || buttons[0];
  const leftBtn = buttons.find((b) => b.dataset.side === 'left') || null;
  const slots = leftBtn ? [leftBtn, btn] : [btn];
  let shard = loadShard();
  let locked = false;
  let picker = null; // { items: [{ el, shard, kind, index }], choosing }

  // Предзагрузка картинок всех трёх кристаллов.
  for (const s of SHARDS) {
    const img = new Image();
    img.src = ART[s];
    if (img.decode) img.decode().catch(() => {});
  }

  const nextShard = () => SHARDS[(SHARDS.indexOf(shard) + 1) % SHARDS.length];

  function render() {
    for (const b of slots) {
      b.dataset.shard = shard;
      const img = b.querySelector('.cs-img');
      if (img.getAttribute('src') !== ART[shard]) img.src = ART[shard];
    }
    btn.setAttribute(
      'aria-label',
      picker
        ? 'Выбрать кристалл: ' + LABEL[shard]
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
    for (const b of slots) {
      b.dataset.shard = shard;
      const img = b.querySelector('.cs-img');
      if (img.getAttribute('src') !== ART[shard]) img.src = ART[shard];
    }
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
      if (isRight) onTap(shard);
      else (onTapSingle || onTap)(shard);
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
        b.classList.remove('slot-reveal-in', 'slot-reveal-fast');
        b.classList.add('slot-await');
      }
    },
    isAwaitingLeft: () => awaitingLeft,
    /** Показать левый слот с анимацией появления карты (fast — как при быстром вскрытии/волне). */
    revealLeftAsCard(fast = false) {
      if (!leftBtn || !awaitingLeft) return;
      awaitingLeft = false;
      leftBtn.classList.remove('slot-await');
      leftBtn.classList.remove('slot-reveal-in', 'slot-reveal-fast');
      void leftBtn.offsetWidth;
      leftBtn.classList.add(fast ? 'slot-reveal-fast' : 'slot-reveal-in');
      setTimeout(() => leftBtn.classList.remove('slot-reveal-in', 'slot-reveal-fast'), 900);
    },
    isAwaitingReveal: () => awaitingReveal,
    /** Показать слот с анимацией появления карты (fast — как при быстром вскрытии/волне). */
    revealAsCard(fast = false) {
      if (!awaitingReveal) return;
      awaitingReveal = false;
      btn.classList.remove('slot-await');
      btn.classList.remove('slot-reveal-in', 'slot-reveal-fast');
      void btn.offsetWidth;
      btn.classList.add(fast ? 'slot-reveal-fast' : 'slot-reveal-in');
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
      if (pick) {
        // Кристаллы пикера того же размера, что и кристалл слота.
        lastLayout = { cards: Object.assign(pick.cards.slice(), { tenthY: cy }), leftX: pick.leftX, w, h };
        layoutPicker();
      }
    },
  };
}
