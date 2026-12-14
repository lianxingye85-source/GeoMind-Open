/* CASE 002 · 档案研讨序幕。独立呈现对白，不参与关卡与作业判定。 */
(function () {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const lines = [
    { role: '档案员', mark: '旧案与新图', speaker: 'archive', text: '上一课，你曾对着老地图作出选择。现在，1935年的旧档案旁边多了一张2020年人口图。把它们放在一起，你的第一眼会停在哪里？' },
    { role: '研究员 · 甲', mark: '把地图拉远', speaker: 'wide', text: '先看整个中国。那条熟悉的疏密分界，还能找出来吗？我想先留下一个判断，再让后面的地图来检验它。' },
    { role: '研究员 · 乙', mark: '把地图拉近', speaker: 'close', text: '我更想看看界线两边的内部。哪些地方聚来了更多人，哪些地方正在减少？全国的一句话，能把这些变化都讲清楚吗？' },
    { role: '值班研究员', mark: '轮到你接手', speaker: 'archive', text: '这次就查清两件事：全国格局延续了吗，局部人口怎样变化？带着新旧地图出发，再用证据说清你最后的判断。' }
  ];
  const state = { mounted: false, index: 0, owner: '' };
  function owner() { try { return String(currentUser || data?.name || ''); } catch (_) { return ''; } }
  function fields() { try { return data?.topic1Lesson2?.fields || {}; } catch (_) { return {}; } }
  function remember() {
    try {
      if (!currentUser || currentRole === 'teacher' || !data?.topic1Lesson2) return;
      data.topic1Lesson2.fields ??= {};
      data.topic1Lesson2.fields.t1l2PrologueSeen = '1';
      if (typeof save === 'function') save();
    } catch (_) { /* Reading the optional prologue never interrupts the lesson. */ }
  }
  function silhouette(kind) {
    return `<span class="tsb235-person tsb235-person-${kind}" aria-hidden="true"><i></i><b></b><em></em></span>`;
  }
  function render() {
    const card = $('#tsb235Story');
    if (!card) return;
    const line = lines[state.index];
    $('#tsb235Speaker', card).textContent = line.role;
    $('#tsb235Dialogue', card).textContent = line.text;
    $('#tsb235Progress', card).textContent = `${String(state.index + 1).padStart(2, '0')} / 04`;
    $('#tsb235Topic', card).textContent = line.mark;
    $('[data-tsb235-story="prev"]', card).disabled = state.index === 0;
    $('[data-tsb235-story="next"]', card).hidden = state.index === lines.length - 1;
    $('#tsb235Begin', card).hidden = state.index !== lines.length - 1;
    card.querySelectorAll('.tsb235-person').forEach(el => el.classList.toggle('tsb235-speaking', el.classList.contains('tsb235-person-' + line.speaker)));
    card.querySelectorAll('.tsb235-step').forEach((el, i) => {
      el.classList.toggle('tsb235-step-active', i === state.index);
      el.classList.toggle('tsb235-step-done', i < state.index);
    });
  }
  function go(index) {
    state.index = Math.max(0, Math.min(lines.length - 1, Number(index) || 0));
    render();
    if (state.index === lines.length - 1) remember();
  }
  function sync(force = false) {
    const name = owner();
    if (force || state.owner !== name) {
      state.owner = name;
      state.index = fields().t1l2PrologueSeen ? lines.length - 1 : 0;
      render();
    }
  }
  function wrap(name) {
    const before = window[name];
    if (typeof before !== 'function' || before.__tsb235Story) return;
    const after = function () { const out = before.apply(this, arguments); sync(); return out; };
    after.__tsb235Story = true;
    window[name] = after;
  }
  function init() {
    if (state.mounted) return;
    window.Topic1Lesson2UI?.init();
    const opening = $('#page-t1l2-home #tsb2Opening');
    if (!opening) return;
    state.mounted = true;
    opening.closest('.tsb2-hero')?.classList.add('tsb235-story-hero');
    const card = document.createElement('section');
    card.id = 'tsb235Story';
    card.className = 'tsb235-story';
    card.setAttribute('aria-label', '第二课时档案研讨序幕');
    card.innerHTML = `<div class="tsb235-room-head"><span><i aria-hidden="true"></i> 2020 · 人口档案复核室</span><span>CASE 002</span></div>
      <div class="tsb235-scene" aria-hidden="true"><div class="tsb235-window"><i></i><i></i><i></i><i></i></div><span class="tsb235-scene-note">旧案重启 · 新图到件</span><div class="tsb235-cast">${silhouette('wide')}${silhouette('archive')}${silhouette('close')}</div><div class="tsb235-desk"><span>1935</span><span>2020</span></div></div>
      <div class="tsb235-dialogue-box"><div class="tsb235-dialogue-meta"><b id="tsb235Speaker"></b><span id="tsb235Topic"></span></div><p id="tsb235Dialogue" aria-live="polite" aria-atomic="true"></p><div class="tsb235-control-row"><button class="tsb235-text-button" type="button" data-tsb235-story="prev">← 上一句</button><div class="tsb235-progress"><span id="tsb235Progress"></span><div aria-hidden="true">${lines.map(() => '<i class="tsb235-step"></i>').join('')}</div></div><button class="tsb235-next" type="button" data-tsb235-story="next">继续听 →</button><button class="tsb235-next" type="button" id="tsb235Begin" data-tsb2-action="start" hidden>接手档案 →</button></div></div>
      <div class="tsb235-room-foot"><small>课堂情境对话</small><button class="tsb235-text-button" type="button" data-tsb235-story="replay">重新听一遍 ↺</button></div>`;
    opening.replaceWith(card);
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-tsb235-story]');
      if (!button) return;
      event.preventDefault();
      const action = button.dataset.tsb235Story;
      go(action === 'replay' ? 0 : state.index + (action === 'prev' ? -1 : 1));
    });
    ['enterCourse', 'studentLogin', 'teacherLogin', 'logout'].forEach(wrap);
    sync(true);
  }
  window.Topic1Lesson2Story = { init, go, sync, version: '3.5.0' };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
