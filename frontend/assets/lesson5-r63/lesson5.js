/* R61 lesson-five application. Dedicated state/outbox and original-activity adapter. */
(() => {
  'use strict';
  const M=window.GeoMindLesson5Maps, COURSE='专题三·第一课时';
  const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const titles=['水患探查','水道勘验','出路推演','治淮复电'];
  const labels={observation:'地势初判',old:'开挖旧河道',new:'开挖新河道',river:'并入长江',revision:'会商后修订',reflection:'治淮建议',ai:'AI 对话',legacy:'探究活动记录',initial:'初步选择',rough:'地势标注',terrain:'三维路线定版',finalmap:'最终治淮路线图'};
  const stages={observation:1,old:2,new:2,river:2,revision:3,reflection:4};
  const who=()=>{try{return String(currentUser||'')}catch{return ''}};
  const teacher=()=>{try{return currentRole==='teacher'}catch{return false}};
  const active=()=>{try{return Number(currentLesson)===3&&!$('platform')?.classList.contains('hidden')&&$('courseHub')?.classList.contains('hidden')&&($('page-teacher')?.classList.contains('hidden')??true)}catch{return false}};
  const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
  const token=()=>window.GeoMindStudentToken44?.()||sessionStorage.getItem('geomind:student-token44')||'';
  let state=null,identity='',ready=false,loading=false,queueRunning=false,saveTimer=0,retryAt=0,storageError=false,gates=[true,false,false,false],stage=0;
  let pendingStage=0;
  let generation=0,accountToken='',boards=new Map(),room=null,cursor=0,roomBusy=false,roomRead=null,roomMessages=new Map(),roomNext=0,gateNext=0;
  const failures=new Map();
  function newState(epoch){return {epoch,values:{},server:{},pending:{},attempts:{},conflicts:{}}}
  function key(){return 'geomind:lesson5:r60:'+encodeURIComponent(identity)+':'+String(state?.epoch??'')}
  function defaultValue(slot){if(slot==='terrain')return L62Terrain.blank();if(slot==='initial')return {choice:'',text:'',readPages:[],phase:'intro'};if(slot==='legacy')return {huaihe:{fields:{},completed:[],logs:[]}};return slot==='ai'?{messages:[]}:{text:'',...(slot==='reflection'?{choice:''}:{drawing:M.blank(),...(slot==='revision'?{choice:''}:{})})}}
  function value(slot){return state.values[slot]??=defaultValue(slot)}
  function persist(){
    if(!state||teacher())return true;
    try{GeoMindLocal.setItem(key(),JSON.stringify(state));storageError=false;return true}catch(e){storageError=true;status('本机存储失败，请立即导出作业，并保持页面打开');return false}
  }
  function status(message){if($('l5-save-state'))$('l5-save-state').textContent=message;window.L62Classroom?.status()}
  let noticeTimer=0;
  function notice(message){const n=$('l5-notice');if(n){n.textContent=message;n.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{n.hidden=true},6000)}else window.toast?.(message)}
  async function request(path,options={}){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
    const headers={'Content-Type':'application/json',...options.headers};if(!teacher()&&token())headers['X-GeoMind-Student-Token']=token();
    try{const r=await fetch('/api/lesson5'+path,{credentials:'same-origin',...options,headers,signal:c.signal});const out=await r.json().catch(()=>({error:'服务器返回了无法读取的响应'}));if(!r.ok){const e=Error(out.error||'请求失败');e.status=r.status;e.body=out;throw e}return out}finally{clearTimeout(timer)}
  }
  function updateStatus(){
    if(teacher()){status('教师演示 · 不写入学生作业');return}
    const names=Object.keys(state?.pending||{}),conflicts=Object.keys(state?.conflicts||{});
    if(conflicts.length){status('本机与服务器有不同版本 · 请处理');renderConflicts();return}
    status(!ready?'正在读取第五课时作业…':storageError&&names.length?'本机存储失败 · 保持页面打开并导出作业':queueRunning?'已存本机 · 正在上传':names.length?'已存本机 · 待上传':'已保存到服务器');
    for(const slot of Object.keys(labels)){const b=$('l5-submit-'+slot);if(b){const busy=!!state?.attempts[slot];b.textContent=busy?'正在上传…':state?.pending[slot]?.submitted?'重试提交':confirmed(slot)?'已提交 · 可继续修改':'提交'+labels[slot];b.disabled=!ready||busy}}
    if($('case43Bar'))window.GeoMindCasesV43?.refresh?.();
    if($('l5-stage-done'))$('l5-stage-done').textContent=completed().filter(Boolean).length+'/4 环节已提交';
    window.L62Classroom?.status();if($('l5-options-progress'))$('l5-options-progress').textContent=`三种方案 ${['old','new','river'].filter(confirmed).length}/3 已提交`;
    if($('l5-view-final'))$('l5-view-final').hidden=!confirmed('reflection');
  }
  function confirmed(slot){return !(slot==='terrain'&&state?.terrainDraft)&&!!state?.server[slot]?.submitted&&!state?.pending[slot]&&!state?.attempts[slot]}
  function completed(){const d=state?.server?.legacy?.value?.huaihe?.completed||[];return [confirmed('observation')||d.includes('problem'),['old','new','river'].every(confirmed)||d.includes('terrain'),confirmed('revision')||d.includes('plan'),confirmed('reflection')||d.includes('zhiHuaiReflection')]}
  function dirty(slot,submitted=false){
    if(!ready)return;
    if(teacher()){state.server[slot]={value:clone(value(slot)),submitted,revision:1};updateStatus();return}
    state.pending[slot]={value:clone(value(slot)),submitted,tag:uid()};persist();failures.delete(slot);updateStatus();clearTimeout(saveTimer);saveTimer=setTimeout(flush,submitted?0:650);
  }
  async function flush(){
    if(!ready||teacher()||queueRunning||!navigator.onLine)return;
    const myGeneration=generation;queueRunning=true;updateStatus();
    try{
      for(const slot of Object.keys(labels)){
        if(myGeneration!==generation)break;
        if(state.conflicts[slot]||failures.get(slot)==='blocked'||(!state.pending[slot]&&!state.attempts[slot]))continue;
        if(!state.attempts[slot]){const p=state.pending[slot];state.attempts[slot]={...clone(p),operation:uid(),epoch:state.epoch,revision:state.server[slot]?.revision||0};persist()}
        const a=state.attempts[slot];
        try{
          const out=await request('/record/'+slot,{method:'PUT',body:JSON.stringify({epoch:a.epoch,operation:a.operation,revision:a.revision,submitted:a.submitted,value:a.value})});
          if(myGeneration!==generation)return;
          const wasDone=completed()[3];state.server[slot]={value:clone(a.value),revision:out.revision,submitted:a.submitted};
          if(state.pending[slot]?.tag===a.tag)delete state.pending[slot];delete state.attempts[slot];failures.delete(slot);persist();
          window.L62Classroom?.ack(slot,a.value,a.submitted,wasDone);if(a.submitted&&!state.pending[slot]){notice(labels[slot]+'已提交到服务器。');if(slot==='reflection'||slot==='legacy'&&!wasDone&&completed()[3])showFinale()}
        }catch(e){
          if(myGeneration!==generation)return;
          if(e.body?.code==='conflict'){state.conflicts[slot]=e.body;delete state.attempts[slot];persist();renderConflicts()}
          else if(e.status===400||e.status===423){delete state.attempts[slot];if(e.status===423&&state.pending[slot]){state.pending[slot].submitted=false;notice(e.message);setTimeout(flush,1000)}else{failures.set(slot,'blocked');notice(e.message)}persist()}
          else if(e.status===401||e.body?.code==='epoch'){failures.set(slot,'blocked');notice(e.message)}
          else{retryAt=Date.now()+8000;notice('上传暂未完成，本机作业已保留；可以继续操作，也可点击重试。');break}
        }
      }
    }finally{if(myGeneration===generation){queueRunning=false;updateStatus();if(Object.keys(state.pending).some(s=>!state.attempts[s]&&!state.conflicts[s]&&!failures.has(s))&&Date.now()>retryAt)setTimeout(flush,700)}}
  }
  function renderConflicts(){
    const host=$('l5-conflicts');if(!host)return;host.replaceChildren();
    for(const [slot,c] of Object.entries(state?.conflicts||{})){
      const box=document.createElement('section');box.className='l5-conflict';box.innerHTML=`<b>${esc(labels[slot])}存在两份内容</b><p>两份均已保留在本机，请核对后选择。</p>`;
      const compare=document.createElement('button');compare.textContent='查看两份文字与图';compare.onclick=()=>{const d=dialog('版本对照');for(const [name,v] of [['本机',value(slot)],['服务器',c.value]]){const h=document.createElement('h3');h.textContent=name;const p=document.createElement('p');p.textContent=v.text||JSON.stringify(v);d.body.append(h,p);if(v.drawing){const b=document.createElement('button');b.textContent='查看'+name+'地图';b.onclick=()=>M.zoom(v.drawing,name);d.body.append(b)}}};box.append(compare);
      for(const [label,local] of [['保留本机这份',true],['采用服务器这份',false]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{download(new Blob([JSON.stringify({local:value(slot),server:c},null,2)],{type:'application/json'}),identity+'-'+slot+'-版本备份.json');state.server[slot]={value:clone(c.value),revision:c.revision,submitted:c.submitted};delete state.conflicts[slot];delete state.pending[slot];delete state.attempts[slot];if(local)dirty(slot,false);else{state.values[slot]=clone(c.value);persist();restoreFields();if(slot==='legacy')window.GeoMindLesson5Restore61?.hydrate()}renderConflicts();updateStatus()};box.append(b)}host.append(box);
    }
  }
  async function hydrate(){
    if(loading)return;loading=true;const gen=generation;
    try{
      if(teacher()){state=newState('teacher-preview');ready=true;gates=[true,true,true,true];restoreFields();window.GeoMindLesson5Restore61?.hydrate();window.L62Classroom?.hydrate();updateStatus();return}
      const out=await request('/state');if(gen!==generation)return;
      let cache;try{cache=JSON.parse(GeoMindLocal.getItem('geomind:lesson5:r60:'+encodeURIComponent(identity)+':'+out.epoch)||'null')}catch{}
      state=cache&&cache.epoch===out.epoch?cache:newState(out.epoch);
      state.conflicts??={};state.attempts??={};state.pending??={};state.values??={};state.server??={};
      for(const slot of Object.keys(labels)){if(!state.pending[slot]&&!state.attempts[slot]){if(out.slots[slot]){state.server[slot]=out.slots[slot];state.values[slot]=clone(out.slots[slot].value)}else{delete state.server[slot];state.values[slot]=defaultValue(slot)}}}
      if(state.terrainDraft)state.values.terrain=clone(state.terrainDraft);setGates(out.gates);ready=true;persist();restoreFields();window.GeoMindLesson5Restore61?.hydrate();window.L62Classroom?.hydrate();updateStatus();flush();
    }catch(e){if(gen===generation){status('作业读取失败 · 点击重试');notice(e.message);retryAt=Date.now()+8000}}
    finally{if(gen===generation){loading=false;const wanted=pendingStage;pendingStage=0;if(wanted&&ready&&active())show(wanted)}}
  }
  function setGates(v){gates=v;try{const all=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}');all[COURSE]=v;GeoMindLocal.setItem('geomindLessonGatesV11',JSON.stringify(all))}catch{}window.GeoMindCasesV43?.refresh?.()}
  function field(slot,label,placeholder){return `<label class="l5-field">${label}<textarea rows="4" data-l5-slot="${slot}" maxlength="12000" placeholder="${placeholder}"></textarea></label>`}
  function submit(slot,next){return `<div class="l5-actions"><button type="button" id="l5-submit-${slot}" data-l5-submit="${slot}">提交${labels[slot]}</button>${next?`<span aria-hidden="true">→</span><button type="button" data-l5-go="${next}">进入${titles[next-1]}</button>`:''}<span class="l5-local-label" data-l5-label="${slot}" role="status"></span></div>`}
  function choice(slot){return `<label class="l5-choice">我目前支持的方向 <select data-l5-choice="${slot}"><option value="">请选择</option><option value="old">开挖旧河道</option><option value="new">开挖新河道</option><option value="river">并入长江一起排水</option></select></label>`}
  const evidence=(src,title)=>`<button type="button" class="l5-evidence" data-l5-evidence="${src}" data-title="${title}"><img loading="lazy" src="/assets/${src}" alt="${title}"><span>${title}　↗</span></button>`;
  function mount(){
    if($('l5-home'))return;
    const home=$('page-huaihe-home');if(!home)return;
    const original61=[1,2,3,4].map(n=>[...($('page-huaihe-stage'+n)?.children||[])].filter(el=>!el.matches('.huaihe-stage-title,.stage-banner,.case43-heading,.case43-brief,.case43-return-row,.case43-seal-panel')));
    const panel=document.createElement('div');panel.id='l5-home';panel.className='l5-root';panel.innerHTML=`<section class="l5-opening"><span class="l5-eyebrow">地理时空调查局 · CASE 005</span><h1>为淮河寻找一条出路</h1><p>淮水向哪里排？一条图上看似通畅的路线，能否真正排水？</p><p>接过胡焕庸先生留下的治淮问题，先读地势，再比较三种排水方向，把你的方案画在地图上。</p><div class="l5-map-caption"><b>先看地图：淮水从哪里来，向哪里去？</b><span>地势参考图；历史水情结合本课史料判断。</span></div><div id="l5-map-opening"></div><div class="l5-directions"><span>① 开挖旧河道</span><span>② 开挖新河道</span><span>③ 并入长江一起排水</span></div><button type="button" class="l5-primary" data-l5-go="1">接收任务，开始地势初判 →</button></section></div>`;home.append(panel);
    const content=[
      `<header><span class="l5-eyebrow">01 / 地势初判</span><h2>从地势与水情出发，寻找可能的出路</h2><p>在图上标出你关注的水体、高地或排水方向，再提出初步判断。</p></header><div id="l5-map-observation"></div><div class="l5-evidence-row">${evidence('8106ea0a46f89b35e91a.webp','历史水情：河道变化与排水困境')}${evidence('a43867c5916b6b0ef0b8.webp','史料地图：流域地形')}${evidence('4a8984034da20cf00b5a.webp','史料数据：水位与地势')}</div>${field('observation','哪些地势与水情信息，会影响淮河排水？','把图上位置与判断连起来：在哪里，地势如何，可能怎样影响排水。')}${submit('observation',2)}`,
      `<header><span class="l5-eyebrow">02 / 三向论证</span><h2>三种出路，哪一种更有依据？</h2><p>分别研究三种方向；用地势、河道与上下游联系来解释。</p></header><nav class="l5-option-tabs" aria-label="三种排水方案"><button data-l5-option="old">① 开挖旧河道</button><button data-l5-option="new">② 开挖新河道</button><button data-l5-option="river">③ 并入长江</button></nav>${['old','new','river'].map((s,i)=>`<section class="l5-option" data-option="${s}" ${i?'hidden':''}><h3>${labels[s]}</h3><p>${s==='old'?'旧河道是否仍具备排水条件？利用它的优势与主要障碍是什么？':s==='new'?'在高清图上画出你建议开挖的新路线。为什么选择这个方向？沿途地势是否支持你的判断？':'淮水如何进入长江，再排向海洋？地势、沿途水系和长江来水可能带来哪些影响？'}</p><div id="l5-map-${s}"></div>${field(s,s==='new'?'这条新路线的依据与需要核查的条件':'你的论证：可行之处、主要障碍与依据',s==='new'?'结合起点、经过地区、出口及沿途地势，说明路线选择。':'引用图中位置或史料，说明为什么这样判断。')}${submit(s)}</section>`).join('')}<div class="l5-actions"><span id="l5-options-progress">三种方案待提交</span><button data-l5-go="3">进入小组会商与修订 →</button></div>`,
      `<header><span class="l5-eyebrow">03 / 会商修订</span><h2>把方案交给同伴，再作出自己的判断</h2><p>展示路线、交换依据；也可以请右下角的AI地理助手帮你检查推理。</p></header><section class="l5-chat"><header><h3>小组讨论室</h3><span id="l5-room-members">四人随机分组</span><button data-l5-room="join">进入小组</button><button class="l5-edge" data-l5-room="leave">退出小组</button></header><div id="l5-room-messages" class="l5-messages" aria-live="polite"></div><div class="l5-chat-compose"><textarea id="l5-chat-text" rows="2" maxlength="3000" placeholder="分享你的方案与依据…" aria-label="小组消息"></textarea><button data-l5-room="send">发送消息</button></div><div class="l5-actions"><select id="l5-share-slot" aria-label="选择分享的地图"><option value="new">新河道路线图</option><option value="old">旧河道论证图</option><option value="river">并入长江论证图</option><option value="revision">我的修订图</option><option value="observation">地势初判图</option></select><button data-l5-room="share">发送所选图</button><button data-l5-ai>向AI地理助手提问 ↗</button></div><p id="l5-room-status" role="status"></p></section><h3>我的会商后方案</h3>${choice('revision')}<div class="l5-actions"><select id="l5-copy-slot" aria-label="选择参考图"><option value="new">新河道路线图</option><option value="old">旧河道论证图</option><option value="river">并入长江论证图</option><option value="observation">地势初判图</option></select><button data-l5-copy>从这张图继续修改</button></div><div id="l5-map-revision"></div>${field('revision','你保留或修改了哪些判断？为什么？','结合讨论、AI或新观察，说明路线与理由。')}${submit('revision',4)}`,
      `<header><span class="l5-eyebrow">04 / 对照复盘</span><h2>与历史方案对照，形成你的治淮建议</h2><p>比较路线与论证的方法：哪些地势证据支持你的方案？哪些条件还需要进一步核查？</p></header><div class="l5-comparison"><section><h3>我的最终治淮方案</h3><p>重新画出你理想的治淮路线与安排。</p><div id="l5-map-final"></div><div class="l5-actions"><button data-l63-copy-final>参考会商图继续画</button><button id="l5-submit-finalmap" data-l5-submit="finalmap">提交最终治淮路线图</button></div></section><section><h3>历史方案与研究材料</h3><div class="l5-evidence-grid">${evidence('bdcd85976345f021b213.webp','江北水利重要计划图')}${evidence('6e6e03e63c909095e02a.webp','多种导淮计划路线')}${evidence('97ee71f77def6914e224.webp','路线与高程比较')}${evidence('917975e5e9d4ad96f628.webp','路线地势论述')}</div></section></div>${choice('reflection')}${field('reflection','我的治淮建议与仍想追问的问题','说明你推荐哪种方向、关键地势依据、与历史方案的异同，以及进一步调查什么。')}${submit('reflection')}<button type="button" id="l5-view-final" data-l5-final hidden>查看治淮勘查纪念页</button>`
    ];
    content.forEach((html,i)=>{const parent=$('page-huaihe-stage'+(i+1));if(!parent)return;const n=document.createElement('div');n.className='l5-root';n.id='l5-stage-'+(i+1);n.innerHTML=html;parent.append(n)});
    // The legacy home flow has inline display:grid!important; CSS alone cannot hide it.
    for(const parent of [home,...[1,2,3,4].map(n=>$('page-huaihe-stage'+n))])for(const child of parent?.children||[])if(!child.classList.contains('l5-root'))child.style.setProperty('display','none','important');
    const chrome=document.createElement('div');chrome.id='l5-chrome';chrome.innerHTML=`<div id="l5-save-strip"><span id="l5-save-state" role="status">正在读取第五课时作业…</span><button data-l5-retry>重试</button><button data-l5-backup>导出作业</button><span id="l5-stage-done"></span></div><div id="l5-conflicts"></div><p id="l5-notice" role="status" hidden></p><button id="l5-ai-trigger" data-l5-ai aria-label="打开第五课时地理助手">✦ AI地理助手</button><section id="l5-ai-window" hidden aria-label="第五课时地理助手"><header><div><b>AI地理助手</b><span>读地势 · 查依据 · 比方案</span></div><button id="l5-ai-close" aria-label="收起地理助手">×</button></header><div id="l5-ai-messages" class="l5-messages"></div><form id="l5-ai-form"><textarea id="l5-ai-question" rows="2" maxlength="2500" placeholder="把你的地势判断或路线疑问告诉我…" aria-label="向AI地理助手提问"></textarea><button id="l5-ai-send">发送</button><button type="button" id="l5-ai-stop" hidden>停止</button></form><p id="l5-ai-status" role="status"></p></section>`;document.body.append(chrome);
    document.addEventListener('input',e=>{const t=e.target;if(t.matches('[data-l5-slot]')&&ready){const s=t.dataset.l5Slot;value(s).text=t.value;dirty(s)}});
    document.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-l5-choice]')&&ready){const s=t.dataset.l5Choice;value(s).choice=t.value;dirty(s)}});
    document.addEventListener('click',click);
    $('l5-ai-close').onclick=()=>{$('l5-ai-window').hidden=true};$('l5-ai-form').onsubmit=askAI;
    $('l5-ai-stop').onclick=()=>aiController?.abort();
    window.showHuaihePage=(id)=>show(Number(String(id).match(/stage([1-4])/)?.[1]||0));
    window.openHuaiheStage=n=>show(Number(n));
    window.GeoMindLesson5Restore61?.mount(original61);window.L62Classroom?.schedule();
  }
  function restoreFields(){
    if(!state)return;
    document.querySelectorAll('[data-l5-slot]').forEach(el=>{el.value=value(el.dataset.l5Slot).text||'';el.disabled=!ready});
    document.querySelectorAll('[data-l5-choice]').forEach(el=>{el.value=value(el.dataset.l5Choice).choice||'';el.disabled=!ready});
    for(const [s,b] of boards)if(s!=='opening')b.set(value(s==='final'?'finalmap':s).drawing||M.blank());
    renderAI();updateProgress();
  }
  function getBoard(slot,readonly=false){
    if(boards.has(slot))return boards.get(slot);const host=$('l5-map-'+slot);if(!host)return;
    const v=slot==='opening'?M.blank():value(slot==='final'?'finalmap':slot).drawing||M.blank();
    const b=new M.Board(host,v,drawing=>{if(!ready)return;const target=slot==='final'?'finalmap':slot;value(target).drawing=drawing;dirty(target)},readonly);boards.set(slot,b);return b;
  }
  function show(n){
    if(!active())return;
    if(n&&!ready){pendingStage=n;notice('正在读取本课作业…');return}
    if(n&&!teacher()&&!gates[n-1]){notice(!ready?'请先等待作业读取完成，或点击左下角重试。':'本环节等待教师开放；已提交内容会保存。');return}
    stage=n;document.querySelectorAll('#platform .content > .page').forEach(p=>p.classList.add('hidden'));
    const p=$('page-huaihe-'+(n?'stage'+n:'home'));p.classList.remove('hidden');p.style.display='block';
    if(n===0)getBoard('opening',true);if(n===1)getBoard('observation');if(n===2)option('old');if(n===3){getBoard('revision');pollRoom(true)}if(n===4){getBoard('final');if(!value('reflection').choice)value('reflection').choice=value('revision').choice||'';restoreFields()}
    window.GeoMindLesson5Restore61?.show(n);window.L62Classroom?.show(n);updateProgress();if($('case43Bar'))window.GeoMindCasesV43?.refresh?.();const scroll=document.querySelector('#platform .content');if(scroll)scroll.scrollTop=0;
  }
  function option(s){document.querySelectorAll('.l5-option').forEach(n=>n.hidden=n.dataset.option!==s);document.querySelectorAll('[data-l5-option]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.l5Option===s)));getBoard(s)}
  function updateProgress(){if($('l5-options-progress'))$('l5-options-progress').textContent=`三种方案 ${['old','new','river'].filter(confirmed).length}/3 已提交`;if($('l5-view-final'))$('l5-view-final').hidden=!confirmed('reflection');updateStatus()}
  function validate(slot){
    if(slot==='reflection'&&!confirmed('finalmap'))return '请先提交最后绘制的治淮路线图。';
    if(slot==='finalmap')return value(slot).drawing?.strokes.some(s=>s.kind!=='point'&&s.points.length>1)?undefined:'请在最终地图上画出至少一条路线。';
    if(slot==='reflection'&&!confirmed('terrain'))return '请先提交三维路线定版，再签发本课成果。';
    const v=value(slot);if(!v.text?.trim())return '请先写下你的地理判断和依据。';
    if(['observation','new','revision'].includes(slot)&&!v.drawing?.strokes.length)return '请先在地势图上留下标记或路线。';
    if(['new','revision'].includes(slot)&&!v.drawing.strokes.some(s=>s.kind!=='point'&&s.points.length>=2))return '请画出至少一条路线，不能只标点。';
    if(['revision','reflection'].includes(slot)&&!v.choice)return '请选择你目前支持的排水方向。';
    if(slot==='reflection'&&!completed().slice(0,3).every(Boolean))return '请先提交地势初判、三种方案和会商修订。';
  }
  async function click(e){
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.l5Go!==undefined)show(+b.dataset.l5Go);if(b.hasAttribute('data-l63-copy-final')){if(value('finalmap').drawing?.strokes.length&&!confirm('用会商图替换当前最终图草稿？已经正式提交的版本仍会保留。'))return;if(!value('revision').drawing?.strokes.length)return notice('会商图还没有笔画。');value('finalmap').drawing=clone(value('revision').drawing);getBoard('final').set(value('finalmap').drawing);dirty('finalmap')}
    if(b.dataset.l5Option)option(b.dataset.l5Option);
    if(b.dataset.l5Submit){const s=b.dataset.l5Submit;if(!ready)return notice('请先读取作业后再提交。');const error=validate(s);if(error)return notice(error);dirty(s,true);updateProgress();if(teacher()&&s==='reflection')showFinale()}
    if(b.hasAttribute('data-l5-retry')){failures.clear();retryAt=0;ready?flush():hydrate()}
    if(b.hasAttribute('data-l5-backup'))backup();
    if(b.hasAttribute('data-l5-ai'))openAI();
    if(b.hasAttribute('data-l5-final'))showFinale();
    if(b.hasAttribute('data-l5-copy')&&ready){if(value('revision').drawing.strokes.length&&!confirm('用所选图替换当前修订草稿？先前提交的图仍保留。'))return;value('revision').drawing=clone(value($('l5-copy-slot').value).drawing);getBoard('revision').set(value('revision').drawing);dirty('revision')}
    if(b.dataset.l5Evidence){const d=dialog(b.dataset.title);const img=document.createElement('img');img.className='l5-source-image';img.src='/assets/'+b.dataset.l5Evidence;img.alt=b.dataset.title;d.body.append(img)}
    if(b.dataset.l5Room)roomAction(b.dataset.l5Room,b);
  }
  function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=window.GeoMindExportName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  function backup(){if(!state)return notice('尚未读取到作业。');download(new Blob([JSON.stringify({schema:60,username:identity,basemap:M.BASE,...state},null,2)],{type:'application/json'}),identity+'-第五课时作业.json')}
  function dialog(title){const root=document.createElement('dialog');root.className='l5-dialog';const h=document.createElement('h2');h.textContent=title;const close=document.createElement('button');close.className='l5-dialog-close';close.textContent='关闭 ×';close.onclick=()=>root.close();const body=document.createElement('div');root.append(close,h,body);document.body.append(root);root.showModal();root.onclose=()=>root.remove();return {root,body}}
  async function showFinale(){return window.L62Classroom?.finale({username:identity,revision:value('revision'),reflection:value('reflection'),legacy:value('legacy').huaihe,terrain:state.server.terrain?.value,newDrawing:value('new'),finalmap:value('finalmap')})}
  function renderRoom(out){
    if(out.room!==room){roomMessages.clear();cursor=0;$('l5-room-messages').replaceChildren()}
    room=out.room;cursor=Math.max(cursor,out.cursor||0);$('l5-room-members').textContent=room?'成员：'+out.members.join('、'):'四人随机分组';
    const host=$('l5-room-messages'),atBottom=host.scrollHeight-host.scrollTop-host.clientHeight<70;
    for(const m of out.messages||[]){if(roomMessages.has(m.id))continue;roomMessages.set(m.id,m);const box=document.createElement('article');box.className='l5-message'+(m.username===identity?' mine':'');const name=document.createElement('b');name.textContent=m.username;const text=document.createElement('p');text.textContent=m.text;box.append(name,text);if(m.drawing){const b=document.createElement('button');b.className='l5-chat-image';b.setAttribute('aria-label','查看'+m.username+'分享的路线图');b.append(M.thumbnail(m.drawing));b.onclick=()=>M.zoom(m.drawing,m.username+'的作图');box.append(b)}host.append(box)}
    if(atBottom)host.scrollTop=host.scrollHeight;
  }
  async function pollRoom(force=false){if(!ready||teacher()||roomBusy||(!force&&Date.now()<roomNext))return;roomBusy=true;const gen=generation;try{roomRead=request('/room?after='+cursor);const out=await roomRead;if(gen===generation)renderRoom(out)}catch(e){if(gen===generation)$('l5-room-status').textContent=e.message}finally{if(gen===generation){roomRead=null;roomBusy=false;roomNext=Date.now()+2500}}}
  let pendingMessage=null;
  async function roomAction(action,button){
    if(!ready)return notice('请先读取作业。');if(teacher())return notice('教师演示不参与随机分组。');
    const beforeWait=generation;if(roomRead)await roomRead.catch(()=>{});if(beforeWait!==generation)return;if(roomBusy)return notice('上一条消息正在发送，请稍候。');
    if(action==='leave'&&!confirm('退出本组并清空本机对话显示？已发送消息仍保留给原组和教师。'))return;
    if(['send','share'].includes(action)&&!room)return notice('请先点击“进入小组”。');
    let body={action};if(['send','share'].includes(action)){
      const drawing=action==='share'?clone(value($('l5-share-slot').value).drawing):undefined,text=$('l5-chat-text').value.trim();
      if(!text&&!drawing)return notice('请填写消息。');if(drawing&&!drawing.strokes.length)return notice('这张图还没有笔画，请先完成作图。');
      const content=JSON.stringify({room,text,drawing});if(!pendingMessage||pendingMessage.content!==content)pendingMessage={content,body:{action:'send',room,operation:uid(),text,drawing}};body=pendingMessage.body;
    }
    roomBusy=true;button.disabled=true;$('l5-room-status').textContent='正在发送…';const gen=generation;
    try{
      const out=await request('/room?after='+cursor,{method:'POST',body:JSON.stringify(body)});
      if(gen!==generation)return;
      renderRoom(out);
      if(action==='send'||action==='share'){
        const input=$('l5-chat-text');
        if(input.value.trim()===body.text)input.value='';
        pendingMessage=null;
      }
      $('l5-room-status').textContent=action==='leave'?'已退出小组':action==='join'?'已进入小组':'已发送';
    }
    catch(e){if(gen===generation)$('l5-room-status').textContent=e.message+'，可再次点击重试。'}finally{button.disabled=false;if(gen===generation)roomBusy=false}
  }
  const welcome='你好，我是本课的AI地理助手。我们一起从地势、河道和上下游联系出发，比较开挖旧河道、开挖新河道与并入长江三种方向。告诉我你关注的位置和依据，我会帮你把地理推理说清楚。';
  const rules='你是第五课时AI地理助手，面向中学生。核心目标是帮助学生读懂地形、地势与水系，在开挖旧河道、开挖新河道、并入长江一起排水三个方向间作有依据的比较，借鉴胡焕庸研究治淮的地理分析路径。已提供的课堂材料包括：1931年严重水患及1934年胡焕庸实地考察，原刊水系变迁、泥沙淤积与治淮争论，以及江苏分层设色地势图。图中可比较废黄河一带相对较高的带状地形与射阳河附近较低的平原。学生问及选线时，说明沿连续低地开挖可减少地形障碍和挖方，入江方案还需考虑长江高水位顶托；不要把废黄河绝对说成任何条件都不能排水。三维试验按色带代表高程重建，只能帮助比较地形与改造量，不能据此算真实工程流量。先直接回答学生的问题，再用地势高低、连续坡降、出水口水位、河道能力与上下游联系中相关的因素解释，最后至多追问一个可在图上观察的问题。通常回答150到300个汉字，使用清晰短段落。对可靠的一般原理给出明确解释，不堆砌防御性免责声明，不输出“当前记录”“无法获取记录”等后台语句。只有必要时简短说明条件。不可仅凭地势图宣称某条具体路线必然最佳；不可把路线最短等同于排水最优。没有可靠资料时不编造高程、长度、坡降、史料原话或胡焕庸的具体结论。所附作图仅有归一化坐标，未发送地图图像且地图未地理配准，不可声称看到了或准确识别坐标对应的城市。引用学生自己描述的地点来推理；需要时请他指出途经地。区别历史水情与地势参考图；不把当代工程当作当时已有工程。帮助学生论证而不替他填写整份作业。';
  let aiController=null;
  function bubble(role,text){const b=document.createElement('article');b.className='l5-message '+(role==='user'?'mine':'');const h=document.createElement('b');h.textContent=role==='user'?'我':'AI地理助手';const p=document.createElement('p');p.textContent=text;b.append(h,p);$('l5-ai-messages').append(b);return p}
  function renderAI(){if(!$('l5-ai-messages')||aiController)return;$('l5-ai-messages').replaceChildren();bubble('assistant',welcome);for(const m of state?value('ai').messages:[])bubble(m.role,m.content)}
  function openAI(){if(!ready)return notice('请先读取作业。');$('l5-ai-window').hidden=false;renderAI();$('l5-ai-question').focus()}
  async function askAI(e){
    e.preventDefault();
    if(aiController||!ready)return;
    const input=$('l5-ai-question'),q=input.value.trim();
    if(!q){
      $('l5-ai-status').textContent='请先输入问题。';
      input.focus();
      return;
    }
    const gen=generation;
    const history=value('ai').messages.slice(-14);value('ai').messages.push({role:'user',content:q});value('ai').messages=value('ai').messages.slice(-80);dirty('ai');input.value='';bubble('user',q);const out=bubble('assistant','正在思考…');
    aiController=new AbortController();const controller=aiController,timer=setTimeout(()=>controller.abort(),75000);$('l5-ai-send').disabled=true;$('l5-ai-stop').hidden=false;$('l5-ai-status').textContent='';
    let text='';
    const apply=chunk=>{if(gen!==generation)return;text+=chunk;out.textContent=text;$('l5-ai-messages').scrollTop=$('l5-ai-messages').scrollHeight};
    try{
      const context=Object.fromEntries(['observation','old','new','river','revision'].map(s=>[labels[s],{text:value(s).text.slice(0,1800),choice:value(s).choice||'',strokes:value(s).drawing?.strokes.length||0}]));
      context['初步选择']=value('initial');context['三维探究']={text:value('terrain').text,edits:value('terrain').edits.length,routePoints:value('terrain').route.length};
      const headers={'Content-Type':'application/json'};if(!teacher()&&token())headers['X-GeoMind-Student-Token']=token();
      const r=await fetch('/api/ai',{method:'POST',credentials:'same-origin',headers,signal:controller.signal,body:JSON.stringify({...window.GeoMindAIContext(),task:'huaihe60_inquiry',stream:true,temperature:.3,max_tokens:1400,messages:[{role:'system',content:rules},{role:'system',content:'学生当前文字与作图数量（不是地图识别结果）：'+JSON.stringify(context)},...history,{role:'user',content:q}]})});
      if(!r.ok){const error=await r.json().catch(()=>({}));throw Error(error.error?.message||error.error||error.message||'AI 服务暂不可用，请稍后重试')}
      if(r.headers.get('content-type')?.includes('application/json')){const j=await r.json();apply(j.answer||j.text||j.choices?.[0]?.message?.content||'')}
      else{
        const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='';
        // The classroom backend sends NDJSON. Earlier deployments used SSE.
        const line=raw=>{
          const payload=raw.trim().replace(/^data:\s*/, '');
          if(!payload||payload==='[DONE]'||!payload.startsWith('{'))return;
          const packet=JSON.parse(payload);
          if(packet.type==='error'||packet.error)throw Error(packet.message||packet.error?.message||'AI 服务返回错误');
          const delta=packet.type==='delta'?packet.text:packet.choices?.[0]?.delta?.content;
          if(delta)apply(delta);
        };
        while(true){
          const {value:bytes,done}=await reader.read();
          buffer+=decoder.decode(bytes,{stream:!done});
          const lines=buffer.split('\n');
          buffer=lines.pop();
          lines.forEach(line);
          if(done)break;
        }
        if(buffer.trim())line(buffer);
      }
      if(!text.trim())throw Error('AI 未返回正文，请重试。');
      if(gen===generation){value('ai').messages.push({role:'assistant',content:text.slice(0,8000)});value('ai').messages=value('ai').messages.slice(-80);dirty('ai')}
    }catch(error){if(gen===generation){out.textContent=text||'本次未获得回答。';$('l5-ai-status').textContent=error.name==='AbortError'?'回答已停止或超时，可以重新提问。':error.message;if(!text){if(!input.value)input.value=q}else{value('ai').messages.push({role:'assistant',content:text.slice(0,8000)});dirty('ai')}}}
    finally{clearTimeout(timer);if(gen===generation){aiController=null;$('l5-ai-send').disabled=false;$('l5-ai-stop').hidden=true}}
  }
  // Teacher view requests summary first, then a single student's vectors on demand.
  function teacherMount(){const host=$('page-teacher');if(host&&!$('l5-teacher-open')){const b=document.createElement('button');b.id='l5-teacher-open';b.className='btn';b.textContent='第五课时 · 作业、地图与环节开放';b.onclick=openTeacher;host.prepend(b)}}
  async function openTeacher(){
    if(!teacher())return;const d=dialog('第五课时 · 治淮调查');d.root.classList.add('l5-teacher-dialog');let known='',timer;
    d.body.innerHTML='<div class="l5-teacher-controls"></div><p class="l5-teacher-status" role="status">正在读取本课数据…</p><div class="l5-teacher-list"></div>';
    const controls=d.body.querySelector('.l5-teacher-controls'),list=d.body.querySelector('.l5-teacher-list'),status=d.body.querySelector('.l5-teacher-status');
    const exportBtn=document.createElement('button');exportBtn.textContent='批量导出本课 JSON 与 PNG';exportBtn.dataset.courseExportAction='';exportBtn.onclick=exportAll;controls.append(exportBtn);const progress=document.createElement('p');progress.dataset.courseExportCopy='';progress.setAttribute('role','status');controls.after(progress);
    let busy=false;
    const refresh=async()=>{if(busy||!d.root.open||document.hidden)return;busy=true;try{const out=await request('/teacher/summary');if(!d.root.open)return;status.textContent=`${out.students.length} 个学生账号 · 仅加载第五课时摘要`;if(!controls.querySelector('.l5-gate-row')){const row=document.createElement('div');row.className='l5-gate-row';out.gates.forEach((v,i)=>{const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=v;box.dataset.gate=String(i);label.append(box,document.createTextNode(titles[i]));row.append(label)});const save=document.createElement('button');save.textContent='保存环节开放';save.onclick=async()=>{save.disabled=true;try{const next=[...row.querySelectorAll('input')].map(x=>x.checked);await request('/teacher/gates',{method:'POST',body:JSON.stringify({gates:next})});setGates(next);status.textContent='已更新，学生端将自动同步开放状态。'}catch(e){status.textContent=e.message}finally{save.disabled=false}};row.append(save);controls.append(row)}const signature=JSON.stringify(out.students);if(known!==signature){known=signature;list.replaceChildren();for(const s of out.students){const b=document.createElement('button');b.className='l5-student-row';b.textContent=s.username+'　'+titles.map((t,i)=>(s.completed[i]?'✓ ':'○ ')+t).join('　');b.onclick=()=>detail(s.username);list.append(b)}}}catch(e){status.textContent=e.message}finally{busy=false}};
    await refresh();timer=setInterval(refresh,6000);d.root.addEventListener('close',()=>clearInterval(timer),{once:true});
  }
  async function detail(username){
    const d=dialog(username+' · 第五课时作业');d.body.textContent='正在读取此学生作业…';
    try{const out=await request('/teacher/student/'+encodeURIComponent(username));if(!d.root.open)return;d.body.replaceChildren();const json=document.createElement('button');json.textContent='下载此学生完整 JSON';json.onclick=()=>download(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),username+'-第五课时.json');d.body.append(json);
      for(const [slot,r] of Object.entries(out.slots)){if(slot==='terrain'){window.L62Classroom?.teacherTerrain(d.body,r.value,username);continue}if(slot==='initial'){const p=document.createElement('p');p.textContent='最初选择：'+(labels[r.value.choice]||'未选择')+'　'+(r.value.text||'');d.body.append(p);continue}if(slot==='legacy'){window.GeoMindLesson5Restore61?.teacherDetail(d.body,r.value.huaihe,username);continue}const h=document.createElement('h3');h.textContent=(labels[slot]||slot)+' · '+(r.submitted?'已提交':'草稿');const p=document.createElement('p');p.className='l5-long-text';p.textContent=r.value.text||r.value.messages?.map(m=>(m.role==='user'?'学生：':'AI：')+m.content).join('\n\n')||'';d.body.append(h,p);if(r.value.choice){const c=document.createElement('p');c.textContent='选择：'+labels[r.value.choice];d.body.append(c)}if(r.value.drawing?.strokes.length){const view=document.createElement('button');view.textContent='查看高清还原图';view.onclick=()=>M.zoom(r.value.drawing,username+' · '+labels[slot]);const png=document.createElement('button');png.textContent='下载 PNG';png.onclick=async()=>{try{download(await M.png(r.value.drawing),username+'-'+labels[slot]+'.png')}catch(e){alert(e.message)}};d.body.append(view,png)}}
      const h=document.createElement('details');h.innerHTML='<summary>历次提交与讨论分享图</summary>';d.body.append(h);for(const r of out.history){const b=document.createElement('button');b.textContent=(labels[r.slot]||r.slot)+' · 第'+r.revision+'版';b.onclick=()=>{if(r.slot==='terrain')window.L62Classroom?.openTerrain(r.value,b.textContent);else if(r.value.drawing)M.zoom(r.value.drawing,b.textContent);else alert(r.value.text||'')};h.append(b)}for(const m of out.messages){const p=document.createElement('p');p.textContent=m.text;h.append(p);if(m.drawing){const b=document.createElement('button');b.textContent='查看讨论分享图 #'+m.id;b.onclick=()=>M.zoom(m.drawing);h.append(b)}}
    }catch(e){d.body.textContent=e.message}
  }
  function exportAll() {
    return window.GeoMindCourseExport77.download(false, 5);
  }
  function answerRows(record) {
    const rows = [];
    for (const [slot, entry] of Object.entries(record.slots)) {
      const {text, choice, messages} = entry.value;
      const parts = [choice && (labels[choice] || choice), text];
      if (slot === 'ai') {
        for (const message of messages || []) {
          parts.push((message.role === 'user' ? '学生：' : 'AI：') + message.content);
        }
      }
      const answer = parts.filter(Boolean).join('\n');
      if (answer) rows.push({student:record.username, course:COURSE, task:labels[slot] || slot,
        step:entry.submitted ? '已提交' : '草稿', answer, time:entry.updated_at});
    }
    return rows;
  }
  function exportPictures(record) {
    const pictures = [];
    const addMap = (name, drawing) => {
      if (drawing?.strokes?.length) pictures.push({name, render: () => M.png(drawing)});
    };
    const addTerrain = (name, value) => {
      pictures.push({name, render: () => L62Terrain.png(value, record.username + ' · ' + name)});
    };
    if (record.slots.terrain?.value) addTerrain('三维路线定版', record.slots.terrain.value);
    for (const [slot, entry] of Object.entries(record.slots)) {
      addMap(labels[slot] || slot, entry.value.drawing);
    }
    for (const entry of record.history) {
      const name = '历次提交/' + (labels[entry.slot] || entry.slot) + '-v' + entry.revision;
      if (entry.slot === 'terrain') addTerrain(name, entry.value);
      addMap(name, entry.value.drawing);
    }
    for (const message of record.messages) addMap('讨论分享/' + message.id, message.drawing);
    const legacy = record.slots.legacy?.value?.huaihe;
    for (const item of window.GeoMindLesson5Restore61?.drawings(legacy) || []) {
      addMap('原有任务/' + item.name, item.drawing);
    }
    return pictures;
  }
  let wasActive=false;
  async function tick(){
    teacherMount();const on=active();document.body.classList.toggle('lesson5-r60-active',!!on);
    if(on){mount();const next=who()+(teacher()?':teacher':''),nextToken=token();if(identity!==next||accountToken!==nextToken){generation++;identity=next;accountToken=nextToken;state=null;ready=false;loading=false;queueRunning=false;roomBusy=false;room=null;cursor=0;roomMessages.clear();$('l5-room-messages')?.replaceChildren();pendingMessage=null;failures.clear();aiController?.abort();aiController=null;for(const b of boards.values())b.set(M.blank());await hydrate()}
      if(!wasActive){wasActive=true;if(!ready&&!loading)hydrate();getBoard('opening',true)}
      if(ready&&stage===3&&!document.hidden)pollRoom();
      if(ready&&!teacher()&&Date.now()>gateNext&&!document.hidden){gateNext=Date.now()+7000;request('/gates').then(o=>setGates(o.gates)).catch(()=>{})}
      if(ready&&Object.keys(state.pending).length&&Date.now()>retryAt&&!queueRunning)flush();
      if(!ready&&!loading&&Date.now()>retryAt)hydrate();
    }else{wasActive=false;pendingStage=0;if(aiController){aiController.abort()}if($('l5-ai-window'))$('l5-ai-window').hidden=true}
  }
  window.GeoMindLesson5={request,completed,openAI,show,openTeacher,exportAll,exportPictures,answerRows,basemap:M.BASE,
    read:s=>state?clone(value(s)):defaultValue(s),write(s,v,submitted=false){
      if(!ready)return false;
      if(s==='terrain'&&!submitted){
        const prior=value(s);
        const documentPart=({view,...model})=>model;
        if(JSON.stringify(documentPart(prior))===JSON.stringify(documentPart(v)))return true;
        // Keep the last accepted terrain until the student explicitly submits the revision.
        if(state.server.terrain?.submitted){
          state.terrainDraft=clone(v);state.values[s]=clone(v);persist();
          notice('地形修订已保存在本机，点击“提交三维定版”更新服务器作品。');return true;
        }
      }
      if(s==='terrain'&&submitted)delete state.terrainDraft;
      state.values[s]=clone(v);dirty(s,submitted);return true
    },isConfirmed:confirmed,notice,ready:()=>ready,legacy:()=>state?value('legacy').huaihe:null,
    saveLegacy(h,submitted=false){if(!ready)return false;if(!submitted&&JSON.stringify(value('legacy').huaihe)===JSON.stringify(h))return true;value('legacy').huaihe=clone(h);dirty('legacy',submitted||!!state.pending.legacy?.submitted);return true},
    refresh:()=>updateStatus(),download};
  window.addEventListener('online',()=>{retryAt=0;ready?flush():hydrate()});
  window.addEventListener('beforeunload',e=>{if(state&&(Object.keys(state.pending).length||Object.keys(state.attempts).length)){persist();e.preventDefault();e.returnValue=''}});
  function init(){mount();teacherMount();tick();setInterval(tick,1200)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
