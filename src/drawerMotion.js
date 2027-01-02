export const DRAWER_MS = 300;
export const DRAWER_EASING = 'cubic-bezier(.22, 1, .36, 1)';
export const FLICK_SPEED = 0.45;
export const CAPTURE_PASSIVE = { capture: true, passive: true };

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function capturePointer(el, id) {
  try {
    if (el && el.isConnected && id != null && !el.hasPointerCapture(id)) el.setPointerCapture(id);
  } catch {}
}

export function createVelocity(axis = 'x') {
  let samples = [];
  const value = (e) => (axis === 'x' ? e.clientX : e.clientY);
  const time = (e) => (e && Number.isFinite(e.timeStamp) && e.timeStamp > 0 ? e.timeStamp : performance.now());
  return {
    reset(e) {
      samples = [{ v: value(e), t: time(e) }];
    },
    add(e) {
      if (!e) return;
      const t = time(e);
      const v = value(e);
      const last = samples[samples.length - 1];
      if (last && last.t === t) last.v = v;
      else samples.push({ v, t });
      while (samples.length > 2 && t - samples[0].t > 100) samples.shift();
    },
    get() {
      if (samples.length < 2) return 0;
      const last = samples[samples.length - 1];
      
      // Ignore samples older than the final 100 ms, including when the pointer paused.
      const recent = samples.filter((s) => last.t - s.t <= 100);
      if (recent.length < 2) return 0;
      const first = recent[0];
      const dt = last.t - first.t;
      return dt > 0 ? (last.v - first.v) / dt : 0;
    },
  };
}

function bezier(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const calc = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 12; i++) {
    const cx = calc(t, 0.22, 0.36);
    if (cx < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return calc(t, 1, 1);
}

export const drawerEase = bezier;

// Shared motion for the two side drawers. Only the sheet and backdrop opacity animate.
export function createSideMotion(root, sheet, direction) {
  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  root.prepend(backdrop);

  let travel = Math.max(1, window.innerWidth - 8);
  let position = 0; // pixels the sheet extends into the screen
  let frame = 0;
  let pending = null;
  let animation = null;
  let backdropAnimation = null;
  let started = 0;
  let from = 0;
  let target = 0;
  let duration = DRAWER_MS;

  const reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function paint(p) {
    position = p;
    sheet.style.transform = `translate3d(${direction * (travel - p)}px, 0, 0)`;
    backdrop.style.opacity = String(clamp(p / travel, 0, 1));
  }

  function current() {
    if (!animation) return position;
    const elapsed = animation.currentTime;
    const t = typeof elapsed === 'number' ? elapsed : performance.now() - started;
    return from + (target - from) * bezier(clamp(t / duration, 0, 1));
  }

  function stop() {
    const p = current();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    if (animation || backdropAnimation) {
      paint(p);
      animation?.cancel();
      backdropAnimation?.cancel();
    }
    animation = null;
    backdropAnimation = null;
  }

  function settleState() {
    root.classList.remove('is-moving');
    sheet.style.willChange = '';
    backdrop.style.willChange = '';
  }

  function moving() {
    if (!root.classList.contains('is-moving')) {
      root.classList.add('is-moving');
      sheet.style.willChange = 'transform';
      backdrop.style.willChange = 'opacity';
    }
  }

  function prepare(initial = 0) {
    stop();
    travel = Math.max(1, root.clientWidth - 8);
    root.classList.add('drawer-motion');
    paint(initial);
    moving();
  }

  function flush() {
    frame = 0;
    if (pending !== null) {
      const p = pending;
      pending = null;
      paint(p);
    }
  }

  function begin() {
    stop();
    root.classList.add('is-dragging');
    moving();
  }

  function drag(p) {
    pending = clamp(p, 0, travel);
    if (!frame) frame = requestAnimationFrame(flush);
  }

  function finishDrag() {
    if (frame) cancelAnimationFrame(frame);
    flush();
    root.classList.remove('is-dragging');
  }

  function animate(p, done) {
    if (frame) cancelAnimationFrame(frame);
    flush();
    stop();
    root.classList.remove('is-dragging');
    from = position;
    target = p;
    moving();

    const complete = () => {
      paint(p);
      animation = null;
      backdropAnimation = null;
      previousAnim?.cancel();
      previousBackdrop?.cancel();
      settleState();
      done?.();
    };

    let previousAnim = null;
    let previousBackdrop = null;
    if ((reduced && reduced.matches) || Math.abs(target - from) < 0.5 || !sheet.animate) {
      complete();
      return;
    }

    duration = DRAWER_MS;
    started = performance.now();
    const options = { duration, easing: DRAWER_EASING, fill: 'forwards' };
    const endOpacity = clamp(p / travel, 0, 1);
    animation = sheet.animate(
      [
        { transform: `translate3d(${direction * (travel - from)}px, 0, 0)` },
        { transform: `translate3d(${direction * (travel - p)}px, 0, 0)` },
      ],
      options,
    );
    backdropAnimation = backdrop.animate(
      [{ opacity: clamp(from / travel, 0, 1) }, { opacity: endOpacity }],
      options,
    );
    previousAnim = animation;
    previousBackdrop = backdropAnimation;
    const currentAnimation = animation;
    animation.onfinish = () => {
      if (animation === currentAnimation) complete();
    };
  }

  function reset() {
    stop();
    root.classList.remove('is-dragging');
    settleState();
    paint(0);
  }

  window.addEventListener('resize', () => {
    if (root.hidden) return;
    const wasOpen = position === travel && !animation;
    const width = Math.max(1, root.clientWidth - 8);
    if (width === travel) return;
    // Keep an in-flight animation's coordinates; the next opening will remeasure.
    if (animation) {
      travel = width;
      return;
    }
    const fraction = position / travel;
    travel = width;
    paint(wasOpen ? travel : (pending !== null ? pending : fraction * travel));
  }, { passive: true });

  return {
    prepare,
    begin,
    drag,
    finishDrag,
    animate,
    stop,
    reset,
    get position() { return pending !== null ? pending : current(); },
    get travel() { return travel; },
    get hiddenPosition() { return -64; },
  };
}
