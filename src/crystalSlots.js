// Слоты кристаллов: две «кнопки» слева и справа от 10-й карты (одиночной в последнем ряду 3-3-3-1).
// Тап по слоту = то же, что раньше делала цветная кнопка VFX этого кристалла.
// Долгое нажатие (~450 мс) меняет кристалл слота на скрытый третий (с анимацией и лёгкой вибрацией).
// Раскладка слотов хранится в localStorage.

const STORE_KEY = 'raid-crystal-slots';
const SHARDS = ['ancient', 'mythical', 'void'];
const DEFAULT_SLOTS = ['ancient', 'void']; // слева жёлтый, справа войд; красный скрыт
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

function loadSlots() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((s) => SHARDS.includes(s))) return v;
  } catch {}
  return [...DEFAULT_SLOTS];
}

function saveSlots(slots) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(slots)); } catch {}
}

export function createCrystalSlots({ onTap, haptic }) {
  const rootEl = document.getElementById('crystal-slots');
  const buttons = [...rootEl.querySelectorAll('button.crystal-slot')];
  let slots = loadSlots();
  let locked = false;

  // Предзагрузка картинок всех трёх кристаллов.
  for (const s of SHARDS) {
    const img = new Image();
    img.src = ART[s];
    if (img.decode) img.decode().catch(() => {});
  }

  const hiddenShard = () => SHARDS.find((s) => !slots.includes(s));

  function render(i) {
    const btn = buttons[i];
    const shard = slots[i];
    btn.dataset.shard = shard;
    const img = btn.querySelector('.cs-img');
    if (img.getAttribute('src') !== ART[shard]) img.src = ART[shard];
    btn.setAttribute('aria-label', 'Открыть десятку: ' + LABEL[shard] + '. Долгое нажатие — сменить на ' + LABEL[hiddenShard()]);
  }

  function swap(i) {
    const btn = buttons[i];
    slots[i] = hiddenShard();
    saveSlots(slots);
    try { haptic?.('light'); } catch {}
    btn.classList.remove('cs-swap-in');
    btn.classList.add('cs-swap-out');
    setTimeout(() => {
      render(i);
      btn.classList.remove('cs-swap-out');
      void btn.offsetWidth;
      btn.classList.add('cs-swap-in');
      buttons.forEach((_, k) => { if (k !== i) render(k); });
      setTimeout(() => btn.classList.remove('cs-swap-in'), 360);
    }, SWAP_OUT_MS);
  }

  buttons.forEach((btn, i) => {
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
          swap(i);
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
      if (fire && !locked) onTap(slots[i]);
    });

    btn.addEventListener('pointercancel', clearPress);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // Клавиатура (Enter/Space) — как тап. Клики указателем обрабатываются в pointerup.
    btn.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      if (!locked) onTap(slots[i]);
    });
  });

  buttons.forEach((_, i) => render(i));

  return {
    buttons,
    getSlots: () => [...slots],
    setLocked(v) {
      locked = v;
      for (const btn of buttons) {
        btn.disabled = v;
        btn.classList.toggle('is-locked', v);
      }
    },
    /**
     * Ставит слоты по бокам 10-й карты.
     * card — прямоугольник 10-й карты в CSS-пикселях страницы, frame — прямоугольник канваса.
     */
    layout(card, frame) {
      const sideW = card.left - frame.left;
      const w = Math.max(44, Math.min(sideW * 0.92, card.width * 1.25));
      const h = Math.max(60, card.height * 0.98);
      const cy = (card.top + card.bottom) / 2;
      const centers = [(frame.left + card.left) / 2, (card.right + frame.right) / 2];
      buttons.forEach((btn, i) => {
        btn.style.width = w.toFixed(1) + 'px';
        btn.style.height = h.toFixed(1) + 'px';
        btn.style.transform = 'translate(' + (centers[i] - w / 2).toFixed(1) + 'px, ' + (cy - h / 2).toFixed(1) + 'px)';
      });
    },
  };
}
