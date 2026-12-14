/* GeoMind R72: scope the existing lesson-five teacher tools to CASE005. */
(() => {
  'use strict';
  if (window.GeoMindTeacherScope72) return;
  const COURSE = '专题三·第一课时';
  const BUTTON_ID = 'l5-teacher-open';
  const SCOPE = 'data-l5-teacher-scope-r72';
  const wrapped = new WeakSet();
  let queued = false;
  const element = id => document.getElementById(id);
  function role() {
    try { return typeof currentRole === 'string' ? currentRole : ''; }
    catch (_) { return ''; }
  }
  function selectedCourse() { return element('teacherCourseFilter')?.value || ''; }
  function allowed() { return role() === 'teacher' && selectedCourse() === COURSE; }
  function scoped(fn) {
    if (typeof fn !== 'function' || wrapped.has(fn)) return fn;
    const result = function (...args) {
      sync();
      if (!allowed()) return false;
      return fn.apply(this, args);
    };
    wrapped.add(result);
    return result;
  }
  function assignAttribute(node, name, value) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  }
  function sync() {
    const on = allowed();
    const button = element(BUTTON_ID);
    if (button) {
      assignAttribute(button, SCOPE, on ? 'on' : 'off');
      if (button.hidden === on) button.hidden = !on;
      if (button.disabled === on) button.disabled = !on;
      assignAttribute(button, 'aria-hidden', on ? 'false' : 'true');
      if (button.tabIndex !== (on ? 0 : -1)) button.tabIndex = on ? 0 : -1;
      button.onclick = scoped(button.onclick);
    }
    // Retain the existing summary, drawing and ZIP implementations unchanged.
    // Guard the published entry points as well as the legacy button's onclick.
    const tools = window.GeoMindLesson5;
    if (tools) {
      tools.openTeacher = scoped(tools.openTeacher);
      tools.exportAll = scoped(tools.exportAll);
    }
    const teacherPage = element('page-teacher');
    for (const dialog of document.querySelectorAll('dialog.l5-dialog')) {
      if (on && teacherPage && !teacherPage.classList.contains('hidden')) {
        assignAttribute(dialog, SCOPE, 'dialog');
      } else if (!on && (dialog.hasAttribute(SCOPE) || dialog.classList.contains('l5-teacher-dialog'))) {
        if (dialog.open && typeof dialog.close === 'function') dialog.close();
      }
    }
    return on;
  }
  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; sync(); });
  }
  // Capture blocks a stale button even before a scheduled UI update has run.
  document.addEventListener('click', event => {
    if (!event.target?.closest?.('#' + BUTTON_ID)) return;
    sync();
    if (!allowed()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('change', event => {
    if (!['teacherCourseFilter', 'teacherQuickCourseV11'].includes(event.target?.id)) return;
    sync();
    // The quick filter's inline handler updates the main selector afterwards.
    schedule();
  }, true);
  function init() {
    if (!element('teacher-scope-r72-style')) {
      const style = document.createElement('style');
      style.id = 'teacher-scope-r72-style';
      style.textContent = '#l5-teacher-open:not([data-l5-teacher-scope-r72="on"]){display:none!important}';
      document.head.append(style);
    }
    sync();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    // Programmatic course/role switches do not always dispatch a change event.
    // This only reads the selector and writes when a value has changed.
    setInterval(sync, 500);
    window.addEventListener('pageshow', schedule);
  }
  window.GeoMindTeacherScope72 = Object.freeze({
    version: 'R72', course: COURSE, sync,
    state: () => ({ role: role(), selectedCourse: selectedCourse(), allowed: allowed(),
      buttonHidden: element(BUTTON_ID)?.hidden ?? true,
      buttonDisabled: element(BUTTON_ID)?.disabled ?? true })
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
