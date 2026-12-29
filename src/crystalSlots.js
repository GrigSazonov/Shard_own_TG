// Слот кристалла: одна «кнопка» справа от 10-й карты (одиночной в последнем ряду 3-3-3-1),
// по центру под картой 3-й колонки 3-го ряда. Слева от 10-й карты пусто (оставлено на потом).
// Тап по слоту = то же, что раньше делала цветная кнопка VFX этого кристалла.
// Долгое нажатие (~450 мс) перебирает кристаллы по кругу: жёлтый → красный → войд → жёлтый …
// (с анимацией и лёгкой вибрацией). Текущий кристалл хранится в localStorage.

const STORE_KEY = 'raid-crystal-slot';
const OLD_STORE_KEY = 'raid-crystal-slots'; // прежняя пара слотов [левый, правый]
const SHARDS = ['ancient', 'mythical', 'void']; // порядок перебора
const DEFAULT_SHARD = 'ancient'; // жёлтый
const LONG_PRESS_MS = 450;
const MOVE_SLOP = 10; // px: сдвиг больше — не тап и не долгое нажатие
const SWAP_OUT_MS = 160;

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

export function createCrystalSlots({ onTap, haptic }) {
  const rootEl = document.getElementById('crystal-slots');
  const buttons = [...rootEl.querySelectorAll('button.crystal-slot')];
  const btn = buttons[0];
  let shard = loadShard();
  let locked = false;

  // Предзагрузка картинок всех трёх кристаллов.
  for (const s of SHARDS) {
    const img = new Image();
    img.src = ART[s];
    if (img.decode) img.decode().catch(() => {});
  }

  const nextShard = () => SHARDS[(SHARDS.indexOf(shard) + 1) % SHARDS.length];

  function render() {
    btn.dataset.shard = shard;
    const img = btn.querySelector('.cs-img');
    if (img.getAttribute('src') !== ART[shard]) img.src = ART[shard];
    btn.setAttribute('aria-label', 'Открыть десятку: ' + LABEL[shard] + '. Долгое нажатие — сменить на ' + LABEL[nextShard()]);
  }

  function swap() {
    shard = nextShard();
    saveShard(shard);
    try { haptic?.('light'); } catch {}
    btn.classList.remove('cs-swap-in');
    btn.classList.add('cs-swap-out');
    setTimeout(() => {
      render();
      btn.classList.remove('cs-swap-out');
      void btn.offsetWidth;
      btn.classList.add('cs-swap-in');
      setTimeout(() => btn.classList.remove('cs-swap-in'), 360);
    }, SWAP_OUT_MS);
  }

  {
    let press = null;

    const clearPress = () => {
      if (!press) return;
      clearTimeout(press.timer);
      press = null;
      btn.classList.remove('is-pressed', 'is-holding');
    };

    btn.addEventListener('pointerdown', (e) => {
      if (locked || btn.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.isPrimary) return;
      clearPress();
      btn.classList.add('is-pressed');
      try { btn.setPointerCapture(e.pointerId); } catch {}
      press = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        moved: false,
        longFired: false,
        timer: setTimeout(() => {
          if (!press || press.moved) return;
          press.longFired = true;
          btn.classList.remove('is-pressed');
          btn.classList.add('is-holding');
          swap();
        }, LONG_PRESS_MS),
      };
    });

    btn.addEventListener('pointermove', (e) => {
      if (!press || press.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_SLOP) {
        press.moved = true;
        clearTimeout(press.timer);
        btn.classList.remove('is-pressed');
      }
    });

    btn.addEventListener('pointerup', (e) => {
      if (!press || press.id !== e.pointerId) return;
      const fire = !press.moved && !press.longFired;
      clearPress();
      if (fire && !locked) onTap(shard);
    });

    btn.addEventListener('pointercancel', clearPress);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // Клавиатура (Enter/Space) — как тап. Клики указателем обрабатываются в pointerup.
    btn.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      if (!locked) onTap(shard);
    });
  }

  render();

  return {
    buttons,
    getShard: () => shard,
    setLocked(v) {
      locked = v;
      for (const btn of buttons) {
        btn.disabled = v;
        btn.classList.toggle('is-locked', v);
      }
    },
    /**
     * Ставит слот справа от 10-й карты.
     * card — прямоугольник 10-й карты, frame — канвас, centerX — центр X карты над слотом
     * (3-я колонка 3-го ряда); всё в CSS-пикселях страницы.
     */
    layout(card, frame, centerX) {
      // Не залезать на 10-ю карту и не выходить за край канваса.
      const half = Math.max(20, Math.min(centerX - card.right, frame.right - centerX));
      const w = Math.max(44, Math.min(half * 2 * 0.92, card.width * 1.25));
      const h = Math.max(60, card.height * 0.98);
      const cy = (card.top + card.bottom) / 2;
      btn.style.width = w.toFixed(2) + 'px';
      btn.style.height = h.toFixed(2) + 'px';
      btn.style.transform = 'translate(' + (centerX - w / 2).toFixed(2) + 'px, ' + (cy - h / 2).toFixed(2) + 'px)';
    },
  };
}
