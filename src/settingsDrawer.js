import { createVelocity, capturePointer, drawerEase, DRAWER_MS, DRAWER_EASING } from './drawerMotion.js';

// Верхняя шторка-ролет с настройками.
// Закрытое состояние: узкая полоска вверху экрана с «ручкой».
// Тянешь полоску вниз — выезжает панель настроек высотой ~50% экрана.
// Мышь и тач через Pointer Events; тап по полоске переключает; клик по фону и Esc закрывают.

const TAP_SLOP = 6;          // px: меньше — считаем тапом
const SNAP_FRACTION = 0.28;  // доля хода, после которой шторка доезжает
const FLICK_VELOCITY = 0.45; // px/ms
const SCRIM_MAX = 0.55;

const OPTIONS = [
  { id: 'sfx', title: 'Звуковые эффекты', on: true },
  { id: 'haptic', title: 'Вибрация (Haptic)', on: true },
  { id: 'fast', title: 'Ускоренный режим', on: false },
  { id: 'gfx', title: 'Уровень графики', segments: ['Низк.', 'Сред.', 'Выс.'], value: 2 },
  { id: 'hud', title: 'Технический HUD', on: false },
];

export function createSettingsDrawer({ isBlocked = () => false } = {}) {
  const scrim = document.createElement('div');
  scrim.id = 'settings-scrim';
  scrim.setAttribute('aria-hidden', 'true');

  const drawer = document.createElement('div');
  drawer.id = 'settings-drawer';

  const panel = document.createElement('div');
  panel.className = 'sd-panel';
  panel.id = 'settings-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Настройки');

  const head = document.createElement('div');
  head.className = 'sd-head';
  head.innerHTML = '<h2>Настройки</h2><span class="sd-badge">заглушки</span>';
  panel.appendChild(head);

  const list = document.createElement('div');
  list.className = 'sd-list';

  for (const opt of OPTIONS) {
    const row = document.createElement('div');
    row.className = 'sd-row';
    row.dataset.opt = opt.id;

    const label = document.createElement('div');
    label.className = 'sd-label';
    label.innerHTML = '<span class="sd-title"></span><span class="sd-stub">заглушка</span>';
    label.querySelector('.sd-title').textContent = opt.title;
    row.appendChild(label);

    if (opt.segments) {
      const seg = document.createElement('div');
      seg.className = 'sd-seg';
      seg.setAttribute('role', 'group');
      opt.segments.forEach((name, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sd-seg-btn' + (i === opt.value ? ' active' : '');
        b.textContent = name;
        b.addEventListener('click', () => {
          seg.querySelectorAll('.sd-seg-btn').forEach((x) => x.classList.toggle('active', x === b));
        });
        seg.appendChild(b);
      });
      row.appendChild(seg);
    } else {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'sd-switch';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', String(opt.on));
      sw.setAttribute('aria-label', opt.title);
      sw.innerHTML = '<span class="sd-knob"></span>';
      sw.addEventListener('click', () => {
        const next = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(next));
      });
      row.appendChild(sw);
    }
    list.appendChild(row);
  }
  panel.appendChild(list);

  const note = document.createElement('div');
  note.className = 'sd-note';
  note.textContent = 'Технические заглушки — пока ни на что не влияют.';
  panel.appendChild(note);

  const bar = document.createElement('button');
  bar.type = 'button';
  bar.className = 'sd-bar';
  bar.id = 'settings-handle';
  bar.setAttribute('aria-expanded', 'false');
  bar.setAttribute('aria-controls', 'settings-panel');
  bar.setAttribute('aria-label', 'Настройки: потянуть вниз');
  bar.innerHTML = '<span class="sd-grip" aria-hidden="true"></span>';

  drawer.appendChild(panel);
  drawer.appendChild(bar);
  document.body.appendChild(scrim);
  document.body.appendChild(drawer);

  let open = false;
  let dragging = false;
  let y = 0;          // текущее смещение: 0 — открыто, -travel — закрыто
  let travel = 1;
  let drag = null;
  let blockTimer = 0;
  let frame = 0;
  let pending = null;
  let animation = null;
  let scrimAnimation = null;
  let animFrom = 0;
  let animTo = 0;
  let animStart = 0;
  let settled = false;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const velocity = createVelocity('y');
  const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const transform = (offset) => 'translate3d(-50%, ' + offset + 'px, 0)';

  function measure() {
    const h = drawer.offsetHeight;
    const barH = bar.offsetHeight;
    travel = Math.max(1, h - barH);
  }

  function render(offset) {
    y = clamp(offset, -travel, 0);
    drawer.style.transform = transform(y);
    const p = 1 + y / travel;
    scrim.style.opacity = String(SCRIM_MAX * p);
    const active = p > 0.01;
    if (scrim.classList.contains('is-active') !== active) scrim.classList.toggle('is-active', active);
  }

  function current() {
    if (!animation) return pending !== null ? pending : y;
    const elapsed = typeof animation.currentTime === 'number' ? animation.currentTime : performance.now() - animStart;
    return animFrom + (animTo - animFrom) * drawerEase(clamp(elapsed / DRAWER_MS, 0, 1));
  }

  function setMoving(v) {
    if (drawer.classList.contains('is-moving') === v) return;
    drawer.classList.toggle('is-moving', v);
    drawer.style.willChange = v ? 'transform' : '';
    scrim.style.willChange = v ? 'opacity' : '';
  }

  function setDraggingClass(v) {
    dragging = v;
    if (drawer.classList.contains('is-dragging') !== v) {
      drawer.classList.toggle('is-dragging', v);
      scrim.classList.toggle('is-dragging', v);
    }
  }

  function stopMotion() {
    const p = current();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    render(p);
    const a = animation;
    const b = scrimAnimation;
    animation = null;
    scrimAnimation = null;
    a?.cancel();
    b?.cancel();
  }

  function settle(toOpen, immediate = false) {
    const from = current();
    open = toOpen;
    measure();
    stopMotion();
    setDraggingClass(false);
    const to = open ? 0 : -travel;
    drawer.classList.toggle('is-open', open);
    bar.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));

    const finish = () => {
      const a = animation;
      const b = scrimAnimation;
      animation = null;
      scrimAnimation = null;
      render(open ? 0 : -travel);
      a?.cancel();
      b?.cancel();
      setMoving(false);
      settled = true;
    };

    if (immediate || !settled || (reduced && reduced.matches) || Math.abs(to - clamp(from, -travel, 0)) < 0.5 || !drawer.animate) {
      finish();
      return;
    }

    animFrom = clamp(from, -travel, 0);
    animTo = to;
    animStart = performance.now();
    setMoving(true);
    const options = { duration: DRAWER_MS, easing: DRAWER_EASING, fill: 'forwards' };
    animation = drawer.animate(
      [{ transform: transform(animFrom) }, { transform: transform(animTo) }],
      options,
    );
    scrimAnimation = scrim.animate(
      [
        { opacity: SCRIM_MAX * (1 + animFrom / travel) },
        { opacity: SCRIM_MAX * (1 + animTo / travel) },
      ],
      options,
    );
    if (open || animFrom > -travel) scrim.classList.add('is-active');
    const currentAnimation = animation;
    animation.onfinish = () => {
      if (animation === currentAnimation) finish();
    };
  }

  function refreshBlock() {
    const blocked = isBlocked();
    if (blocked && (open || dragging)) {
      drag = null;
      settle(false);
    }
    if (drawer.classList.contains('is-blocked') !== blocked) drawer.classList.toggle('is-blocked', blocked);
    if (blocked && scrim.classList.contains('is-active')) scrim.classList.remove('is-active');
  }

  // Коллекция открывается свайпом/кнопкой — следим за её состоянием нечасто.
  blockTimer = window.setInterval(refreshBlock, 200);

  bar.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!e.isPrimary) return;
    if (isBlocked()) return;
    measure();
    velocity.reset(e);
    drag = {
      id: e.pointerId,
      startY: e.clientY,
      startOffset: current(),
      wasOpen: open,
      moved: false,
    };
    capturePointer(bar, e.pointerId);
    e.preventDefault();
  });

  bar.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    velocity.add(e);
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) > TAP_SLOP) {
      drag.moved = true;
      stopMotion();
      setDraggingClass(true);
      setMoving(true);
      scrim.classList.add('is-active');
    }
    if (drag.moved) {
      pending = clamp(drag.startOffset + dy, -travel, 0);
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (pending !== null) {
            const p = pending;
            pending = null;
            render(p);
          }
        });
      }
    }
  }, { passive: true });

  function endDrag(e, cancelled) {
    if (!drag || (e && drag.id !== e.pointerId)) return;
    const d = drag;
    drag = null;
    try { if (bar.hasPointerCapture(d.id)) bar.releasePointerCapture(d.id); } catch {}

    if (!d.moved) {
      if (!cancelled) settle(!d.wasOpen);
      return;
    }
    if (e && !cancelled) {
      velocity.add(e);
      pending = clamp(d.startOffset + e.clientY - d.startY, -travel, 0);
    }
    const vy = cancelled ? 0 : velocity.get();
    const progress = 1 + current() / travel;
    let toOpen;
    if (vy > FLICK_VELOCITY) toOpen = true;
    else if (vy < -FLICK_VELOCITY) toOpen = false;
    else if (!d.wasOpen) toOpen = progress > SNAP_FRACTION;
    else toOpen = progress > 1 - SNAP_FRACTION;
    if (cancelled) toOpen = d.wasOpen;
    settle(toOpen);
  }

  bar.addEventListener('pointerup', (e) => endDrag(e, false), { passive: true });
  bar.addEventListener('pointercancel', (e) => endDrag(e, true), { passive: true });
  bar.addEventListener('lostpointercapture', (e) => {
    if (drag && drag.id === e.pointerId) endDrag(e, true);
  }, { passive: true });
  // Клавиатурная активация кнопки (Enter/Space) — click без pointer-последовательности не нужен,
  // но браузер шлёт click после pointerup; тап уже обработан выше, поэтому click игнорируем.

  scrim.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (open || dragging) settle(false);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) {
      settle(false);
      e.stopPropagation();
    }
  }, true);

  const resize = () => {
    if (drag && drag.moved) {
      measure();
      return;
    }
    settle(open, true);
  };
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('tg-viewport', resize, { passive: true });

  measure();
  settle(false, true);
  refreshBlock();

  return {
    get isOpen() { return open; },
    get isDragging() { return dragging || drag !== null; },
    open() { if (!isBlocked()) settle(true); },
    close() {
      if (settled && !open && !dragging && !animation) return;
      settle(false);
    },
    contains(t) { return t instanceof Node && (drawer.contains(t) || scrim.contains(t)); },
    destroy() {
      clearInterval(blockTimer);
      if (frame) cancelAnimationFrame(frame);
      animation?.cancel();
      scrimAnimation?.cancel();
    },
  };
}
