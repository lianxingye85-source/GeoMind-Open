/* Cine30 focus and motion lifecycle. Original close and navigation actions remain authoritative. */
(() => {
  'use strict';
  if (window.GeoMindCine30Motion) return;
  const root = document.documentElement;
  root.classList.add('ui29-ready', 'cine30-ready');
  const selector = '.tsb-drawer,.tsb2-drawer,#case45FloatingAI,.modal-mask,.ag2-modal,.def-pdf-modal,.huaihe2-pdf-modal,.h2v81-modal,dialog';
  const focusable = 'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';
  const known = new WeakSet(), origins = new WeakMap(); let lastTrigger = null;
  const drawer = node => node.matches('.tsb-drawer,.tsb2-drawer,#case45FloatingAI');
  const modal = node => node.matches('.modal-mask,.ag2-modal,.def-pdf-modal,.huaihe2-pdf-modal,.h2v81-modal,dialog');
  function visible(node) {
    if (!node.isConnected || node.hidden || node.closest('.hidden') || !node.getClientRects().length) return false;
    const style = getComputedStyle(node); return style.display !== 'none' && style.visibility !== 'hidden';
  }
  function opened(panel) {
    if (panel.matches('dialog')) return panel.open;
    if (panel.id === 'case45FloatingAI') return !panel.hidden && visible(panel);
    if (drawer(panel)) return panel.classList.contains('open');
    return visible(panel);
  }
  const descendants = panel => [...panel.querySelectorAll(focusable)].filter(node => !node.closest('[inert]') && visible(node) && node.tabIndex >= 0);
  function reflect(panel, before, initial = false) {
    const now = opened(panel); panel.dataset.cine30Open = String(now);
    panel.setAttribute('aria-hidden', String(!now));
    if (drawer(panel)) panel.inert = !now;
    if (modal(panel)) {
      if (!panel.hasAttribute('role')) panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', String(now));
      if (!panel.hasAttribute('aria-label') && !panel.hasAttribute('aria-labelledby')) {
        const title = panel.querySelector('h1,h2,h3,[role="heading"]');
        if (title?.textContent.trim()) panel.setAttribute('aria-label', title.textContent.trim());
      }
    }
    if (!initial && now && !before) {
      if (lastTrigger?.isConnected) origins.set(panel, lastTrigger);
      if (modal(panel) && !panel.contains(document.activeElement)) requestAnimationFrame(() => {
        if (visible(panel) && opened(panel)) descendants(panel)[0]?.focus({ preventScroll: true });
      });
    } else if (!initial && !now && before) {
      const trigger = origins.get(panel), focused = document.activeElement;
      if (trigger?.isConnected && visible(trigger) && (panel.contains(focused) || focused === document.body)) requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    }
  }
  function watch(panel) {
    if (known.has(panel)) return; known.add(panel);
    let state = opened(panel); reflect(panel, state, true);
    new MutationObserver(() => { const before = state; state = opened(panel); reflect(panel, before); }).observe(panel, { attributes: true, attributeFilter: ['class', 'hidden', 'open', 'style'] });
  }
  function scan(node = document) {
    if (node.nodeType !== 1 && node !== document) return;
    if (node.matches?.(selector)) watch(node);
    node.querySelectorAll?.(selector).forEach(watch);
  }
  function remember(event) {
    const trigger = event.target.closest('button,a,[role="button"],[data-tsb-action],[data-tsb2-action],[data-case43-action]');
    if (trigger) lastTrigger = trigger;
  }
  document.addEventListener('pointerdown', remember, { capture: true, passive: true });
  document.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') remember(event); }, true);
  function topPanel() {
    const panels = [...document.querySelectorAll(selector)].filter(panel => opened(panel) && visible(panel));
    return panels.sort((a, b) => (parseInt(getComputedStyle(a).zIndex, 10) || 0) - (parseInt(getComputedStyle(b).zIndex, 10) || 0)).at(-1);
  }
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || !['Tab', 'Escape'].includes(event.key)) return;
    const panel = topPanel(); if (!panel) return;
    if (event.key === 'Tab' && modal(panel)) {
      const list = descendants(panel); if (!list.length) return;
      const first = list[0], last = list.at(-1), active = document.activeElement;
      if (!panel.contains(active)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    }
    if (event.key === 'Escape') {
      const close = panel.querySelector('[data-tsb-action="close-drawer"],[data-tsb2-action="close-drawer"],[data-case43-action="close-drawer"],.tsb-drawer-close,.tsb2-drawer-close,button[onclick*="close" i]');
      if (close && visible(close) && !close.disabled) { event.preventDefault(); event.stopPropagation(); close.click(); }
    }
  }, true);
  scan();
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(scan))).observe(root, { childList: true, subtree: true });
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion() {
    let manual = false; try { manual = GeoMindLocal.getItem('geomind.ui.cine30.reducedMotion') === '1' || GeoMindLocal.getItem('geomind.ui.ui29.reducedMotion') === '1'; } catch (_) {}
    root.classList.toggle('ui29-motion-reduced', manual || media.matches);
  }
  media.addEventListener('change', syncMotion); GeoMindLocal.onChange( syncMotion); syncMotion();
  const api = { version: '30.0.0', scan }; window.GeoMindCine30Motion = api; window.GeoMindUI29Motion = api;
})();
