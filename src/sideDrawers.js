import { setBackButton } from './telegram.js';
import { createSideMotion, createVelocity, capturePointer, FLICK_SPEED, CAPTURE_PASSIVE } from './drawerMotion.js';

// Visible side tabs. The left panel contains placeholders until real content is added.
export function createSideDrawers({ collection, settingsDrawer, openCollection, beginCollectionDrag, isBlocked }) {
  const layer = document.createElement('div');
  layer.id = 'side-tabs';
  layer.innerHTML = `
    <button type="button" id="left-drawer-tab" class="side-tab side-tab-left" aria-label="Открыть новую панель" aria-controls="left-drawer" aria-expanded="false"><span>Скоро</span></button>
    <button type="button" id="collection-tab" class="side-tab side-tab-right" aria-label="Открыть коллекцию" aria-controls="collection" aria-expanded="false"><span>Коллекция</span></button>`;

  const left = document.createElement('div');
  left.id = 'left-drawer';
  left.hidden = true;
  left.innerHTML = `
    <div class="left-sheet" role="dialog" aria-modal="true" aria-labelledby="left-drawer-title">
      <div class="left-tongue" aria-hidden="true">Скоро</div>

      <div class="col-panel left-panel">
        <div class="col-head">
          <h2 id="left-drawer-title" style="margin-right:auto">Ивенты призыва</h2>
          <button type="button" class="col-close" id="left-drawer-close" aria-label="Закрыть">✕</button>
        </div>
        <div class="left-content events-content">
          <p class="events-lead">Бонусы призыва. Сейчас работает только «2x ивент».</p>
          <div id="left-drawer-content" class="events-list">
            <label class="event-row event-row-live">
              <span class="event-copy">
                <span class="event-kicker">Действует</span>
                <span class="event-title">2x ивент</span>
                <span class="event-desc">Удваивает шанс эпических, легендарных и мифических героев.</span>
              </span>
              <span class="event-switch">
                <span class="event-switch-slot"></span>
                <span class="event-switch-ui" aria-hidden="true"></span>
              </span>
            </label>

            <div class="event-row is-soon" aria-disabled="true">
              <span class="event-copy">
                <span class="event-kicker">Скоро</span>
                <span class="event-title">x15 на героя</span>
                <span class="event-desc">Повышенный шанс выбранного героя. Множитель обычного буста призыва.</span>
              </span>
              <span class="event-hero" aria-hidden="true"><span>?</span><small>герой</small></span>
            </div>

            <div class="event-row is-soon" aria-disabled="true">
              <span class="event-copy">
                <span class="event-kicker">Скоро</span>
                <span class="event-title">x20 Progressive Chance</span>
                <span class="event-desc">Выбор одного героя из пула. Шанс на него растёт, шанс редкости не меняется.</span>
              </span>
              <span class="event-hero" aria-hidden="true"><span>?</span><small>герой</small></span>
            </div>

            <div class="event-row is-soon" aria-disabled="true">
              <span class="event-copy">
                <span class="event-kicker">Скоро</span>
                <span class="event-title">x25 на героя</span>
                <span class="event-desc">Тот же выбор конкретного героя, с более высоким множителем.</span>
              </span>
              <span class="event-hero" aria-hidden="true"><span>?</span><small>герой</small></span>
            </div>

            <div class="event-row is-soon" aria-disabled="true">
              <span class="event-copy">
                <span class="event-kicker">Скоро</span>
                <span class="event-title">Дополнительный легендарный</span>
                <span class="event-desc">Если выпадает легендарный герой, выдаётся ещё один, другой.</span>
              </span>
              <span class="event-soon-mark" aria-hidden="true">—</span>
            </div>

            <div class="event-row is-soon" aria-disabled="true">
              <span class="event-copy">
                <span class="event-kicker">Скоро</span>
                <span class="event-title">Summon Rush</span>
                <span class="event-desc">Турнир призыва: очки за открытые осколки, без изменения шансов.</span>
              </span>
              <span class="event-soon-mark" aria-hidden="true">—</span>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  const doubleInput = document.getElementById('double');
  const doubleSlot = left.querySelector('.event-switch-slot');
  if (doubleInput && doubleSlot) {
    doubleInput.hidden = false;
    doubleInput.removeAttribute('hidden');
    doubleSlot.replaceWith(doubleInput);
  }

  document.body.append(layer, left);

  const leftTab = layer.querySelector('#left-drawer-tab');
  const rightTab = layer.querySelector('#collection-tab');
  const sheet = left.querySelector('.left-sheet');
  const collectionRoot = document.getElementById('collection');
  const motion = createSideMotion(left, sheet, -1);
  let phase = 'closed';

  function sync() {
    const settingsActive = settingsDrawer.isOpen || settingsDrawer.isDragging;
    const hidden = collection.isOpen || phase !== 'closed' || settingsActive || isBlocked();
    if (layer.hidden !== hidden) layer.hidden = hidden;
    const c = String(collection.isOpen);
    const l = String(phase !== 'closed');
    if (rightTab.getAttribute('aria-expanded') !== c) rightTab.setAttribute('aria-expanded', c);
    if (leftTab.getAttribute('aria-expanded') !== l) leftTab.setAttribute('aria-expanded', l);
  }

  function hideLeft(restoreBack = true) {
    const wasVisible = phase !== 'closed';
    motion.reset();
    phase = 'closed';
    left.hidden = true;
    left.className = '';
    sheet.style.transform = '';
    if (restoreBack && wasVisible && !collection.isOpen) setBackButton(false);
    sync();
  }

  function settleLeft(toOpen) {
    if (toOpen) {
      phase = 'opening';
      left.classList.remove('is-leaving');
      motion.animate(motion.travel, () => {
        phase = 'open';
        left.classList.add('is-open');
        sync();
      });
    } else {
      phase = 'closing';
      left.classList.add('is-leaving');
      motion.animate(motion.hiddenPosition, () => hideLeft());
    }
    sync();
  }

  function beginLeft() {
    if (phase !== 'closed' || collection.isOpen || isBlocked()) return false;
    settingsDrawer.close();
    phase = 'opening';
    left.hidden = false;
    left.className = 'is-shown is-pulled is-open';
    motion.prepare(0);
    setBackButton(true, closeLeft);
    sync();
    return true;
  }

  function openLeft() {
    if (!beginLeft()) return;
    settleLeft(true);
  }

  function closeLeft() {
    if (phase === 'closed' || phase === 'closing') return;
    settleLeft(false);
  }

  function showCollection() {
    if (collection.isOpen || phase !== 'closed' || isBlocked()) return;
    settingsDrawer.close();
    openCollection();
    sync();
  }

  function beginRight() {
    if (collection.isOpen || phase !== 'closed' || isBlocked()) return false;
    settingsDrawer.close();
    const ok = beginCollectionDrag ? beginCollectionDrag() : false;
    sync();
    return ok;
  }

  // Keep all entry points mutually exclusive, including existing collection swipes.
  for (const name of ['open', 'beginDrag']) {
    const original = collection[name];
    collection[name] = (...args) => {
      if (phase !== 'closed') return false;
      if (!collection.isOpen && settingsDrawer.isOpen) settingsDrawer.close();
      const result = original(...args);
      sync();
      return result;
    };
  }

  function finishLeftDrag(closing, startPosition, velocity, cancelled = false) {
    motion.finishDrag();
    const distance = closing ? startPosition - motion.position : motion.position;
    const directed = closing ? -velocity : velocity;
    let commit = distance >= (closing ? 72 : 24);
    if (directed >= FLICK_SPEED && distance >= 12) commit = true;
    else if (directed <= -FLICK_SPEED) commit = false;
    if (cancelled) commit = false;
    settleLeft(closing ? !commit : commit);
  }

  let swipe = null;
  const velocity = createVelocity('x');

  function bindTab(tab, direction, activate, which) {
    let start = null;
    let suppressClickUntil = 0;

    tab.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
      velocity.reset(e);
      capturePointer(tab, e.pointerId);
    }, { passive: true });

    // Window listeners survive hiding the tabs when a drawer begins to open.
    window.addEventListener('pointermove', (e) => {
      const s = start;
      if (!s || s.id !== e.pointerId) return;
      velocity.add(e);
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.dragging) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (dx * direction <= 0 || Math.abs(dx) <= Math.abs(dy) * 1.4) {
          if (Math.abs(dy) >= 10) s.vertical = true;
          return;
        }
        if (s.vertical) return;
        const began = which === 'right' ? beginRight() : beginLeft();
        if (!began) {
          start = null;
          suppressClickUntil = performance.now() + 500;
          return;
        }
        s.dragging = true;
        if (which === 'left') motion.begin();
        capturePointer(which === 'right' ? collectionRoot : left, e.pointerId);
        suppressClickUntil = performance.now() + 500;
      }
      if (which === 'right') collection.dragOpen(dx);
      else motion.drag(dx);
    }, CAPTURE_PASSIVE);

    function finish(e, cancelled) {
      const s = start;
      if (!s || s.id !== e.pointerId) return;
      start = null;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (cancelled || s.dragging || Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        suppressClickUntil = performance.now() + 500;
      }
      if (!s.dragging) return;
      velocity.add(e);
      const v = cancelled ? 0 : velocity.get();
      if (which === 'right') {
        if (!cancelled) collection.dragOpen(dx);
        collection.endDrag(v, cancelled);
      } else {
        if (!cancelled) motion.drag(dx);
        finishLeftDrag(false, 0, v, cancelled);
      }
      sync();
    }

    window.addEventListener('pointerup', (e) => finish(e, false), CAPTURE_PASSIVE);
    window.addEventListener('pointercancel', (e) => finish(e, true), CAPTURE_PASSIVE);
    tab.addEventListener('click', (e) => {
      if (e.detail !== 0 && performance.now() < suppressClickUntil) return;
      suppressClickUntil = 0;
      activate();
    });
  }

  bindTab(rightTab, -1, showCollection, 'right');
  bindTab(leftTab, 1, openLeft, 'left');
  left.querySelector('#left-drawer-close').addEventListener('click', closeLeft);
  left.addEventListener('pointerdown', (e) => { if (e.target === left) closeLeft(); }, { passive: true });

  const interactive = 'button, input, label, select, a, textarea, #settings-drawer, #settings-scrim, #collection';
  window.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    swipe = null;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (phase === 'open') {
      if (!left.contains(t) || t.closest('button')) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closing: true, axis: null, dragging: false, start: 0 };
    } else if (phase === 'closed' && !collection.isOpen && !isBlocked() && !settingsDrawer.isOpen && !settingsDrawer.isDragging) {
      if (t.closest(interactive)) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closing: false, axis: null, dragging: false, start: 0 };
    }
    if (swipe) velocity.reset(e);
  }, CAPTURE_PASSIVE);

  window.addEventListener('pointermove', (e) => {
    const s = swipe;
    if (!s || s.id !== e.pointerId) return;
    velocity.add(e);
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.axis && (Math.abs(dx) >= 10 || Math.abs(dy) >= 10)) {
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    }
    if (s.axis !== 'x') return;
    if (!s.dragging) {
      if (s.closing) {
        if (dx >= 0 || phase !== 'open') return;
        motion.begin();
        s.start = motion.position;
        capturePointer(left, e.pointerId);
      } else {
        if (dx <= 0 || settingsDrawer.isOpen || settingsDrawer.isDragging) return;
        if (!beginLeft()) {
          swipe = null;
          return;
        }
        motion.begin();
        capturePointer(left, e.pointerId);
      }
      s.dragging = true;
    }
    if (phase === 'closed' || phase === 'closing') return;
    motion.drag(s.closing ? s.start + Math.min(0, dx) : dx);
  }, CAPTURE_PASSIVE);

  // Prevent the browser from taking over a horizontal drag, while retaining vertical scrolling.
  window.addEventListener('touchmove', (e) => {
    if (!swipe || swipe.axis !== 'x' || !swipe.dragging) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  window.addEventListener('pointerup', (e) => {
    const s = swipe;
    if (s && s.id !== e.pointerId) return;
    swipe = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    velocity.add(e);
    const v = velocity.get();

    if (s.dragging) {
      if (phase !== 'open' && phase !== 'opening') return;
      motion.drag(s.closing ? s.start + Math.min(0, dx) : dx);
      let commitVelocity = v;
      finishLeftDrag(s.closing, s.start, commitVelocity);
      return;
    }

    const quickHorizontal = performance.now() - s.t <= 700 && Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.4;
    if (s.closing) {
      if (phase === 'open' && quickHorizontal && dx < 0) closeLeft();
    } else if (dx >= 65 && Math.abs(dx) > Math.abs(dy) * 1.4 && s.axis !== 'y') {
      openLeft();
    }
  }, CAPTURE_PASSIVE);

  window.addEventListener('pointercancel', (e) => {
    const s = swipe;
    if (!s || s.id !== e.pointerId) return;
    swipe = null;
    if (s.dragging && (phase === 'open' || phase === 'opening')) {
      finishLeftDrag(s.closing, s.start, 0, true);
    }
  }, CAPTURE_PASSIVE);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && phase !== 'closed') closeLeft();
  });

  new MutationObserver(sync).observe(collectionRoot, { attributes: true, attributeFilter: ['hidden', 'class'] });
  new MutationObserver(sync).observe(document.getElementById('settings-drawer'), { attributes: true, attributeFilter: ['class'] });
  sync();

  return {
    sync,
    openLeft,
    closeLeft,
    get isLeftOpen() { return phase !== 'closed'; },
    get isOpen() { return collection.isOpen || phase !== 'closed'; },
  };
}
