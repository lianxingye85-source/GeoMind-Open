/* Homepage and CASE 001 prologue · v3.4. Keeps the existing account and answer controls. */
(function(){
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const state={mounted:false,step:0,user:'',dialogueAnimation:null};
  const LINES=[
    {speaker:'筹备员 · 甲',side:'west',label:'西北地区',text:'我主张向西北。地域辽阔，纵深充足。可人口和工厂抵达后，水、粮食与产业配套跟得上吗？这得查清。'},
    {speaker:'筹备员 · 乙',side:'south',label:'西南地区',text:'我更看好西南，尤其是四川盆地。周围有山地，盆地内也有农业和人口基础。不过山路难行，大型机器怎样运进去？'},
    {speaker:'筹备员 · 丙',side:'split',label:'中部地区',text:'我建议考虑中部。部分城市已有工业，长江与铁路便于转运。可如果这些交通要道落入敌手，便利会不会变成风险？'},
    {speaker:'筹备员 · 丁',side:'coast',label:'两广地区',text:'两广的港口和商贸条件值得考虑。但沿海接收点怎样应对海上进攻？人员、工厂与物资，都需要一条可靠的退路。'},
    {speaker:'值班记录员',side:'clerk',label:'轮到你了',text:'四个地区，四份主张。你是胡焕庸先生的研究助手，先支持哪个方向？留下理由，再告诉我们：你需要哪些资料佐证这个选择？'}
  ];
  function currentName(){try{return String(currentUser||'')}catch(_){return $('#displayName')?.textContent||''}}
  function value(key){try{return data?.fields?.[key]||''}catch(_){return ''}}
  function store(key,v){try{if(typeof saveField==='function'&&currentRole!=='teacher')saveField(key,String(v))}catch(_){}}
  function notify(s){if(typeof window.toast==='function')window.toast(s)}
  function silhouette(id){return `<svg class="tsb35-person tsb35-person-${id}" viewBox="0 0 120 280" aria-hidden="true" focusable="false"><path d="M54 9C35 9 32 23 34 34l6 18 13 8 15-3 9-16 2-18C76 12 68 8 54 9Z M44 56 27 72 18 112 8 146 23 154 42 116 39 154 32 191 43 263 36 271 37 276 60 276 63 264 59 194 67 194 73 264 71 276 94 276 96 270 88 260 89 187 85 149 84 111 99 144 113 135 98 95 85 73 68 58Z"/><path d="M38 136 66 121 89 129 84 155 56 166 35 159Z"/></svg>`}
  function decorateLogin(){
    document.documentElement.classList.add('tsb35-home-ready');
    const heading=$('#loginHeroHeadingV181');if(heading)heading.classList.add('tsb35-login-heading');
    const teacher=$('#teacherModal');if(teacher){
      teacher.classList.add('tsb35-dispatch-modal');teacher.setAttribute('aria-label','总署调度台验证');
      const h=$('h2',teacher);if(h)h.textContent='总署调度台验证';
      const label=$('.field label',teacher);if(label)label.textContent='调度台口令';
      const input=$('#teacherPassword');if(input){input.placeholder='请输入总署调度台口令';input.autocomplete='current-password'}
      const primary=$('.primary-btn',teacher);if(primary)primary.textContent='验证并进入总署';
      if(!$('.tsb35-dispatch-note',teacher))$('.field',teacher)?.insertAdjacentHTML('beforebegin','<div class="tsb35-dispatch-note"><span>⌖</span><div><b>DISPATCH ACCESS</b><p>核验身份后，查看调查进度与课堂调度。</p></div></div>');
    }
  }
  function mountStory(){
    const sheet=$('#page-stage1 .tsb-sheet');if(!sheet||$('#tsb35Story'))return;
    const choices=$('#tsbInitialChoices'),form=choices?.nextElementSibling,submit=$('.tsb-stage-submit',sheet);
    if(!choices||!form||!submit)return;
    const decision=document.createElement('section');decision.id='tsb35Decision';decision.className='tsb35-decision';decision.hidden=true;
    decision.innerHTML='<div class="tsb35-decision-head"><span class="tsb35-case-label">你的第一判断</span><h2>四个地区，你先支持哪里？</h2><p>先留下你的判断，后面的地图会带来新的线索。你随时可以根据证据调整方向。</p></div>';
    decision.append(choices,form,submit);
    const evidenceLabel=$('label[for="tsbInitialMissingEvidence"]',decision);if(evidenceLabel)evidenceLabel.textContent='你需要哪些资料佐证你的选择？';
    const evidenceInput=$('#tsbInitialMissingEvidence',decision);if(evidenceInput)evidenceInput.placeholder='例如人口、水源、地形或交通资料。哪一份最能检验你的理由？';
    sheet.replaceChildren();sheet.classList.add('tsb35-prologue-sheet');
    sheet.innerHTML=`<header class="tsb35-case-head"><div><span class="tsb35-case-label">CASE 001 · 加急电报</span><h1>一封电报，四地抉择</h1></div><span class="tsb35-place">1934 · 南京</span></header>
      <section id="tsb35Story" class="tsb35-story" aria-label="加急电报与现场讨论">
        <article class="tsb35-telegram"><div class="tsb35-telegraph-top"><span>收电处 · 南京</span><b>加 急</b><span>第 001 号</span></div><div class="tsb35-telegraph-rule"><span>呈　研究助手</span><span>事由　内迁方向研判</span></div><h2>电 报 摘 要</h2><p>沿海与东部地区风险上升。</p><p>人口、学校、工厂与技术力量若需向内地转移，西北地区、西南地区、中部地区、两广地区，四个方向的主张同时送到了桌上。</p><p>请先作出判断。后续资料，将由调查局陆续送达。</p><div class="tsb35-telegram-foot"><span class="tsb35-telegram-stamp">阅后研判</span></div><div class="tsb35-telegram-start"><button class="tsb-btn" type="button" data-tsb35-story="next">收下电报，听听现场的主张 →</button></div></article>
        <div class="tsb35-novel" hidden><div class="tsb35-scene-stage"><div class="tsb35-window" aria-hidden="true"></div><span class="tsb35-room-label">临时研判室</span><div class="tsb35-cast">${silhouette('west')}${silhouette('south')}${silhouette('split')}${silhouette('coast')}</div><div class="tsb35-desk" aria-hidden="true"></div></div><div class="tsb35-dialogue"><div class="tsb35-dialogue-name" id="tsb35Speaker"></div><div id="tsb35DialogueText" class="tsb35-dialogue-text" aria-live="polite" aria-atomic="true"></div><div class="tsb35-dialogue-nav"><button class="tsb35-text-button" type="button" data-tsb35-story="back">← 上一句</button><span id="tsb35DialogueProgress"></span><button class="tsb-btn" type="button" data-tsb35-story="next" id="tsb35NextLine">继续 →</button></div></div></div>
      </section><div class="tsb35-story-revisit" hidden><span>四个地区的主张已记入案卷。</span><button class="tsb35-text-button" type="button" data-tsb35-story="replay">重新听一遍</button></div>`;
    sheet.append(decision);
  }
  function showStep(step,animate=true){
    const story=$('#tsb35Story');if(!story)return;
    state.step=Math.max(0,Math.min(LINES.length+1,step));
    const finish=state.step>LINES.length;
    story.classList.toggle('tsb35-discussion-active',state.step>0);
    story.classList.toggle('tsb35-discussion-complete',finish);
    const novel=$('.tsb35-novel',story);novel.hidden=state.step===0||finish;
    $('.tsb35-telegram-start',story).hidden=state.step>0;
    const decision=$('#tsb35Decision');decision.hidden=!finish;
    $('.tsb35-story-revisit').hidden=!finish;
    if(state.step>0&&!finish){
      const line=LINES[state.step-1];
      $('#tsb35Speaker').textContent=line.speaker;
      const text=$('#tsb35DialogueText');text.textContent=line.text;
      $('#tsb35DialogueProgress').textContent=`${String(state.step).padStart(2,'0')} / ${String(LINES.length).padStart(2,'0')} · ${line.label}`;
      $('#tsb35NextLine').textContent=state.step===LINES.length?'留下我的判断 →':'继续 →';
      $$('.tsb35-person',story).forEach(el=>el.classList.toggle('tsb35-speaking',el.classList.contains('tsb35-person-'+line.side)));
      if(animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&text.animate){state.dialogueAnimation?.cancel();state.dialogueAnimation=text.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.2,.75,.2,1)'})}
    }
    if(finish){store('tsb35StoryRead','1');store('tsb37StoryRead','1');if(animate)decision.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  }
  function syncStory(force=false){
    const name=currentName();if(name!==state.user||force){state.user=name;showStep(value('tsb37StoryRead')?LINES.length+1:0,false)}
  }
  function fullscreenButton(location){
    const button=document.createElement('button');button.type='button';button.className='tsb35-fullscreen';button.dataset.tsb35Fullscreen=location;button.title='进入全屏 · 退出时按 Esc';button.innerHTML='<span aria-hidden="true">⛶</span><span class="tsb35-fullscreen-label">全屏</span>';button.setAttribute('aria-label','进入全屏');button.setAttribute('aria-pressed','false');return button;
  }
  function mountFullscreen(){
    [['.geomind-brand.v46-brand','login'],['.course-hub-head','hub'],['#tsbCommandbar','historical'],['#tsb2Commandbar','modern']].forEach(([selector,location])=>{const host=$(selector);if(host&&!$('[data-tsb35-fullscreen]',host)){const btn=fullscreenButton(location);if(location==='historical')host.insertBefore(btn,$('[data-tsb-action="hub"]',host));else host.appendChild(btn)}});
    if(!$('#tsb35GlobalFullscreen')){const btn=fullscreenButton('global');btn.id='tsb35GlobalFullscreen';document.body.appendChild(btn)}
    syncFullscreen();
  }
  function syncFullscreen(){
    const active=!!document.fullscreenElement;document.documentElement.classList.toggle('tsb35-is-fullscreen',active);
    $$('[data-tsb35-fullscreen]').forEach(btn=>{btn.setAttribute('aria-pressed',String(active));btn.setAttribute('aria-label',active?'退出全屏':'进入全屏');btn.title=active?'退出全屏 · Esc':'进入全屏';const label=$('.tsb35-fullscreen-label',btn);if(label)label.textContent=active?'退出全屏':'全屏'});
  }
  async function toggleFullscreen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('当前浏览器暂不支持页面全屏，可尝试按 F11。')}catch(_){notify('当前浏览器未开启页面全屏，可尝试按 F11。')}finally{syncFullscreen()}
  }
  function wrap(name,after){const original=window[name];if(typeof original!=='function'||original.__tsb35Home)return;const wrapper=function(){const out=original.apply(this,arguments);after.apply(this,arguments);return out};wrapper.__tsb35Home=true;window[name]=wrapper}
  function init(){
    if(state.mounted)return;
    window.TimeSpaceBureau?.init();if(!$('#tsbInitialChoices'))return;
    state.mounted=true;decorateLogin();mountStory();mountFullscreen();syncStory(true);
    document.addEventListener('click',event=>{const fs=event.target.closest('[data-tsb35-fullscreen]');if(fs){event.preventDefault();toggleFullscreen();return}const trigger=event.target.closest('[data-tsb35-story]');if(trigger){event.preventDefault();syncStory();const action=trigger.dataset.tsb35Story;if(action==='replay')showStep(0);else if(action==='back')showStep(state.step-1);else showStep(state.step+1)}});
    document.addEventListener('fullscreenchange',syncFullscreen);
    document.addEventListener('webkitfullscreenchange',syncFullscreen);
    wrap('enterCourse',()=>{syncStory();mountFullscreen()});wrap('openCourseHub',()=>{mountFullscreen()});wrap('studentLogin',()=>syncStory(true));wrap('teacherLogin',()=>{syncStory(true);decorateLogin()});
    wrap('logout',()=>{state.user='';showStep(0,false)});
    wrap('openStage',n=>{if(Number(n)===1)syncStory()});
    wrap('openTeacherLogin',decorateLogin);
  }
  window.TimeSpaceBureauHome={init,showStep,syncStory,version:'3.7.0'};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
