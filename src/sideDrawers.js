import { setBackButton } from './telegram.js';

// Visible side tabs. The left panel contains placeholders until real content is added.
export function createSideDrawers({ collection, settingsDrawer, openCollection, isBlocked }) {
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
          <h2 id="left-drawer-title" style="margin-right:auto">Новый раздел</h2>
          <button type="button" class="col-close" id="left-drawer-close" aria-label="Закрыть">✕</button>
        </div>
        <div class="left-content">
          <p>Здесь пока тестовое наполнение. Скоро добавим настоящий контент.</p>
          <div id="left-drawer-content" class="left-grid">
            ${[1, 2, 3, 4, 5, 6].map((n) => `<div class="col-tile"><div class="left-placeholder">?</div><div class="col-name">Заглушка ${n}</div></div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  document.body.append(layer, left);

  const leftTab = layer.querySelector('#left-drawer-tab');
  const rightTab = layer.querySelector('#collection-tab');
  const sheet = left.querySelector('.left-sheet');
  const collectionRoot = document.getElementById('collection');
  let phase = 'closed';
  let timer = 0;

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
    clearTimeout(timer);
    const wasVisible = phase !== 'closed';
    phase = 'closed';
    left.hidden = true;
    left.className = '';
    sheet.style.transform = '';
    if (restoreBack && wasVisible && !collection.isOpen) setBackButton(false);
    sync();
  }

  function openLeft() {
    if (phase !== 'closed' || collection.isOpen || isBlocked()) return;
    settingsDrawer.close();
    clearTimeout(timer);
    phase = 'opening';
    left.hidden = false;
    left.className = 'is-shown';
    setBackButton(true, closeLeft);
    sync();
    void left.offsetWidth;
    requestAnimationFrame(() => {
      if (phase !== 'opening') return;
      left.classList.add('is-pulled');
      timer = setTimeout(() => {
        if (phase !== 'opening') return;
        phase = 'open';
        left.classList.add('is-open');
      }, 380);
    });
  }

  function closeLeft() {
    if (phase === 'closed' || phase === 'closing') return;
    clearTimeout(timer);
    phase = 'closing';
    left.classList.remove('is-dragging');
    left.classList.add('is-leaving');
    sheet.style.transform = '';
    timer = setTimeout(() => hideLeft(), 380);
    sync();
  }

  function showCollection() {
    if (collection.isOpen || phase !== 'closed' || isBlocked()) return;
    settingsDrawer.close();
    openCollection();
    sync();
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

  function bindTab(tab, direction, activate) {
    let start = null;
    let suppressClickUntil = 0;
    tab.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { tab.setPointerCapture(e.pointerId); } catch {}
    });
    tab.addEventListener('pointerup', (e) => {
      const s = start;
      start = null;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) suppressClickUntil = performance.now() + 500;
      if (dx * direction >= 24 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        suppressClickUntil = performance.now() + 500;
        activate();
      }
    });
    tab.addEventListener('pointercancel', () => {
      start = null;
      suppressClickUntil = performance.now() + 500;
    });
    tab.addEventListener('click', (e) => {
      if (e.detail !== 0 && performance.now() < suppressClickUntil) return;
      suppressClickUntil = 0;
      activate();
    });
  }

  bindTab(rightTab, -1, showCollection);
  bindTab(leftTab, 1, openLeft);
  left.querySelector('#left-drawer-close').addEventListener('click', closeLeft);
  left.addEventListener('pointerdown', (e) => { if (e.target === left) closeLeft(); });

  let swipe = null;
  const interactive = 'button, input, label, select, a, textarea, #settings-drawer, #settings-scrim, #collection';
  window.addEventListener('pointerdown', (e) => {
    swipe = null;
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (phase === 'open') {
      if (!left.contains(t) || t.closest('button')) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closing: true, axis: null };
    } else if (phase === 'closed' && !collection.isOpen && !isBlocked() && !settingsDrawer.isOpen && !settingsDrawer.isDragging) {
      if (t.closest(interactive)) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closing: false, axis: null };
    }
  }, true);

  window.addEventListener('pointermove', (e) => {
    const s = swipe;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.axis && (Math.abs(dx) >= 10 || Math.abs(dy) >= 10)) {
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    }
    if (s.closing && s.axis === 'x' && phase === 'open') {
      left.classList.add('is-dragging');
      sheet.style.transform = `translateX(${Math.min(0, dx)}px)`;
    }
  }, true);

  window.addEventListener('pointerup', (e) => {
    const s = swipe;
    swipe = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const quickHorizontal = performance.now() - s.t <= 700 && Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.4;
    if (s.closing) {
      if (phase !== 'open') return;
      left.classList.remove('is-dragging');
      if ((s.axis === 'x' && dx <= -72) || (quickHorizontal && dx < 0)) closeLeft();
      else sheet.style.transform = '';
    } else if (dx >= 65 && Math.abs(dx) > Math.abs(dy) * 1.4 && s.axis !== 'y') {
      openLeft();
    }
  }, true);

  window.addEventListener('pointercancel', () => {
    swipe = null;
    left.classList.remove('is-dragging');
    if (phase === 'open') sheet.style.transform = '';
  }, true);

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
