/* Cine30: investigative scenes. Course gates, answers and original actions remain authoritative. */
(() => {
  'use strict';
  if (window.GeoMindCinema30) return;
  const $ = (s, r = document) => r.querySelector(s);
  const all = (s, r = document) => [...r.querySelectorAll(s)];
  const ROOT = '/assets/upgrade32/';
  let modulePromise, renderer = null, renderedHost = null, serial = 0, queued = false;
  let flat = false;
  try { flat = GeoMindLocal.getItem('geomind.cine30.flat') === '1'; } catch (_) {}
  const scenes = {
    historical: {
      id: 'cine30Historical', page: '#page-home .tsb-page', code: 'CASE 001', year: '1934 / 南京',
      title: '一封急电。<br>四个方向。',
      lead: '工厂、学校与人群需要新的落脚点。四份主张摆上桌面。先留下你的直觉，再让地图决定：坚持，还是改变？',
      items: [
        ['telegram', '01', '拆开电报', '电报机', '沿海与东部的风险正在上升。如果必须向内地转移，你会先考虑哪个方向？', '接收这封电报'],
        ['map', '02', '翻开地图', '地图夹', '人口住在哪里，设备怎样运到？看似合理的迁移主张，要放回地图上检查。', '进入人口地图台'],
        ['evidence', '03', '核对线索', '指南针', '人口、交通、降水和地形，会把你的判断引向同一个方向吗？', '进入四图调查台']
      ]
    },
    modern: {
      id: 'cine30Modern', page: '#page-t1l2-home .tsb2-page-inner', code: 'CASE 002', year: '2020 / 人口档案复核室',
      title: '那条线，<br>今天还在吗？',
      lead: '1935年的旧档案旁，多了一张2020年人口图。大格局似乎仍在，局部却可能悄悄改变。把地图拉远，再把问题拉近。',
      items: [
        ['archive', '01', '打开旧档案', '跨时档案', '把1935年与2020年的地图放在一起。你最先注意到哪里相似，哪里不同？', '对照新旧地图'],
        ['globe', '02', '追踪时间', '地球仪', '同一个地方，隔十年再看，会出现什么新线索？沿时间轴追踪1990—2020年的变化。', '打开时间追踪台'],
        ['evidence', '03', '寻找例外', '证据台', '全国格局、城市集聚、增长收缩、变化原因。哪组证据最可能让你修订原来的想法？', '打开四组证据']
      ]
    }
  };
  function visible(el) { return !!el && !el.closest('.hidden,[hidden]') && !!el.getClientRects().length; }
  function element(tag, cls, html) { const el = document.createElement(tag); el.className = cls; if (html !== undefined) el.innerHTML = html; return el; }
  function navigate(kind, key) {
    if (kind === 'historical') window.openStage?.({telegram:1,map:2,evidence:3}[key]);
    else window.openT1L2Stage?.({archive:1,globe:2,evidence:3}[key]);
    queue();
  }
  function select(hero, key, focus = false) {
    const config = scenes[hero.dataset.scene]; const item = config.items.find(x => x[0] === key); if (!item || (window.GeoMindUpgrade32 && !window.GeoMindUpgrade32.clueAllowed(hero.dataset.scene, key))) return;
    hero.dataset.selected = key;
    all('[data-cine-clue]', hero).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cineClue === key)));
    $('.cine30-clue-label', hero).textContent = item[3]; $('.cine30-clue-copy', hero).textContent = item[4];
    const action = $('[data-cine-enter]', hero); action.textContent = item[5] + ' →';
    if (renderedHost?.closest('.cine30-hero') === hero) renderer?.setView(key);
    if (focus) action.focus({preventScroll:true});
  }
  function mountHero(kind) {
    const config = scenes[kind], host = $(config.page); if (!host || $('#'+config.id)) return;
    const hero = element('section', 'cine30-hero'); hero.id = config.id; hero.dataset.scene = kind;
    hero.innerHTML = `<div class="cine30-mast"><span>${config.code} <i>地理时空调查局</i></span><span>${config.year}</span></div>
      <div class="cine30-scene-grid"><div class="cine30-intro"><span class="cine30-eyebrow">${kind === 'historical' ? '一场由你推进的调查' : '旧案未结 · 新图到件'}</span><h1>${config.title}</h1><p>${config.lead}</p><div class="cine30-chapter-note"><span>先观察</span><i></i><span>再追问</span><i></i><span>用证据改变判断</span></div></div>
      <div class="cine30-object-area"><div class="cine30-object-viewport" data-cine-model="${kind}"><img loading="lazy" decoding="async" class="cine30-model-poster" src="${ROOT}poster-${kind}.png" alt="${kind === 'historical' ? '调查桌上的电报机、地图夹与指南针' : '复核台上的地球仪、档案书与证据台'}"></div><div class="cine30-object-tools"><span class="cine30-model-hint">拖动查看物件 · 点选线索</span><button type="button" data-cine-flat aria-pressed="${flat}">${flat?'开启立体桌面':'静态桌面'}</button></div></div></div>
      <div class="cine30-clue-bar" role="group" aria-label="选择感兴趣的线索">${config.items.map(x=>`<button type="button" data-cine-clue="${x[0]}" aria-pressed="false"><span>${x[1]}</span><b>${x[2]}</b><i aria-hidden="true">↗</i></button>`).join('')}</div>
      <div class="cine30-clue-reader"><div aria-live="polite"><span class="cine30-clue-label"></span><p class="cine30-clue-copy"></p></div><button class="cine30-primary" type="button" data-cine-enter></button></div>`;
    const detail = element('details','cine30-original-brief'); detail.innerHTML = '<summary>'+(kind==='historical'?'查看案件背景与我的档案':'重温研讨对白与案件背景')+'</summary>';
    [...host.children].forEach(node=>detail.append(node)); host.append(hero,detail); host.classList.add('cine30-home-host');
    select(hero,config.items[0][0]);
  }
  function disposeModel() {
    ++serial; renderer?.dispose(); renderer=null;
    if(renderedHost) renderedHost.classList.remove('cine30-model-ready'); renderedHost=null;
  }
  async function syncModel() {
    const host=visible($('#courseHub')) ? null : all('[data-cine-model]').find(visible);
    if (!host || flat || document.hidden) { if(renderer||renderedHost)disposeModel(); return; }
    if(renderedHost===host) return;
    disposeModel(); renderedHost=host; const token=serial;
    try {
      modulePromise ||= import(ROOT+'objects3d.js'); const mod=await modulePromise;
      if(token!==serial || !visible(host) || visible($('#courseHub')) || flat || document.hidden) return;
      renderer=mod.mountScene(host,{kind:host.dataset.cineModel,zoom:1.22,onSelect:key=>select(host.closest('.cine30-hero'),key),onError:()=>{}});
      if(renderer) { host.classList.add('cine30-model-ready'); host.dataset.modelStatus='ready'; }
      else { host.dataset.modelStatus='fallback'; $('.cine30-model-hint',host.parentElement).textContent='点选下方线索，继续调查'; }
    } catch (_) { host.dataset.modelStatus='fallback'; $('.cine30-model-hint',host.parentElement).textContent='点选下方线索，继续调查'; }
  }
  function addStoryChoices() {
    const story=$('#tsb35Story'); if(!story||$('#cine30Voices'))return;
    const nav=element('nav','cine30-voices');nav.id='cine30Voices';nav.setAttribute('aria-label','选择想听的主张');
    nav.innerHTML='<span>四份主张，先听哪一份？</span>'+['西北','西南','中部','两广'].map((label,i)=>`<button type="button" data-cine-voice="${i+1}">${label}</button>`).join('')+'<button type="button" class="cine30-voice-decision" data-cine-voice="6">留下我的第一判断 →</button>';
    story.before(nav);
    const title=$('#page-stage1 .tsb35-case-head h1');if(title)title.textContent='先听主张，再作判断';
    const telegram=$('.tsb35-telegram h2');if(telegram)telegram.textContent='你的第一条线索';
  }
  function renameStatic() {
    const pairs=[
      ['#page-stage3 .tsb-hearing-header h2','四张地图，会指向同一个答案吗？'],
      ['#page-stage3 .tsb-hearing-header > p','先选一张你想核验的地图。看见了什么，哪条线索改变了你的想法？'],
      ['#page-stage4 .tsb-sheet > .tsb-lead','回到最初的选择。哪些证据让你坚持，哪些让你改变？把你的决定和理由一起留下。'],
      ['#page-t1l2-stage3 .tsb2-section-head h1','从哪组线索继续追？'],
      ['#page-t1l2-stage3 .tsb2-section-head > p','选择最让你好奇的一组证据。寻找支持，也留意例外；有疑问时，让AI与你一起核查。']
    ];
    pairs.forEach(([s,t])=>{const el=$(s);if(el&&el.textContent!==t){el.textContent=t;el.dataset.cineCopy='1';}});
  }
  function addWayfinding() {
    const captions={
      '#page-stage2':['地图室','先看人口在哪里，再问能否迁入。'],
      '#page-stage3':['证据研究','线索可以改变你的判断。'],
      '#page-stage4':['签发室','记录你为什么这样决定。'],
      '#page-t1l2-stage1':['旧档重启','相似与变化，都值得留下。'],
      '#page-t1l2-stage2':['时间追踪','同一地方，隔十年再看。'],
      '#page-t1l2-stage3':['证据研究','全国的答案，能解释每个地方吗？'],
      '#page-t1l2-stage4':['时空复核','把大格局与局部变化放在一起。']
    };
    Object.entries(captions).forEach(([selector,v])=>{
      const root=$(selector+' .tsb-page,'+selector+' .tsb2-page-inner');if(!root||$('.cine30-wayfinding',root))return;
      const bar=element('div','cine30-wayfinding');bar.innerHTML=`<span>${v[0]}</span><p>${v[1]}</p><button type="button" data-cine-notes>阅读模式</button>`;root.prepend(bar);
    });
  }
  function addEvidenceIndex() {
    const page=$('#page-t1l2-stage3');if(!page||$('#cine30EvidenceLead'))return;
    const grid=$('#tsb2MaterialGrid');if(!grid)return;
    const bar=element('div','cine30-evidence-lead');bar.id='cine30EvidenceLead';bar.innerHTML='<span>看见一个值得追问的地方？</span><button type="button" data-cine-record>记下我的发现 ↗</button>';
    grid.after(bar);
  }
  function workTab(root, key, focus = false) {
    if(window.GeoMindUpgrade32 && !window.GeoMindUpgrade32.canWorkspace(key,true))return;
    root.dataset.cineWorkspace=key;
    all('.cine30-worktabs [data-cine-worktab]',root).forEach(b=>{const selected=b.dataset.cineWorktab===key;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;});
    const pane=$('[data-cine-pane="'+key+'"]',root);
    if(focus) $('[data-cine-worktab="'+key+'"]',root)?.focus({preventScroll:true});
    if(pane) pane.setAttribute('aria-labelledby','cine30-tab-'+key);
  }
  function splitHearing() {
    const root=$('#page-stage3 .tsb-scene-evidence>section');
    if(!root||root.dataset.cineWorkspace||!$('#tsb42AI')||!$('#tsbEvidenceLimit26'))return;
    root.classList.add('cine30-hearing');
    const head=$('.tsb-hearing-header',root),nav=element('nav','cine30-worktabs');
    nav.setAttribute('role','tablist');nav.setAttribute('aria-label','切换调查工作区');
    nav.innerHTML=[['map','01','读图找线索'],['decision','02','整理判断'],['review','03','AI与同伴']].map(([key,n,label])=>`<button type="button" id="cine30-tab-${key}" data-cine-worktab="${key}" role="tab"><span>${n}</span>${label}</button>`).join('');
    head.after(nav);
    const hints=$(':scope>.tsb-callout',head);
    if(hints){const detail=element('details','cine30-investigation-note');detail.innerHTML='<summary>调出上一卷线索与调查提示</summary>';hints.before(detail);detail.append(hints);}
    const grid=$('.tsb-hearing-grid',root);grid.classList.add('cine30-hearing-grid');
    const map=$('.tsb-evidence-workspace',root),board=$('.tsb-direction-board',grid),ai=$('#tsb42AI',grid),limit=$('#tsbEvidenceLimit26');
    map.dataset.cinePane='map';if(board)board.dataset.cinePane='decision';if(ai)ai.dataset.cinePane='review';
    const forward=element('div','cine30-work-forward');forward.innerHTML='<span>有了几条线索，再看看它们怎样影响你的选择。</span><button type="button" data-cine-worktab="decision">整理我的判断 →</button>';map.after(forward);
    const back=element('div','cine30-work-forward cine30-after-decision');back.innerHTML='<span>保存方案后，带着最想核验的问题找助手。</span><button type="button" data-cine-worktab="review">带着判断去核验 →</button>';if(board)board.append(back);
    const last=[...root.children].at(-1);if(last.classList.contains('tsb-panel'))last.classList.add('cine30-hearing-close');
    workTab(root,'map');
  }
  function enhance(){mountHero('historical');mountHero('modern');addStoryChoices();renameStatic();addWayfinding();addEvidenceIndex();splitHearing();window.GeoMindUpgrade32?.refreshLesson();syncModel();}
  function queue(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;enhance();});}
  document.addEventListener('click',event=>{
    const clue=event.target.closest('[data-cine-clue]');if(clue){select(clue.closest('.cine30-hero'),clue.dataset.cineClue);return;}
    const enter=event.target.closest('[data-cine-enter]');if(enter){const hero=enter.closest('.cine30-hero');navigate(hero.dataset.scene,hero.dataset.selected);return;}
    if(event.target.closest('[data-cine-flat]')){flat=!flat;try{GeoMindLocal.setItem('geomind.cine30.flat',flat?'1':'0');}catch(_){}all('[data-cine-flat]').forEach(b=>{b.setAttribute('aria-pressed',String(flat));b.textContent=flat?'开启立体桌面':'静态桌面';});all('.cine30-model-hint').forEach(n=>n.textContent=flat?'点选下方线索，继续调查':'拖动查看物件 · 点选线索');syncModel();return;}
    const voice=event.target.closest('[data-cine-voice]');if(voice){window.TimeSpaceBureauHome?.showStep(Number(voice.dataset.cineVoice),false);all('[data-cine-voice]').forEach(b=>b.setAttribute('aria-pressed',String(b===voice)));return;}
    if(event.target.closest('[data-cine-record]')){const field=$('#t1l2See');field?.scrollIntoView({block:'center',behavior:'instant'});field?.focus({preventScroll:true});return;}
    const notes=event.target.closest('[data-cine-notes]');if(notes){const on=document.documentElement.classList.toggle('cine30-reading');all('[data-cine-notes]').forEach(b=>{b.textContent=on?'恢复场景':'阅读模式';b.setAttribute('aria-pressed',String(on));});return;}
    const tab=event.target.closest('[data-cine-worktab]');if(tab){const root=tab.closest('.cine30-hearing');workTab(root,tab.dataset.cineWorktab);$('.cine30-worktabs',root).scrollIntoView({block:'start',behavior:'instant'});return;}
    if(event.target.closest('[data-tsb-evidence],[data-tsb42-action="open-reference"]')){const root=$('.cine30-hearing');if(root)workTab(root,'map');}
    queue();
  });
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest('.cine30-worktabs [data-cine-worktab]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const tabs=all('.cine30-worktabs [data-cine-worktab]',tab.closest('.cine30-hearing')),i=tabs.indexOf(tab);
    const n=event.key==='Home'?0:event.key==='End'?2:(i+(event.key==='ArrowRight'?1:2))%3;
    workTab(tab.closest('.cine30-hearing'),tabs[n].dataset.cineWorktab,true);
  });
  document.addEventListener('visibilitychange',syncModel);
  window.addEventListener('pagehide',disposeModel);
  // Observe structural changes only; never rewrite answers, maps or streams.
  new MutationObserver(records=>{if(records.some(r=>r.type==='attributes' || [...r.addedNodes].some(n=>n.nodeType===1&&!(n.closest?.('.cine30-hero')))))queue();}).observe(document.body,{childList:true,subtree:true});
  [document.body,$('#courseHub'),$('#platform'),...all('#platform .page')].filter(Boolean).forEach(el=>new MutationObserver(queue).observe(el,{attributes:true,attributeFilter:['class','hidden']}));
  window.GeoMindCinema30={version:'30.0.0',refresh:queue};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',queue,{once:true});else queue();
})();
