/* Cine30: interruptible archive drum, local assets, original lesson-entry nodes. */
(() => {
  'use strict';
  if (window.GeoMindCine30Catalog) return;
  const VERSION = '31.0.0', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rubber = (v, min, max, size = 1) => {
    if (v < min) { const d = v - min; return min + d * size * .45 / (size + .45 * Math.abs(d)); }
    if (v > max) { const d = v - max; return max + d * size * .45 / (size + .45 * Math.abs(d)); }
    return v;
  };
  let controller = null, discovery;
  function mount() {
    const host = document.getElementById('case45Catalog'), hub = document.getElementById('courseHub');
    if (!host || !hub || !host.children.length) return false;
    if (host.dataset.cine30Mounted) return true;
    host.dataset.cine30Mounted = VERSION;
    const scene = document.createElement('div');
    scene.id = 'ui29CatalogScene'; scene.tabIndex = 0;
    scene.setAttribute('role', 'region'); scene.setAttribute('aria-roledescription', '课程案卷滚筒');
    scene.setAttribute('aria-label', '课程目录；用上下方向键切换，按 Tab 选择进入按钮');
    host.before(scene); scene.append(host); host.tabIndex = -1;
    const controls = document.createElement('nav'), rail = document.createElement('nav');
    controls.id = 'ui29CatalogControls'; controls.setAttribute('aria-label', '课程切换');
    controls.innerHTML = '<span id="ui29CatalogCounter" role="status" aria-live="polite" aria-atomic="true"></span><span id="ui29CatalogHint">滚轮、拖动或 ↑ ↓ 切换案卷</span><button type="button" data-ui29-catalog="prev" aria-label="上一课">↑ 上一卷</button><button type="button" data-ui29-catalog="next" aria-label="下一课">下一卷 ↓</button><button type="button" data-ui29-catalog="motion" aria-pressed="false">减少动效</button>';
    rail.id = 'ui29CatalogRail'; rail.setAttribute('aria-label', '跳转课程'); scene.append(rail, controls);
    const counter = controls.querySelector('#ui29CatalogCounter'), prev = controls.querySelector('[data-ui29-catalog="prev"]'), next = controls.querySelector('[data-ui29-catalog="next"]'), motionButton = controls.querySelector('[data-ui29-catalog="motion"]');
    const media = matchMedia('(prefers-reduced-motion: reduce)'); let manual = false;
    try { manual = GeoMindLocal.getItem('geomind.ui.cine30.reducedMotion') === '1' || GeoMindLocal.getItem('geomind.ui.ui29.reducedMotion') === '1'; } catch (_) {}
    let cards = [], position = 0, target = 0, velocity = 0, index = -1, mode = '', frame = 0, lastTime = 0, drag = null, wheelTimer = 0, resizeFrame = 0, step = 0, depth = 0, height = 1, active = false, suppressClick = 0;
    const reduced = () => manual || media.matches || !CSS.supports('transform-style', 'preserve-3d');
    const radius = (h, n) => n > 2 ? Math.max(1, h / (2 * Math.tan(Math.PI / n))) : Math.max(1, h);
    function setCurrent(force = false) {
      const value = clamp(Math.round(position), 0, Math.max(0, cards.length - 1));
      if (!force && value === index) return;
      const previous = cards[index], focusWasInCard = previous && previous.contains(document.activeElement);
      index = value; mode = cards[index]?.dataset.case45Mode || mode;
      cards.forEach((card, i) => {
        const on = i === index; card.classList.toggle('ui29-current', on); card.inert = !on;
        card.setAttribute('aria-hidden', String(!on));
        const img = card.querySelector('.case45-cover'); if (img && Math.abs(i - index) <= 1) img.loading = 'eager';
      });
      [...rail.children].forEach((button, i) => button.setAttribute('aria-current', String(i === index)));
      prev.disabled = index === 0; next.disabled = index >= cards.length - 1;
      counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
      if (focusWasInCard && previous !== cards[index] && active) scene.focus({ preventScroll: true });
    }
    function render() {
      // Keep the parent facing forward. Relative face angles avoid opposing
      // parent/child 90-degree rotations in browser pointer hit testing.
      host.style.transform = reduced() ? 'none' : `translateZ(${-depth}px)`;
      cards.forEach((card, i) => {
        card.style.transform = `rotateX(${(position - i) * step}deg) translateZ(${depth}px)`;
      });
      setCurrent();
      // At rest, the actual original entry is an ordinary 2D button. No clone,
      // overlay forwarding, synthetic activation or permission override.
      const resting = !frame && !drag && Math.abs(position - target) < .0008 && Math.abs(position - Math.round(position)) < .0008;
      scene.classList.toggle('ui31-resting', resting);
    }
    function measure() {
      if (!scene.clientHeight || !cards.length) return;
      height = scene.clientHeight; step = 360 / cards.length; depth = radius(height, cards.length);
      render();
    }
    function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; lastTime = 0; scene.classList.remove('ui29-moving'); render(); }
    function tick(now) {
      if (!active) { stop(); return; }
      if (!lastTime) lastTime = now;
      const dt = Math.min(.026, Math.max(.001, (now - lastTime) / 1000)); lastTime = now;
      const omega = 2 * Math.PI / .46;
      velocity += (-2 * omega * velocity - omega * omega * (position - target)) * dt;
      position += velocity * dt; render();
      if (Math.abs(position - target) < .0008 && Math.abs(velocity) < .008) { position = target; velocity = 0; render(); stop(); return; }
      frame = requestAnimationFrame(tick);
    }
    function animate() {
      if (reduced() || !active) { stop(); position = target; velocity = 0; render(); return; }
      if (!frame) { scene.classList.remove('ui31-resting'); scene.classList.add('ui29-moving'); frame = requestAnimationFrame(tick); }
    }
    function go(value, options = {}) {
      if (!Number.isFinite(value) || !cards.length) return;
      target = clamp(value, 0, cards.length - 1);
      if (Number.isFinite(options.seed)) velocity = clamp(options.seed, -6, 6);
      if (options.instant || reduced()) { stop(); position = target; velocity = 0; render(); } else animate();
    }
    function snap() { wheelTimer = 0; go(Math.round(target)); }
    function paintMotion() {
      const isReduced = reduced(); scene.classList.toggle('ui29-reduced', isReduced);
      document.documentElement.classList.toggle('ui29-motion-reduced', isReduced);
      motionButton.disabled = media.matches;
      motionButton.setAttribute('aria-pressed', String(isReduced));
      motionButton.textContent = media.matches ? '系统减少动效' : manual ? '开启 3D 动效' : '减少动效';
      window.dispatchEvent(new CustomEvent('cine30:motion', { detail: { reduced: isReduced } }));
    }
    function reconcile() {
      stop(); clearTimeout(wheelTimer); wheelTimer = 0;
      const oldMode = mode; cards = [...host.children].filter(card => card.matches('.case45-course'));
      if (!cards.length) return;
      const kept = cards.findIndex(card => card.dataset.case45Mode === oldMode);
      position = target = kept >= 0 ? kept : clamp(index, 0, cards.length - 1); velocity = 0;
      rail.replaceChildren(...cards.map((card, i) => {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = String(i + 1).padStart(2, '0');
        button.setAttribute('aria-label', '调阅第 ' + (i + 1) + ' 份案卷：' + (card.querySelector('h2')?.textContent || ''));
        button.dataset.courseTitle = card.querySelector('h2')?.textContent || '';
        button.addEventListener('click', () => { clearTimeout(wheelTimer); go(i); }); return button;
      }));
      paintMotion(); measure(); setCurrent(true);
    }
    function updateVisibility() {
      active = !document.hidden && !hub.hidden && !hub.classList.contains('hidden') && !!hub.getClientRects().length;
      if (!active) {
        clearTimeout(wheelTimer); wheelTimer = 0; drag = null; scene.classList.remove('ui29-dragging'); stop();
        position = target = clamp(Math.round(target), 0, Math.max(0, cards.length - 1)); velocity = 0; render();
      } else { measure(); setCurrent(true); }
    }
    const interactive = 'button,a,input,textarea,select,[contenteditable="true"],[role="button"]';
    function scrollBox(el) { const box = el.closest('.case45-course-copy'); return box && box.scrollHeight > box.clientHeight + 2 ? box : null; }
    controls.addEventListener('click', event => {
      const button = event.target.closest('[data-ui29-catalog]'); if (!button) return;
      clearTimeout(wheelTimer);
      if (button.dataset.ui29Catalog === 'motion') {
        manual = !manual; try { GeoMindLocal.setItem('geomind.ui.cine30.reducedMotion', manual ? '1' : '0'); GeoMindLocal.setItem('geomind.ui.ui29.reducedMotion', manual ? '1' : '0'); } catch (_) {}
        paintMotion(); go(Math.round(target), { instant: true });
      } else go(Math.round(target) + (button.dataset.ui29Catalog === 'next' ? 1 : -1));
    });
    scene.addEventListener('wheel', event => {
      if (!active || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.target.closest('textarea,input,select,[contenteditable="true"]')) return;
      // A long readable description owns its scroll, including at both boundaries.
      if (scrollBox(event.target)) return;
      if (!event.deltaY) return;
      event.preventDefault(); const raw = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? height : 1);
      const change = Math.sign(raw) * (Math.abs(raw) >= 50 ? clamp(Math.abs(raw) / 130, .56, .8) : Math.abs(raw) / 180);
      target = clamp(target + change, 0, cards.length - 1); animate();
      clearTimeout(wheelTimer); wheelTimer = setTimeout(snap, 105);
    }, { passive: false });
    scene.addEventListener('pointerdown', event => {
      if (event.target.closest(interactive)) { suppressClick = 0; return; }
      if (!active || event.button !== 0 || reduced() || event.target.closest(interactive) || event.target.closest('.case45-course-copy') || event.target.closest('#ui29CatalogControls,#ui29CatalogRail')) return;
      clearTimeout(wheelTimer); stop();
      drag = { id: event.pointerId, startY: event.clientY, start: position, lastY: event.clientY, lastT: performance.now(), velocity: 0, moved: false };
      scene.setPointerCapture?.(event.pointerId);
    });
    scene.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const now = performance.now(), dy = drag.startY - event.clientY;
      if (!drag.moved && Math.abs(dy) < 8) return;
      drag.moved = true; event.preventDefault(); scene.classList.add('ui29-dragging');
      const dt = Math.max(8, now - drag.lastT) / 1000, speed = (drag.lastY - event.clientY) / height / dt;
      drag.velocity = drag.velocity * .65 + speed * .35; drag.lastY = event.clientY; drag.lastT = now;
      position = rubber(drag.start + dy / height, 0, cards.length - 1, 1.1); target = position; render();
    }, { passive: false });
    function release(event, cancelled = false) {
      if (!drag || drag.id !== event.pointerId) return;
      const previous = drag; drag = null; scene.classList.remove('ui29-dragging');
      if (scene.hasPointerCapture?.(event.pointerId)) scene.releasePointerCapture(event.pointerId);
      if (previous.moved) suppressClick = performance.now() + 350;
      const speed = performance.now() - previous.lastT > 110 ? 0 : previous.velocity;
      go(Math.round(clamp(position + (cancelled ? 0 : speed * .2), 0, cards.length - 1)), { seed: cancelled ? 0 : speed });
    }
    scene.addEventListener('pointerup', event => release(event));
    scene.addEventListener('pointercancel', event => release(event, true));
    scene.addEventListener('lostpointercapture', event => release(event, true));
    scene.addEventListener('click', event => { if (event.detail !== 0 && performance.now() < suppressClick) { event.preventDefault(); event.stopPropagation(); } }, true);
    scene.addEventListener('keydown', event => {
      if (!active || event.defaultPrevented || event.target.closest('input,textarea,select,[contenteditable="true"]') || event.altKey || event.ctrlKey || event.metaKey) return;
      const keys = { ArrowDown: index + 1, PageDown: index + 1, ArrowUp: index - 1, PageUp: index - 1, Home: 0, End: cards.length - 1 };
      if (!(event.key in keys) || (scrollBox(event.target) && !event.target.closest('button'))) return;
      event.preventDefault(); clearTimeout(wheelTimer); go(keys[event.key], { instant: true }); scene.focus({ preventScroll: true });
    });
    new ResizeObserver(() => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(() => { updateVisibility(); measure(); }); }).observe(scene);
    new MutationObserver(reconcile).observe(host, { childList: true });
    new MutationObserver(updateVisibility).observe(hub, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    document.addEventListener('visibilitychange', updateVisibility);
    media.addEventListener('change', () => { paintMotion(); go(Math.round(target), { instant: true }); });
    updateVisibility(); reconcile();
    controller = { version: VERSION, go, radius, get index() { return index; }, get count() { return cards.length; }, get moving() { return !!frame; }, get reduced() { return reduced(); } };
    return true;
  }
  function boot() { if (mount()) return; discovery = new MutationObserver(() => { if (mount()) { discovery.disconnect(); discovery = null; } }); discovery.observe(document.body, { childList: true, subtree: true }); }
  const api = { version: VERSION, get controller() { return controller; }, rubber };
  window.GeoMindCine30Catalog = api; window.GeoMindUI29Catalog = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})();
