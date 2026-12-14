/* Public classroom integration shared by the retained lesson interfaces. */
(() => {
  'use strict';
  const storage = window.localStorage;
  let scope = 'welcome';
  let activeIdentity = null;
  const prefix = () => 'geomind:' + scope + ':';
  const cache = {
    getItem(key) { return storage.getItem(prefix() + key); },
    setItem(key, value) { storage.setItem(prefix() + key, value); },
    removeItem(key) { storage.removeItem(prefix() + key); },
    keys() { const p = prefix(); return Object.keys(storage).filter(k => k.startsWith(p)).map(k => k.slice(p.length)); },
    key(index) { return this.keys()[index] ?? null; },
    get length() { return this.keys().length; },
    db(name) { return prefix() + name; },
    onChange(handler) {
      window.addEventListener('storage', event => {
        if (event.key?.startsWith(prefix())) handler({key:event.key.slice(prefix().length), newValue:event.newValue, oldValue:event.oldValue});
      });
    },
    activate(identity) {
      activeIdentity = identity;
      scope = identity ? [identity.cache_scope, identity.role, identity.username || 'teacher',
        identity.account_epoch33 || ''].map(x => encodeURIComponent(x || '')).join('/') : 'welcome';
      window.dispatchEvent(new Event('geomind-cache-scope'));
      document.documentElement.classList.toggle('demo-session', Boolean(identity?.demo));
      if (identity) sessionStorage.setItem('geomind-resume', 'yes');
      else sessionStorage.removeItem('geomind-resume');
    }
  };
  window.GeoMindLocal = cache;
  window.GeoMindExportName = name => {
    const filename = String(name);
    return activeIdentity?.demo && !filename.startsWith('演示数据_') ? '演示数据_' + filename : filename;
  };

  const previousStages = new Map();
  function stageFor(mode) {
    const visible = el => el && el.getClientRects().length && !el.closest('.hidden,[hidden]');
    const selectors = mode === 8 ? '.ag2-stage' : mode === 6 ? '#page-defense-l1 .def-pane' :
      mode === 7 ? '#page-defense-l2 .l8-stage' : '#platform .page';
    for (const page of document.querySelectorAll(selectors)) {
      const n = page.id.match(/(?:stage|step)([1-5])$/)?.[1];
      if (n && visible(page)) { previousStages.set(mode, Math.min(4, Number(n))); break; }
    }
    return previousStages.get(mode) || 1;
  }
  window.GeoMindAIContext = () => {
    const mode = typeof currentLesson === 'undefined' ? 0 : Number(currentLesson);
    const entry = window.GeoMindCourseRegistry?.find(c => c.mode === mode);
    return {course:entry?.id, stage:stageFor(mode)};
  };
  function syncStage() {
    if (typeof currentLesson !== 'undefined') stageFor(Number(currentLesson));
  }
  document.addEventListener('click', syncStage, true);

  async function startDemo(role) {
    const buttons = [...document.querySelectorAll('[data-demo-role]')];
    if (buttons.some(button => button.disabled)) return;
    const trigger = buttons.find(button => button.dataset.demoRole === role);
    const label = trigger.textContent;
    const error = document.getElementById('loginError');
    error.textContent = '';
    trigger.setAttribute('aria-busy', 'true');
    trigger.textContent = '连接中…';
    buttons.forEach(b => b.disabled = true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/demo/start', {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({role}),signal:controller.signal});
      const result = await response.json();
      if (!response.ok) throw Error(result.error?.message || result.error || '体验课堂暂时无法创建');
      await window.GeoMindAccess.restore(result);
    } catch (e) {
      error.textContent = e.name === 'AbortError' ? '连接超时，请重新选择体验身份。'
        : e instanceof TypeError || e instanceof SyntaxError ? '无法连接体验课堂，请检查网络后重试。' : e.message;
    } finally {
      clearTimeout(timeout);
      buttons.forEach(b => b.disabled = false);
      trigger.textContent = label;
      trigger.removeAttribute('aria-busy');
    }
  }

  let aiRequest = 0;
  async function openAIRules() {
    if (activeIdentity?.role !== 'teacher') return;
    const panel = document.getElementById('competitionAI');
    if (panel.open) return;
    const seq = ++aiRequest;
    const selector = panel.querySelector('select');
    selector.replaceChildren(...window.GeoMindCourseRegistry.filter(c => !c.extension).map(c => new Option(c.title, c.id)));
    const selected = document.getElementById('teacherCourseFilter')?.value;
    selector.value = String(window.GeoMindCourseRegistry.find(c => c.key === selected)?.id || 1);
    const host = panel.querySelector('fieldset'), message = panel.querySelector('[role="status"]');
    const save = panel.querySelector('[data-save]');
    save.onclick = null;
    save.disabled = selector.disabled = host.disabled = true;
    host.replaceChildren();
    message.textContent = '正在读取课堂设置…';
    panel.showModal();
    let rules;
    function render() {
      const course = window.GeoMindCourseRegistry.find(c => c.id === Number(selector.value));
      const flags = rules[String(course.id)] || [true,true,true,true];
      host.replaceChildren(...course.stages.map((title, i) => {
        const label = document.createElement('label'), input = document.createElement('input');
        input.type = 'checkbox'; input.checked = flags[i];
        label.append(input, ' 环节' + (i+1) + ' · ' + title);
        return label;
      }));
    }
    try {
      const info = await window.GeoMindServerBridge.api('/api/classroom/ai');
      if (seq !== aiRequest) return;
      rules = info.rules; render(); save.disabled = selector.disabled = host.disabled = false; message.textContent = '';
      selector.onchange = () => { message.textContent = ''; render(); };
      panel.querySelector('[data-save]').onclick = async () => {
        const course = Number(selector.value), stages = [...host.querySelectorAll('input')].map(el => el.checked);
        save.disabled = host.disabled = selector.disabled = true;
        message.textContent = '正在保存开放设置…';
        try {
          await window.GeoMindServerBridge.api('/api/classroom/ai', {method:'POST', body:JSON.stringify({course,stages})});
          if (seq !== aiRequest) return;
          rules[String(course)] = stages; message.textContent = '本课时的 AI 开放设置已保存。';
        } catch (e) {
          if (seq === aiRequest) message.textContent = '保存失败，请重试。' + e.message;
        } finally {
          if (seq === aiRequest) save.disabled = host.disabled = selector.disabled = false;
        }
      };
    } catch (e) { if (seq === aiRequest) message.textContent = '读取失败，请关闭后重试。' + e.message; }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    for(const course of window.GeoMindCourseRegistry.filter(c=>c.extension)){
      const link=document.createElement('a');link.href='/extensions/'+encodeURIComponent(course.code);link.textContent='拓展管理 · '+course.title;document.querySelector('.competition-toolbar')?.append(link);
    }
    document.querySelectorAll('[data-demo-role]').forEach(button => button.addEventListener('click', () => startDemo(button.dataset.demoRole)));
    document.addEventListener('click', e => {
      if (e.target.closest('[data-open-ai-rules]')) openAIRules();
      if (e.target.closest('[data-project-info]')) document.getElementById('competitionInfo').showModal();
    });
    if (!sessionStorage.getItem('geomind-resume')) return;
    try {
      const identity = await window.GeoMindServerBridge.api('/api/auth/session');
      if (!['teacher','student'].includes(identity.role)) {cache.activate(null); return;}
      if (identity.role === 'student') Object.assign(identity, await window.GeoMindServerBridge.api('/api/state'));
      await window.GeoMindAccess.restore(identity);
    } catch { cache.activate(null); }
  });
})();
