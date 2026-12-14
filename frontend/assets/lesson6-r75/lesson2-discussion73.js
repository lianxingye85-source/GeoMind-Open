/* fix35 / CASE002 only. No prototype hooks, global fetch hooks or legacy data resets. */
(() => {
  'use strict';
  const COURSE='专题一·第二课时', VERSION='43.0.0', BASE='/assets/lesson2-fix43/';
  const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone=x=>JSON.parse(JSON.stringify(x)), now=()=>new Date().toISOString();
  const root=()=>typeof data==='object'?data:null, teacher=()=>typeof currentRole!=='undefined'&&currentRole==='teacher';
  const active=()=>document.body.classList.contains('tsb2-modern-mode')&&Number(typeof currentLesson==='undefined'?0:currentLesson)===4;
  const notify=m=>window.toast?.(m), val=id=>document.getElementById(id)?.value.trim()||'';
  const NATIONAL=['格局延续','明显改变','证据不足'], INTERNAL=['出现变化','变化不明显','证据不足'];
  const LABELS={initial:'个人初判',evidence:'读图后判断',ai:'AI后判断',preDiscussion:'讨论前判断',final:'讨论后个人终稿'};
  const CORE={A:1,B:4,C:7,D:11};
  let sourcePack=null,sourcePromise=null,mounted=false,owner=null,page='',tab='read',busy=false,roomBusy=false,sending=false,joining=false,coreDigest='',roomDigest='',teacherRefreshAt=0;
  let room=null,roomError='',roomToken='',lastPoll=0,teacherDigest='',pollTimer=0;
  const lesson=()=>root().topic1Lesson2;
  function store(){const d=lesson();d.fix35??={version:VERSION,fields:{},snapshots:[],aiRuns:[],aiDecisions:[],events:[]};return d.fix35}
  function save(event){if(!active()||!root())return;if(event)store().events.push({event,time:now()});window.save?.()}
  function snapshot(stage,extra={}){const s=store(),f=s.fields;const x={stage,time:now(),national:f[stage+'National']||'',internal:f[stage+'Internal']||'',reason:f[stage+'Reason']||'',confidence:f[stage+'Confidence']||'',...extra};s.snapshots.push(clone(x));save('snapshot:'+stage);return x}
  const latest=stage=>[...(store().snapshots||[])].reverse().find(x=>x.stage===stage);
  function choices(key,label,options){return `<div><label>${label}</label><div class="f35-row" role="group" aria-label="${label}">${options.map(x=>`<button type="button" class="secondary" data-f35="choice" data-key="${key}" data-value="${E(x)}" aria-pressed="false">${E(x)}</button>`).join('')}</div></div>`}
  function decision(prefix,reason=true){return `<div class="f35-grid">${choices(prefix+'National','全国人口疏密格局',NATIONAL)}${choices(prefix+'Internal','界线两侧内部',INTERNAL)}</div>${reason?`<label for="f35-${prefix}Reason">支持我这一判断的证据或理由</label><textarea id="f35-${prefix}Reason" data-f35-field="${prefix}Reason" maxlength="1000" placeholder="写明具体地区、材料或尚不能确认之处。"></textarea>`:''}`}
  function panel(id,html){const el=document.createElement('section');el.id=id;el.className='f35 f35-panel';el.innerHTML=html;return el}
  function btn(action,text,extra=''){return `<button type="button" data-f35="${action}" ${extra}>${text}</button>`}
  function hydrate(scope=document){const f=store().fields;scope.querySelectorAll('[data-f35-field]').forEach(e=>{if(document.activeElement!==e)e.value=f[e.dataset.f35Field]??''});scope.querySelectorAll('[data-f35="choice"]').forEach(b=>{const on=f[b.dataset.key]===b.dataset.value;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))})}
  async function sources(){if(sourcePack)return sourcePack;if(!sourcePromise)sourcePromise=fetch(BASE+'sources.json?v='+VERSION+'-public',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('资料索引未加载，请检查补丁静态文件');return r.json()}).then(p=>sourcePack=p).catch(e=>{sourcePromise=null;throw e});return sourcePromise}
  const group=()=>lesson().selectedGroup||'A';
  const cited=()=>lesson().citationsByGroup?.[group()]||[];
  const figures=()=>{try{return T1L2_FIGURES}catch(_){return sourcePack?.figures||[]}};
  const figure=id=>figures().find(f=>f.id===Number(id));
  const boundaryNote='研究图表主要覆盖1982—2010年；2020课程图另行核验。不同图例的颜色深浅不能直接当作人口增减。';
  function toTop(){const target=$('#page-'+page);for(const e of [document.scrollingElement,$('#platform .content'),target,target?.querySelector('.tsb2-page')])if(e)e.scrollTop=0;window.scrollTo(0,0)}
  function stageLink(n){window.openT1L2Stage?.(n);sync()}
  function mark(key){const d=lesson();d.completed??=[];if(!d.completed.includes(key))d.completed.push(key);save('complete:'+key);window.Topic1Lesson2UI?.refresh()}
  function checkDecision(prefix){const f=store().fields;if(!NATIONAL.includes(f[prefix+'National'])||!INTERNAL.includes(f[prefix+'Internal'])){notify('请分别判断全国格局和两侧内部变化；拿不准可选“证据不足”。');return false}return true}
  function reasonOK(id,min=6){if(val(id).length<min){notify('请用一句话说明你的证据或理由。');document.getElementById(id)?.focus();return false}return true}

  function mount(){
    if(mounted||!$('#tsb2InitialRecall')||!$('#tsb2MaterialGrid'))return;
    mounted=true;
    const intro=$('#t1l2InitialReason').closest('section');
    const initial=panel('f35Initial','<h2>先留下个人判断</h2><p>胡焕庸线的特征包括了全国格局和内部变化，全国格局指的是东南多西北少的总特征，内部变化指的是东南一侧和西北一侧内部格局有无明显变化</p>'+decision('initial',false));
    intro.before(initial);$('label[for="t1l2InitialReason"]').textContent='为什么这样判断？写一条图上的依据或疑问。';
    const stage2=$('#page-t1l2-stage2 .tsb2-page-inner');
    $$('#page-t1l2-stage2 .tsb2-decade-answers').forEach(e=>e.classList.add('f35-legacy-decade'));
    $('#page-t1l2-stage2 .tsb2-section-head p').remove();
    const trace=panel('f35Trace','<h2>选一个十年，比较一个地方</h2><p>'+boundaryNote+'</p>'+choices('period','选择比较区间',['1990—2000','2000—2010','2010—2020'])+'<div class="f35-grid f35-pair" id="f35Pair"></div><label for="f35-traceReason">全国和局地的人口分布发生了什么变化？图上的依据是什么？</label><textarea id="f35-traceReason" data-f35-field="traceReason" maxlength="1500" placeholder="也可以写：目前难以直接比较，因为两张图的……"></textarea><div class="f35-footer">'+btn('trace','保存这次比较，进入证据研究 →')+'</div>');
    $('#page-t1l2-stage2 .tsb2-timeline-submit').hidden=true;stage2.append(trace);
    const host=$('#page-t1l2-stage3 .tsb2-page-inner');
    const nav=document.createElement('nav');nav.className='f35 f35-nav';nav.innerHTML=['read','ai','group'].map((k,i)=>btn('tab',`${i+1} · ${['读图与证据','AI核验与取舍','讨论与个人签发'][i]}`,`data-tab="${k}"`)).join('');host.querySelector('header').after(nav);
    const read=document.createElement('div');read.id='f35Read';read.className='f35';
    const originalMaterials=$('#tsb2MaterialGrid').closest('section'),evidence=$('#t1l2See').closest('.tsb2-panel');
    nav.after(read);read.append(originalMaterials,evidence);
    const legacyAside=$('#t1l2ChatGroup')?.closest('aside');if(legacyAside)legacyAside.hidden=true;
    $('#page-t1l2-stage3 .tsb2-section-head h1').textContent='证据研究：先个人，再交流';
    $('#page-t1l2-stage3 .tsb2-section-head p').textContent='每个研究方向先看一幅核心图，再自主补选一幅材料。不必阅读全部论文。';
    $('label[for="t1l2See"]').textContent='我选出的关键现象或数字';
    $('label[for="t1l2Judgment"]').textContent='这些证据支持什么判断？为什么？';
    const exception=$('#t1l2Exception').closest('details');exception.open=false;exception.querySelector('summary').textContent='证据还有哪些限制？（选填）';$('label[for="t1l2Exception"]').textContent='这些材料还不能证明什么？';
    evidence.prepend(panel('f35Scaffold','<details><summary>需要一点地理分析提示？</summary><p>先找位置与差异，再比较年份、指标和尺度；区分人口密度、人口增减和人口集中；最后说明证据能支持到哪一步。</p><p>例如：“某城市人口增长”能说明一个地方的变化，但要判断全国人口份额，还需要全国同口径数据。</p></details>'));
    const library=panel('f35Library','<details><summary>自主查找补充材料（12 幅图与 4 份研究导读）</summary><label for="f35Search">按地区、指标、年份或题名查找</label><input id="f35Search" placeholder="例如：西北、负增长、影响因素"><div class="f35-materials" id="f35SearchResults"></div><h3>研究导读与出处</h3><button type="button" class="tsb2-btn" data-gm-library="4" data-gm-id="290">图表与研究导读</button><div id="f35Papers"></div></details>');originalMaterials.after(library);
    const meta=panel('f35Metadata','<h3>给这张证据卡标上范围</h3>'+choices('scale','主要观察尺度',['全国','半壁内部','具体地区'])+choices('indicator','主要指标',['人口密度','人口增减','人口份额','相关关系'])+decision('evidence',false));
    evidence.querySelector('[data-tsb2-action="save-evidence"]').before(meta);
    evidence.querySelector('[data-tsb2-action="save-evidence"]').textContent='保存个人证据卡，进入AI核验 →';
    const ai=panel('f35AI','<h2>让AI快速检查上一页证据</h2><p>导入证据卡后，请AI快速评价，即可进入下一环节。右侧“AI互动助手”可随时自由提问。</p><div class="f41-ai-actions">'+btn('import','① 导入上一页内容')+btn('ai','② 请AI快速评价')+'</div><div class="f41-next-row"><button type="button" data-f35="ai-next" id="f41AINext" hidden>AI评价完成，进入下一环节 →</button></div><p id="f41AIImportStatus" class="f41-ai-status">尚未导入上一页内容。</p><div id="f41AIImportPreview" class="f41-ai-preview" hidden></div><div id="f35AIOutput" role="status">导入后即可开始评价。</div>');
    const discussion=panel('f35Group','<h2>本组讨论席</h2><p>每个人都是组员。把分歧讲清楚，回到材料核查，再形成小组意见。</p><div id="f35PreSummary"></div><div class="f35-row">'+btn('join','确认加入本组')+btn('publish-personal','分享我的讨论前判断','class="secondary"')+btn('room','刷新讨论','class="secondary"')+'</div><p id="f35RoomStatus" role="status"></p><div id="f35Members" class="f35-row"></div><div id="f35Messages" class="tsb2-chat-box" aria-label="本组讨论记录"></div><label for="f35-message">我的发言</label><div class="f37-compose"><textarea id="f35-message" data-f35-field="message" maxlength="1200" placeholder="提出证据、回应同伴，或保留不同意见；Ctrl+Enter 发送"></textarea>'+btn('message','发送')+'</div><h3>小组最终意见</h3><p>任一组员代表发布即可，其他组员确认同一份成果。个人终稿可以保留不同意见。</p>'+decision('group',false)+'<label for="f35-groupProcess">小组意见是怎么讨论出来的？</label><textarea id="f35-groupProcess" data-f35-field="groupProcess" maxlength="1200" placeholder="起初有哪些不同看法？用了哪幅材料或哪次回应核查？怎样形成当前意见？仍有分歧也请如实说明。"></textarea>'+btn('result','发布小组意见与讨论过程')+'<div id="f35Results"></div><div class="f35-footer">'+btn('final-page','完成讨论，独立签发 →')+'</div>');
    const rest=panel('f37Rest','<small>案卷三 · 讨论前放松</small><h2>胡焕庸线两侧 · 双人 VS</h2><p>点击参加，自动进入二人房间；人齐后双方确认参加，再倒计时开赛。每局8题，正确率优先，同分比用时。</p><p>省级区域、城市、河流湖泊、山脉位置，任选题包。跨线对象单独判断，不强行归为东边或西边。</p><p id="f37RestStatus" role="status">随时参加，系统将为你寻找同题包的对手。</p><div class="f35-row"><button type="button" data-f36="game">参加 PK · 自动配对</button></div><p>娱乐环节，不计课程成绩；可以跳过。</p><div class="f35-footer">'+btn('start-group','进入小组讨论 →')+'</div>');
    host.append(ai,rest,discussion);
    const exit=$('[data-tsb2-action="save-evidence"]'),foot=document.createElement('div');foot.className='f35-footer';exit.before(foot);foot.append(exit);
    discussion.insertAdjacentHTML('afterbegin','<div class="f35-row">'+btn('tab','← 返回AI核验','data-tab="ai" class="secondary"')+'</div>');
    ai.insertAdjacentHTML('afterbegin','<div class="f35-row">'+btn('tab','← 返回读图与证据','data-tab="read" class="secondary"')+'</div>');
    const final=panel('f35Final','<h2>讨论后，我自己的判断</h2><p>可以与小组不同。保持或改变判断都可以，关键是说明依据。</p><div id="f35FinalRecall"></div>'+decision('final')+choices('influence','本次判断主要参考了什么（主观自评）',['图表与研究导读','AI提示','同伴讨论','多种来源','暂未改变'])+'<div class="f35-row">'+btn('copy-evidence','把我已写的证据带入下方，继续修改','class="secondary"')+'</div>');
    $('#tsb2InitialRecall').after(final);
    final.querySelector('[data-key="influence"]').parentElement.classList.add('f40-influence');
    $('label[for="f35-finalReason"]').textContent='讨论带来了哪些修正或新的疑问？（选填）';
    $('label[for="t1l2NextEvidence"]').textContent='还有什么需要补证？（选填）';
    document.querySelector('.tsb2-drawer-rail').id='f37Tools';
    document.addEventListener('keydown',e=>{if(active()&&e.target.id==='f35-message'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();post('message')}});
    document.addEventListener('input',onInput);document.addEventListener('click',onClick,true);
    installExports();
  }

  function renderSources(){
    if(!active())return;
    const key=val('f35Search').toLowerCase();
    const list=figures().filter(f=>(f.title+f.source+f.task).toLowerCase().includes(key));
    $('#f35SearchResults').innerHTML=list.map(f=>`<article class="f35-source"><small>材料${f.id} · ${E(f.source)}</small><h3>${E(f.title)}</h3><div class="f35-row">${btn('figure','查看教学图',`data-id="${f.id}"`)}${btn('cite','引用到我的证据卡',`data-id="${f.id}"`)}${btn('pdf','导读对应页',`data-id="${f.id}"`)}</div></article>`).join('')||'<p>没有匹配项。可尝试“西北”“增长”“密度”。</p>';
    let papers={};try{papers=T1L2_PDFS}catch(_){papers=sourcePack?.papers||{}}
    $('#f35Papers').innerHTML=Object.entries(papers).map(([k,p])=>`<p><b>${E(p.title)}</b><br><small>${E(p.meta)}</small><br>${btn('paper','打开导读',`data-key="${E(k)}"`)}　<a href="${E(p.url)}" target="_blank" rel="noopener noreferrer">${E(p.linkLabel)} ↗</a></p>`).join('');
  }
  function renderCore(){
    const g=group(),grid=$('#tsb2MaterialGrid');if(!grid)return;
    const main=CORE[g],digest=g+':'+cited().join(',');if(grid.dataset.f37Rendered===digest)return;grid.dataset.f37Rendered=digest;for(const card of grid.children)card.hidden=Number(card.dataset.tsb2Figure)!==main;
    if($('#tsb2GroupBrief'))$('#tsb2GroupBrief').innerHTML=`<h3>${E({A:'全国格局',B:'城市集聚',C:'增长与收缩',D:'变化原因'}[g])}</h3><p>先研究材料${main}，再从下方证据库自主补选一幅。<br><small>${boundaryNote}</small></p><div class="f37-meaning"><b>读懂材料</b><p>${E({A:'人口密度表示单位面积的人数；全国格局要看两侧整体疏密，不能用一座城市代替全国。',B:'人口集中是人口更集中于少数地区；高密度不等于增长快，城市增长也不代表周边同步增长。',C:'负增长区：在图示统计时段内，人口总量减少的地区。不等于人口为负数，也不能仅凭总量变化断定出生少于死亡。',D:'影响因素图用于寻找关联：经济、城市规模等指标与人口变动是否一起变化。相关关系不是单一因果证明，还需结合迁移、自然增长及地区条件解释。'}[g])}</p></div>`;
    if($('#tsb2Citations'))$('#tsb2Citations').innerHTML=cited().length?cited().map(id=>`<span class="tsb2-citation-chip">材料${id}${btn('uncite','移除',`data-id="${id}" class="secondary"`)}</span>`).join(''):'<span>请选择一幅核心图与至少一幅补充材料。</span>';
  }
  function useTab(next){
    if(next!=='read'&&!teacher()&&!latest('evidence'))return notify('先保存一次个人证据卡。旧版答案保留在读图页，可继续确认。');
    if(['group','rest'].includes(next)&&!teacher()){
      const review=latest('preDiscussion');if(!review||(review.reviewMode==='local'&&review.evidenceTime!==latest('evidence')?.time))return notify('请先核验当前证据卡。');
    }
    tab=next;for(const [k,id] of [['read','f35Read'],['ai','f35AI'],['rest','f37Rest'],['group','f35Group']])$('#'+id).hidden=k!==next;
    $$('[data-f35="tab"]').forEach(b=>b.classList.toggle('selected',b.dataset.tab===(next==='rest'?'group':next)));
    renderAI();renderSummary();if(next==='group')refreshRoom();toTop();
  }
  function pair(){
    const p=store().fields.period;if(!p){$('#f35Pair').innerHTML='';return}
    const paths={1990:'/assets/8bc75582eb7dc24ee6b9.jpg',2000:'/assets/9cec698c6a2c40d53868.jpg',2010:'/assets/dc54e97a6765667fd9e1.jpg',2020:'/assets/3c50a61a572c53c50230.png'};
    $('#f35Pair').innerHTML=p.split('—').map(y=>`<figure><img src="${paths[y]}" alt="${y}年原有课程人口图" data-f35="year-image" data-year="${y}"><figcaption>${y}年 · 点击原图对照图例</figcaption></figure>`).join('');
  }
  function renderSummary(){
    const initial=latest('initial'),pre=latest('preDiscussion');
    const text=x=>x?`全国：${x.national}；内部：${x.internal}。${x.reason||''}`:'尚未记录';
    $('#f35PreSummary').textContent='我的讨论前判断：'+text(pre);
    $('#f35FinalRecall').innerHTML=`<p><b>初判：</b>${E(text(initial))}</p><p><b>讨论前：</b>${E(text(pre))}</p>`;
    if(store().groupResult)$('#f35FinalRecall').insertAdjacentHTML('beforeend',`<p><b>本次参考的小组结论：</b>${E(store().groupResult.claim)}</p>`);
  }
  function cite(id,remove=false){
    if(!figure(id))return;const d=lesson();d.citationsByGroup??={};const ids=d.citationsByGroup[group()]??=[];const i=ids.indexOf(id);if(remove&&i>=0)ids.splice(i,1);else if(!remove&&i<0)ids.push(id);
    d.cited=[...new Set(Object.values(d.citationsByGroup).flat())];save(remove?'remove-citation':'cite');renderCore();window.Topic1Lesson2UI?.refresh();
  }
  function submitEvidence(){
    if(!checkDecision('evidence'))return;
    const ids=cited(),f=store().fields;
    if(ids.length<2)return notify('请引用至少两幅图：一幅核心材料，加一幅自主补选材料。');
    if(!ids.includes(CORE[group()]))return notify('请先引用本研究方向的核心材料。');
    if(!f.scale||!f.indicator)return notify('请标注主要尺度和指标。');
    if(!reasonOK('t1l2See')||!reasonOK('t1l2Judgment'))return;
    const d=lesson(),card={group:group(),t1l2See:val('t1l2See'),t1l2Judgment:val('t1l2Judgment'),t1l2Exception:val('t1l2Exception'),t1l2Evidence:val('t1l2See'),t1l2Claim:val('t1l2Judgment'),t1l2Boundary:val('t1l2Exception'),t1l2CardScale:f.scale,t1l2CardIndicator:f.indicator,cited:[...ids],updatedAt:now()};
    d.evidenceCards??={};d.evidenceCards[group()]=card;f.evidenceReason=card.t1l2Judgment;
    snapshot('evidence',{card});f.aiNational=f.evidenceNational;f.aiInternal=f.evidenceInternal;hydrate();mark('evidence');
    sources().catch(()=>{});useTab('ai');notify('个人证据卡已保存。导入后让AI快速评价即可继续。');
  }

  function importEvidence(){
    const pre=latest('evidence');if(!pre)return notify('请先保存上一页的个人证据卡。');
    const s=store();s.aiImport={evidenceTime:pre.time,time:now()};save('ai-import');renderAI();
    notify('上一页内容已导入，可以请AI评价。');
  }
  function renderAI(){
    if(!$('#f35AIOutput')||!active())return;
    const s=store(),pre=latest('evidence'),imported=!!pre&&s.aiImport?.evidenceTime===pre.time,run=s.aiRuns.at(-1),reviewed=!!run&&run.before?.time===pre?.time&&latest('preDiscussion')?.aiRunId===run.id;
    $('#f41AIImportStatus').textContent=imported?'已导入上一页保存的证据卡。':'尚未导入上一页内容。';
    const preview=$('#f41AIImportPreview');preview.hidden=!imported;
    if(imported)preview.textContent=`全国判断：${pre.national||'未判断'}\n内部变化：${pre.internal||'未判断'}\n证据与理由：${pre.reason||pre.card?.t1l2Judgment||'未填写'}`;
    $('#f35AIOutput').textContent=busy?'AI正在快速评价，请稍候……':reviewed?run.answer:'导入后即可开始评价。';
    const currentFallback=pre&&s.fallbackEvidenceTime===pre.time;
    const local=latest('preDiscussion'),usedLocal=!!pre&&local?.reviewMode==='local'&&local.evidenceTime===pre.time;
    let fallback=$('#f41LocalEvidence');
    if(!fallback){
      fallback=document.createElement('section');fallback.id='f41LocalEvidence';
      fallback.innerHTML='<strong>教师线索卡 · 自主核验</strong><p>回看选用的图件，核对年份、统计单位和范围。哪一条证据支持你的判断，还要补查什么？</p><label for="f41LocalNote">我的核验记录</label><textarea id="f41LocalNote" maxlength="1000"></textarea>'+btn('local-review','保存个人核验，继续下一环节');
      $('#f35AIOutput').after(fallback);
    }
    fallback.hidden=teacher()||busy||!currentFallback||reviewed||usedLocal;
    if(currentFallback&&!reviewed)$('#f35AIOutput').textContent='AI评价未完成。可以重试，也可以依据教师线索卡核验。';
    if(usedLocal&&!reviewed)$('#f35AIOutput').textContent='教师线索卡 · 个人核验记录：'+local.localReview;
    const importButton=$('[data-f35="import"]'),aiButton=$('[data-f35="ai"]'),next=$('#f41AINext');
    if(importButton)importButton.disabled=busy||teacher();if(aiButton){aiButton.disabled=busy||teacher()||!imported;aiButton.textContent=busy?'AI正在评价……':'② 请AI快速评价'}if(next){next.hidden=!(reviewed||usedLocal);next.textContent=usedLocal?'个人核验完成，进入下一环节 →':'AI评价完成，进入下一环节 →'}
  }
  async function askAI(){
    if(busy||teacher()||window.GeoMindLesson2Fix38?.aiLocked())return;
    const pre=latest('evidence');if(!pre)return notify('请先保存个人证据卡。');
    const s=store();if(s.aiImport?.evidenceTime!==pre.time)return notify('请先导入上一页内容。');
    const own=root(),card=pre.card;busy=true;renderAI();
    try{
      const pack=await sources();if(root()!==own||!active())return;
      const refs=(card.cited||[]).map(id=>pack.figures.find(f=>f.id===id)).filter(Boolean).slice(0,3);
      const text=refs.map(f=>`[材料${f.id}] ${f.title}\n${f.excerptNote}\n${f.excerpt.slice(0,1200)}`).join('\n\n');
      const prompt=`快速审查学生的地理证据卡。用两个短段、120—160字回答：第一段说明证据已支持什么；第二段指出最需要回图核查的一点。不要代写最终结论，不要声称已读取图像或联网搜索。引用只能使用给出的[材料编号]。\n${boundaryNote}\n证据卡：${JSON.stringify(card)}\n学生判断：全国${pre.national}；两侧内部${pre.internal}。\n教学图表说明：\n${text}`;
      if(typeof window.callAI!=='function')throw Error('与第一课时共用的DeepSeek接口未加载，请刷新页面。');
      const answer=await window.callAI(prompt,[],'lesson2_fix35_evidence_review');
      if(root()!==own)return;
      const run={id:'ai41-'+Date.now(),time:now(),question:'快速评价上一页证据卡',answer:String(answer),cited:refs.map(f=>f.id),before:clone(pre),context:clone(card)};
      s.fallbackEvidenceTime='';s.aiRuns.push(run);s.aiHidden=false;s.fields.aiNational=pre.national;s.fields.aiInternal=pre.internal;
      const decision={runId:run.id,choice:'已查看AI评价',answer:run.answer,time:run.time};s.aiDecisions.push(decision);lesson().aiDecision=clone(decision);
      snapshot('ai',{national:pre.national,internal:pre.internal,reason:pre.reason,aiDecision:decision});
      snapshot('preDiscussion',{national:pre.national,internal:pre.internal,reason:pre.reason,aiUse:'已查看AI评价',aiRunId:run.id});
      lesson().aiHistory??=[];lesson().aiHistory.push({task:'lesson2_fix35',time:run.time,question:run.question,answer:run.answer});save('ai-reply');hydrate($('#f35AI'));
      notify('AI评价已完成，读完后即可进入下一环节。');
    }catch(e){if(root()===own){s.aiError=e.message;s.fallbackEvidenceTime=pre.time;save('ai-error');notify('AI评价未完成：'+e.message+'。请稍后重试。')}}
    finally{busy=false;if(root()===own&&active())renderAI()}
  }

  async function api(path,body){path=path.replace('/api/classroom/','/api/course-groups73/CASE002/').replace('/api/lesson2-fix35/','/api/course-groups73/CASE002/');const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);try{const r=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{...(body?{'Content-Type':'application/json'}:{}),...(window.GeoMindStudentToken44?.()?{'X-GeoMind-Student-Token':window.GeoMindStudentToken44()}:{})},body:body?JSON.stringify(body):undefined,signal:c.signal});const x=await r.json();if(!r.ok)throw Error(x.error||'课堂服务未完成');return x}finally{clearTimeout(timer)}}
  function membership(){const m=lesson().discussionGroup73;return m&&m.user===String(typeof currentUser==='undefined'?'':currentUser)?m:null}
  async function join(){if(joining)return;if(teacher()||!latest('preDiscussion'))return notify('请先保存讨论前的个人判断。');const own=root();joining=true;roomButtons();try{
    const status=await api('/api/classroom/status');const m=await api('/api/classroom/join',{session:status.session});if(root()!==own||!active())return;
    lesson().discussionGroup73={user:String(currentUser),nickname:m.nickname,code:m.code,order:m.order,session:m.session,token:m.token,joinedAt:now()};lesson().groupCode=m.code;save('group-join');await refreshRoom();
  }catch(e){notify(e.message)}finally{joining=false;roomButtons()}}
  async function refreshRoom(){
    if(!active()||teacher()||!latest('preDiscussion')||roomBusy||sending)return;
    const m=membership();if(!m){renderRoom();return}const own=root();roomBusy=true;
    try{const r=await api('/api/lesson2-fix35/room?token='+encodeURIComponent(m.token));if(root()!==own||!active())return;room=r;roomToken=m.token;roomError=''}catch(e){if(root()===own)roomError=e.message}finally{roomBusy=false;if(root()===own&&active())renderRoom()}
  }
  function roomButtons(){
    $$('[data-f35="message"],[data-f35="result"],[data-f35="publish-personal"]').forEach(b=>b.disabled=sending);
    const b=$('[data-f35="join"]');if(b){b.disabled=joining;b.textContent=joining?'正在加入……':'确认加入本组'}
  }
  function resultText(c){return c.schema===37?`全国：${c.national}；内部：${c.internal}\n讨论过程：${c.process}`:`结论：${c.claim||''}\n证据：${c.evidence||''}\n疑问：${c.question||''}\n范围：${c.boundary||''}`}
  function renderRoom(){
    if(!active())return;const m=membership(),r=m?.token===roomToken?room:null;
    $('#f35RoomStatus').textContent=roomError||(!m?'确认加入后，沿用本轮课堂的小组；所有人均为组员。':r?`本课堂第${r.group}组 · ${r.members.length}/4人 · 已从服务器读取`:'正在读取第二课讨论……');roomButtons();
    const digest=JSON.stringify(r);if(digest===roomDigest)return;roomDigest=digest;
    $('#f35Members').innerHTML=r?r.members.map(x=>`<span class="f35-role">组员${E(x.seat)}${x.mine?'（我）':''}</span>`).join(''):'';
    const messages=$('#f35Messages'),atBottom=messages.scrollHeight-messages.scrollTop-messages.clientHeight<60,scroll=messages.scrollTop;
    messages.innerHTML=r?r.messages.filter(x=>x.kind!=='result').map(x=>`<div class="msg ${x.mine?'user':'ai'}"><div class="bubble"><span class="chat-meta">组员${E(x.seat)}${x.mine?'（我）':''} · ${E(new Date(x.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}))}</span><div>${E(x.kind==='personal'?`全国：${x.content.national}；内部：${x.content.internal}\n${x.content.reason}`:x.content)}</div></div></div>`).join(''):'<p>加入本组后开始交流。</p>';
    messages.scrollTop=atBottom?messages.scrollHeight:scroll;
    $('#f35Results').innerHTML=r?r.messages.filter(x=>x.kind==='result').slice(-8).reverse().map(x=>`<article class="f35-result"><b>小组意见 · 组员${E(x.seat)}提交</b><p>${E(resultText(x.content))}</p>${btn('use-result','确认这份小组成果',`data-id="${x.id}"`)}</article>`).join(''):'';
  }
  async function post(kind){
    if(sending||teacher())return;const s=store(),m=membership();if(!m)return notify('请先确认加入本组。');
    let content;
    if(kind==='message'){content=val('f35-message');if(content.length<2)return notify('请先填写发言。')}
    if(kind==='personal'){const pre=latest('preDiscussion');if(!pre)return;content={national:pre.national,internal:pre.internal,reason:pre.reason.slice(0,500)||'尚无理由'}}
    if(kind==='result'){if(!checkDecision('group'))return;const process=val('f35-groupProcess');if(process.length<6)return notify('请简要写出讨论过程，不能只写结论。');content={schema:37,national:s.fields.groupNational,internal:s.fields.groupInternal,process}}
    const own=root();sending=true;roomButtons();
    try{const r=await api('/api/lesson2-fix35/message',{token:m.token,kind,content});if(root()!==own)return;room=r;roomToken=m.token;roomError='';
      s.discussion??=[];s.discussion.push({kind,content:clone(content),time:now(),session:r.session,group:r.group});
      if(kind==='result'){s.groupResult={...content,claim:content.claim||('全国：'+content.national+'；内部：'+content.internal),session:r.session,group:r.group,time:now()};s.groupResults??=[];s.groupResults.push(clone(s.groupResult))}
      if(kind==='message'&&val('f35-message')===content){s.fields.message='';$('#f35-message').value=''}save('group:'+kind);notify('已提交到第二课讨论服务器。');
    }catch(e){roomError=e.message;notify('未送达，输入已保留：'+e.message)}finally{sending=false;roomButtons();if(root()===own&&active())renderRoom()}
  }
  function useResult(id){const x=room?.messages.find(x=>x.id===id&&x.kind==='result');if(!x)return;const s=store();s.groupResult={...clone(x.content),claim:x.content.claim||('全国：'+x.content.national+'；内部：'+x.content.internal),messageId:id,session:room.session,group:room.group,time:x.time};save('group-result-selected');notify('已保存讨论记录；个人最终判断仍由你独立填写。')}
  function submitReview(){
    if(!teacher()&&!latest('preDiscussion'))return notify('请先完成证据核验与讨论前判断。');
    // Group outcomes remain available as evidence but cannot block an
    // individual's signed review when peers have not published a result.
    if(!checkDecision('final'))return;
    for(const id of ['t1l2NationalView','t1l2InternalView'])if(!reasonOK(id))return;
    const d=lesson(),f=d.fields,s=store();['t1l2NationalView','t1l2InternalView','t1l2NextEvidence'].forEach(id=>f[id]=val(id));
    const final=snapshot('final',{influence:s.fields.influence||'未选择',groupResult:clone(s.groupResult||null)});
    const report={caseId:'CASE 002',title:'胡焕庸线时空复核意见',national:f.t1l2NationalView,internal:f.t1l2InternalView,nextEvidence:f.t1l2NextEvidence,
      factors:'',methodChange:final.reason,initialObservation:f.t1l2InitialReason||'',initialReason:f.t1l2InitialReason||'',evidenceGroup:group(),evidenceCard:d.evidenceCards[group()]||{},aiDecision:d.aiDecision||{},
      timelineComparisons:s.fields.period&&s.fields.traceReason?[{from:Number(s.fields.period.split('—')[0]),to:Number(s.fields.period.split('—')[1]),answer:s.fields.traceReason}]:window.TimeSpaceReviewModel.comparisons(f).filter(x=>x.answer?.trim()),investigator:String(currentUser||''),createdAt:now(),fix35:{initial:latest('initial'),preDiscussion:latest('preDiscussion'),final,comparison:{period:s.fields.period,reason:s.fields.traceReason}}};
    if(d.archiveCompleted&&d.reviewReport){s.previousReports??=[];s.previousReports.push(clone(d.signedReviewReport||d.reviewReport))}
    d.reviewReport=report;d.archiveCompleted=false;f.t1l2FinalConclusion=report.national+'\n'+report.internal;f.t1l2RevisionReason=final.reason;f.t1l2Transfer=report.nextEvidence;
    save('review-draft');window.Topic1Lesson2UI.renderArchive();$('#tsb2ArchiveHost')?.scrollIntoView({block:'start'});notify('个人复核意见已生成，请检查后签发。');
  }

  function onInput(e){if(!active())return;const el=e.target;if(el.id==='f35Search'){renderSources();return}if(el.dataset.f35Field){store().fields[el.dataset.f35Field]=el.value;save()}else if(el.id.startsWith('t1l2')&&el.matches('input,textarea,select')){lesson().fields[el.id]=el.value;save()}}
  function intercept(e){e.preventDefault();e.stopImmediatePropagation()}
  function onClick(e){
    const b=e.target.closest('[data-f35]');
    if(b&&['project','close-projector','teacher-refresh','export'].includes(b.dataset.f35)){
      intercept(e);if(!teacher())return;if(b.dataset.f35==='project')project(Number(b.dataset.index));if(b.dataset.f35==='close-projector')$('#f35Projector').hidden=true;if(b.dataset.f35==='teacher-refresh')teacherPanel(true);if(b.dataset.f35==='export')exportCSV();return;
    }
    if(!active())return;
    if(window.GeoMindLesson2Fix38?.aiLocked()&&e.target.closest('[data-tsb2-action="open-ai"],[data-tsb2-action="ask-ai"],[data-f35="ai"]')){intercept(e);notify('PK界面中AI助手暂时停用，结束游戏后恢复。');return}
    if(e.target.closest('[data-u32="back"]')&&page==='t1l2-stage3'&&tab!=='read'&&!$('.tsb2-drawer.open')&&!$('#t1l2ImageModal:not(.hidden)')&&!$('#t1l2PdfModal:not(.hidden)')&&!$('#tsb2CompareViewer:not(.hidden)')){intercept(e);useTab(tab==='group'?'rest':tab==='rest'?'ai':'read');return}
    const research=e.target.closest('[data-tsb2-group]');
    if(research){intercept(e);const g=research.dataset.tsb2Group;if(!CORE[g]||g===group())return;
      const d=lesson();d.evidenceCards??={};d.evidenceCards[group()]={...d.evidenceCards[group()],group:group(),t1l2See:val('t1l2See'),t1l2Judgment:val('t1l2Judgment'),t1l2Exception:val('t1l2Exception'),cited:[...cited()]};
      window.Topic1Lesson2UI.renderMaterials(g);delete $('#tsb2MaterialGrid').dataset.f37Rendered;renderCore();save('research-direction:'+g);return;
    }
    const dossier=e.target.closest('[data-tsb2-dossier]');
    const legacy=e.target.closest('[data-tsb2-action]');
    if(legacy){const a=legacy.dataset.tsb2Action;
      if(['finish-stage1','finish-stage2','save-evidence','submit-review'].includes(a)){
        intercept(e);
        if(a==='finish-stage1'){
          if(!checkDecision('initial')||!reasonOK('t1l2InitialReason'))return;
          lesson().fields.t1l2InitialReason=val('t1l2InitialReason');store().fields.initialReason=val('t1l2InitialReason');snapshot('initial');mark('intro');stageLink(2);
        }else if(a==='finish-stage2')finishTrace();else if(a==='save-evidence')submitEvidence();else if(a==='submit-review')submitReview();
        return;
      }
      if(a==='archive'){/* R44 uses a small atomic signature request. */}
    }
    if(!b)return;intercept(e);const a=b.dataset.f35;
    if(a==='choice'){store().fields[b.dataset.key]=b.dataset.value;save();hydrate();if(b.dataset.key==='period')pair();return}
    if(a==='tab')return useTab(b.dataset.tab==='group'?'rest':b.dataset.tab);
    if(a==='start-group')return useTab('group');
    if(a==='trace')return finishTrace();
    if(a==='figure')return window.openT1L2Image?.(Number(b.dataset.id));
    if(a==='pdf'){const f=figure(b.dataset.id);return window.openT1L2Pdf?.(f.pdf,f.page)}
    if(a==='paper')return window.openT1L2Pdf?.(b.dataset.key,1);
    if(a==='cite'||a==='uncite')return cite(Number(b.dataset.id),a==='uncite');
    if(a==='year-image'){const y=b.dataset.year;const existing=$(`[data-tsb2-year="${y}"]`);existing?.click();$('[data-tsb2-action="view-timeline-source"]')?.click();return}
    if(a==='import')return importEvidence();
    if(a==='ai')return askAI();
    if(a==='local-review'){
      const pre=latest('evidence'),s=store(),reason=val('f41LocalNote');
      if(teacher()||busy||!pre||!s.aiError||s.fallbackEvidenceTime!==pre.time)return;
      if(reason.trim().length<4)return notify('请记录自己从图件中核实的证据。');
      snapshot('preDiscussion',{national:pre.national,internal:pre.internal,reason:pre.reason,reviewMode:'local',aiUse:'教师线索卡自主核验',evidenceTime:pre.time,localReview:reason});
      window.closeAIDockV16?.();return useTab('rest');
    }
    if(a==='ai-next')return useTab('rest');
    if(a==='join')return join();if(a==='room')return refreshRoom();
    if(a==='message')return post('message');if(a==='result')return post('result');if(a==='publish-personal')return post('personal');if(a==='use-result')return useResult(Number(b.dataset.id));
    if(a==='final-page')return stageLink(4);
    if(a==='copy-evidence'){const c=latest('evidence')?.card;if(!c)return;const id=store().fields.scale==='全国'?'t1l2NationalView':'t1l2InternalView';if(val(id)&&!confirm('这个位置已有文字，确定用你自己保存的证据替换吗？'))return;document.getElementById(id).value=c.t1l2Judgment;document.getElementById(id).dispatchEvent(new Event('input',{bubbles:true}));return}
    if(a==='challenge'){store().challenge={answer:b.dataset.answer,time:now()};save('challenge');$('#f35GameFeedback').textContent=b.dataset.answer==='yes'?'有依据的质疑！城市增长不能单独说明全国迁移方向，需要全国同口径的迁移与人口份额资料。':'再看看尺度：一个城市的增长，还不能直接代表全国人口迁移方向。';return}
  }
  function finishTrace(){
    const s=store(),period=s.fields.period;if(!['1990—2000','2000—2010','2010—2020'].includes(period))return notify('请先选择一个比较区间。');
    if(!reasonOK('f35-traceReason'))return;s.fields.traceReason=val('f35-traceReason');s.comparisons??=[];s.comparisons.push({period,reason:s.fields.traceReason,time:now()});mark('fourq');stageLink(3);
  }

  function newRows(student){const s=student.topic1Lesson2?.fix35;if(!s)return[];const rows=[],add=(step,task,answer,time)=>rows.push({student:student.name||'',course:COURSE,step,task,answer:String(answer??''),time:time||student.updatedAt||''});
    for(const x of s.snapshots||[])add('fix35个人判断',LABELS[x.stage]||x.stage,`全国：${x.national}；内部：${x.internal}\n理由：${x.reason}\n把握：${x.confidence||'未记录'}${x.aiUse?'\n核验方式：'+x.aiUse:''}${x.localReview?'\n个人核验记录：'+x.localReview:''}`,x.time);
    for(const x of s.comparisons||[])add('fix35地图比较',x.period,x.reason,x.time);
    for(const x of s.aiRuns||[])add('fix35 AI',x.question||'证据核验',x.answer,x.time);
    for(const x of s.aiDecisions||[])add('fix35 AI取舍',x.choice,x.reason,x.time);
    for(const x of s.groupResults||[])add('fix35小组成果','本组发布',resultText(x),x.time);
    for(const x of s.discussion||[])if(x.kind==='message')add('fix35小组讨论','我的发言',x.content,x.time);
    if(s.groupResult)add('fix35小组成果','个人参考记录',resultText(s.groupResult),s.groupResult.time);
    return rows;
  }
  function installExports(){const old=window.collectStudentRowsV49;if(old&&!old.__fix35){const fn=student=>old(student).concat(newRows(student));fn.__fix35=true;window.collectStudentRowsV49=fn;try{collectStudentRowsV49=fn}catch(_){}}}
  const students=()=>window.getAllStudents?.()||[];
  function teacherPanel(force=false){
    const visible=teacher()&&$('#teacherCourseFilter')?.value===COURSE;
    if(!visible){if($('#f35Teacher'))$('#f35Teacher').remove();$('#f35Projector')?.setAttribute('hidden','');teacherDigest='';teacherRefreshAt=0;return}
    if(!force&&$('#f35Teacher')&&Date.now()-teacherRefreshAt<3000)return;
    teacherRefreshAt=Date.now();
    const ss=students().filter(x=>x.topic1Lesson2?.fix35);
    const digest=ss.map(x=>[x.name,x.updatedAt,x.topic1Lesson2.fix35.snapshots?.length||0,x.topic1Lesson2.fix35.groupResults?.length||0].join(':')).join('|');
    if(!force&&digest===teacherDigest&&$('#f35Teacher'))return;teacherDigest=digest;
    let p=$('#f35Teacher');if(!p){p=document.createElement('section');p.id='f35Teacher';$('#page-teacher')?.append(p)}
    p.innerHTML='<h3>第二课 · 个人判断与讨论成果</h3><p>比较的是不同环节的表达，不能直接当作AI或讨论的因果效果。投屏隐藏账号；教师详情保留可追溯身份。</p>'+btn('teacher-refresh','刷新显示')+' '+btn('export','导出第二课新增过程记录 CSV')+'<div style="overflow:auto"><table><thead><tr><th>学生</th><th>初判</th><th>读图后</th><th>讨论前</th><th>个人终稿</th><th>展示</th></tr></thead><tbody>'+ss.map((x,i)=>{const s=x.topic1Lesson2.fix35;const out=k=>{const v=[...(s.snapshots||[])].reverse().find(y=>y.stage===k);return v?E(v.national+'／'+v.internal):'未记录'};return `<tr><td>${E(x.name)}</td>${['initial','evidence','preDiscussion','final'].map(k=>'<td>'+out(k)+'</td>').join('')}<td>${btn('project','投屏此成果',`data-index="${i}"`)}</td></tr>`}).join('')+'</tbody></table></div>';
  }
  function project(index){const student=students().filter(x=>x.topic1Lesson2?.fix35)[index];if(!student)return;const s=student.topic1Lesson2.fix35,g=s.groupResult,last=[...(s.snapshots||[])].reverse().find(x=>x.stage==='final');let p=$('#f35Projector');if(!p){p=document.createElement('section');p.id='f35Projector';p.setAttribute('role','dialog');p.setAttribute('aria-label','第二课课堂成果投屏');document.body.append(p)}
    p.innerHTML=btn('close-projector','关闭展示')+`<article><small>CASE002 · 课堂成果${index+1}（账号已隐藏）</small><h1>大格局与局部变化</h1>${g?'<h2>小组意见与讨论过程</h2><p>'+E(resultText(g))+'</p>':'<p>尚无小组成果。</p>'}${last?`<h2>一位成员的独立判断</h2><p>${E(last.national+'；'+last.internal+'\n'+last.reason)}</p>`:''}</article>`;p.hidden=false;
  }
  function exportCSV(){const rows=students().flatMap(newRows);const quote=window.GeoMindSpreadsheet.csvCell;const keys=['student','course','step','task','answer','time'];const text='\uFEFF'+[['学生','课时','环节','问题','回答','时间'].map(quote).join(','),...rows.map(x=>keys.map(k=>quote(x[k])).join(','))].join('\r\n');const u=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=window.GeoMindExportName('第二课时_fix35过程记录.csv');a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
  function sync(){
    mount();if(!mounted)return;installExports();teacherPanel();
    if(!active())return;
    if(owner!==root()){owner=root();tab='read';page='';room=null;roomToken='';roomError='';roomDigest='';store();hydrate();pair();renderSources();renderAI();renderSummary()}
    const visible=$$('#platform .content>.page').find(p=>!p.classList.contains('hidden')&&p.id.startsWith('page-t1l2-'));const next=visible?.id.replace('page-','')||'';
    if(next!==page){page=next;hydrate();pair();renderSources();renderCore();renderSummary();renderAI();if(next==='t1l2-stage3')useTab(tab);toTop();

    }
    if(page==='t1l2-stage3'){renderCore();if(tab==='group'&&Date.now()-lastPoll>5000){lastPoll=Date.now();refreshRoom()}}
  }
  window.GeoMindLesson2Fix35={version:VERSION,sync,snapshot,newRows,teacherPanel};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#f35Projector'))$('#f35Projector').hidden=true});
  // The lesson's late mounts complete at ~1.8s. No student fields are created until CASE002 is active.
  pollTimer=setInterval(sync,650);setTimeout(sync,2100);
})();

;
/* CASE002 extension. No external search, no global clipboard overrides. */
(() => {
 'use strict';
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const active=()=>document.body.classList.contains('tsb2-modern-mode')&&Number(typeof currentLesson==='undefined'?0:currentLesson)===4;
 const teacher=()=>typeof currentRole!=='undefined'&&currentRole==='teacher';
 const user=()=>String(typeof currentUser==='undefined'?'':currentUser);
 const teacherView=()=>teacher()&&$('#teacherCourseFilter')?.value==='专题一·第二课时';
 const student=()=>active()&&!teacher()&&typeof currentRole!=='undefined'&&currentRole==='student';
 const now=()=>Date.now()/1000, toast=m=>window.toast?.(m);
 const btn=(a,t,extra='')=>`<button type="button" data-f36="${a}" ${extra}>${t}</button>`;
 let pace=null,paceError='',paceBusy=false,paceAt=0,offset=0,owner='',mounted=false,dynTimer=null,dynIndex=0,dynKey='',dynSteps=0;
 let match=null,matchBusy=false,matchAt=0,matchDigest='',archive=[],archiveAfter=0,archiveMore=false,archiveBusy=false,archiveSession='',archiveGroup='';
 let teacherState='',pasteUntil=0,pkPollBusy=false,pkRevision=0;
 let presenceAt=0,presenceChain=Promise.resolve();
 const viewToken=crypto.randomUUID();
 function presence(open){
  presenceAt=Date.now();
  presenceChain=presenceChain.catch(()=>{}).then(()=>api('pk-presence',{open,token:viewToken}));
  return presenceChain;
 }
 const schoolTime=()=>now()+offset;
 async function api(endpoint,b){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{const r=await fetch((endpoint.startsWith('discussions')?'/api/course-groups73/CASE002/':'/api/lesson2-fix36/')+endpoint,{method:b?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:b?{'Content-Type':'application/json'}:{},body:b?JSON.stringify(b):undefined,signal:ctrl.signal});const x=await r.json();if(!r.ok)throw Error(x.error||'服务器暂时不可用');return x}finally{clearTimeout(timer)}
 }
 function record(event,info={}){
  if(!student()||typeof data!=='object'||!data.topic1Lesson2)return;
  data.topic1Lesson2.fix36??={events:[]};const x=data.topic1Lesson2.fix36;
  x.events.push({event,time:new Date().toISOString(),...info});if(x.events.length>300)x.events.shift();window.save?.();
 }
 function blockReason(){return ''}
 function renderPace(){
  const g=$('#f36Gate');if(g){if(g.open)g.close();g.hidden=true}
  $$('[id^="page-t1l2-stage"]').forEach(x=>x.inert=false);
  if($('#f36GameOpen'))$('#f36GameOpen').hidden=true;
  if($('#f37RestStatus')){$('#f37RestStatus').textContent='选择题包进入匹配室；两人都确认参加后开赛，可以连续挑战。';const b=$('#f37Rest [data-f36="game"]');if(b)b.disabled=!student();}
 }
 async function refreshPace(){
  if(paceBusy||!(student()||teacherView()))return;paceBusy=true;const who=owner;
  try{const p=await api('pace');if(who!==owner)return;if(pace&&p.session!==pace.session){match=null;matchDigest='';sessionStorage.removeItem('geomind-pk36-'+user());renderMatch()}
   pace=p;paceError='';offset=p.serverNow-now();
  }catch(e){if(who===owner)paceError=e.message}finally{paceBusy=false;if(who===owner)renderPace()}
 }
 function mount(){
  if(mounted||!$('#f35Trace'))return;mounted=true;
  const panel=document.createElement('section');panel.id='f36Dynamic';panel.className='f36-card';
  panel.innerHTML='<h3>两张原图，交替观察</h3><p>先选一个十年区间。切换观察同一地区，仍须分别核对图例；原图未做像素配准，不把颜色变化直接解释成人口增减。</p><div class="f36-row">'+btn('dyn-a','前一年')+btn('dyn-b','后一年')+btn('dyn-play','自动切换')+btn('dyn-stop','暂停')+'</div><p id="f36DynamicYear" aria-live="polite"></p><div class="f36-dynamic-frame"><img id="f36DynamicImage" alt="所选年份人口分布原图"></div>';
  $('#f35Pair').after(panel);
  const gate=document.createElement('dialog');gate.id='f36Gate';gate.className='f36-overlay';gate.hidden=true;gate.setAttribute('role','dialog');gate.setAttribute('aria-modal','true');gate.addEventListener('cancel',e=>e.preventDefault());
  gate.innerHTML='<article class="f36-sheet"><small>CASE002 · 课堂节奏</small><h2 id="f36GateTitle"></h2><p id="f36GateText"></p><div class="f36-row">'+btn('pace-refresh','刷新课堂状态')+btn('game','进入选做小游戏','id="f36GateGame"')+btn('hub','返回课程大厅')+'</div><p>倒计时结束不自动放行，由教师决定何时继续。</p></article>';document.body.append(gate);
  const floating=document.createElement('button');floating.id='f36GameOpen';floating.dataset.f36='game';floating.textContent='休息站 · 双人PK';floating.hidden=true;document.body.append(floating);
  const game=document.createElement('dialog');game.id='f36PK';game.className='f36-overlay';game.hidden=true;game.setAttribute('role','dialog');game.setAttribute('aria-modal','true');game.addEventListener('cancel',e=>{e.preventDefault();closeGame()});
  game.innerHTML='<article class="f36-sheet"><header class="f36-row"><h2>胡焕庸线两侧 · 双人 VS</h2>'+btn('game-close','退出游戏')+'</header><p>每局8题，每题最多15秒。正确题数优先，同分比服务器累计用时（取整到秒）；仍相同则平局。未作答计错。适合课间轻松切磋，不计入课程成绩。</p><p>东边指东南侧，西边指西北侧。城市按城区位置判断；长河使用指定河段，跨线对象不强行二分。</p><div id="f36PKSetup"><div class="f36-row" id="f36Packs">'+['mixed','province','city','water','mountain'].map((k,i)=>btn('pack',['综合挑战','省级区域','城市位置','河流湖泊','山脉位置'][i],`data-pack="${k}" aria-pressed="${i===0}"`)).join('')+'</div><div class="f36-row">'+btn('pk-match','参加 PK · 自动配对')+btn('pk-solo','单人热身')+'</div><details><summary>与指定同学对战（选用）</summary>'+btn('pk-create','创建指定房间')+'<label for="f36Code">输入同学的6位房间码</label><div class="f36-row"><input id="f36Code" maxlength="6" autocomplete="off" placeholder="例如 A2B3C4">'+btn('pk-join','加入对战')+'</div></details></div><p id="f36PKError" role="status"></p><div id="f36Match"></div><p class="f36-small">同局题目与选项相同，答案留在服务器；双方完成后揭晓解析。用时含网络延迟，仅作课堂娱乐比较。匹配及对战期间AI助手停用，结束游戏后恢复。</p></article>';document.body.append(game);

  $('#f35Library').insertAdjacentHTML('beforeend','<p class="f36-small">仅查询本课程提供的材料，不提供联网搜索。第二课以比较和证据引用为主，不增加重画胡焕庸线任务；绘线活动仍在第一课。</p>');
  $('#f35Final').insertAdjacentHTML('beforeend','<p id="f36PasteNote" class="f36-note" hidden role="status"></p>');
  dynRefresh();
 }
 function dynRefresh(){
  const imgs=$$('#f35Pair img'),key=imgs.map(x=>x.src).join('|');
  if(key!==dynKey){stopDynamic();dynKey=key;dynIndex=0;drawDynamic()}
  $('#f36Dynamic').hidden=imgs.length!==2;
 }
 function drawDynamic(){
  const img=$$('#f35Pair img')[dynIndex];if(!img)return;
  $('#f36DynamicImage').src=img.src;$('#f36DynamicImage').alt=img.alt||'人口分布原图';
  const period=typeof data==='object'?data.topic1Lesson2?.fix35?.fields?.period:'';
  $('#f36DynamicYear').textContent=(period?.split('—')[dynIndex]||'所选')+'年 · 原图切换（不是连续人口变化模拟）';
 }
 function stopDynamic(){clearInterval(dynTimer);dynTimer=null}
 function mountTeacher(){
  if(!teacherView()){$('#f36Teacher')?.remove();teacherState='';return}
  if($('#f36Teacher'))return;
  const p=document.createElement('section');p.id='f36Teacher';p.className='f36-card';
  p.innerHTML='<h3>按组查看服务器原始讨论</h3><div class="f36-row"><label>课堂轮次 <select id="f36ArchiveSession"></select></label><label>小组 <select id="f36ArchiveGroup"><option value="">全部组</option></select></label>'+btn('archive-load','查询 / 刷新')+btn('archive-export','导出当前筛选的全部讨论CSV')+'</div><p id="f36ArchiveStatus"></p><div id="f36Archive"></div>'+btn('archive-more','加载后续记录','id="f36ArchiveMore" hidden')+'<p>学生只看到匿名席位；此处保留账号供教师追溯。导出包含账号，请勿公开投屏或分享。</p>';
  $('#page-teacher').append(p);loadArchive(false);
 }
 function contentText(x){return typeof x.content==='string'?x.content:Object.entries(x.content).map(([k,v])=>({claim:'结论',evidence:'证据',question:'疑问',boundary:'范围',national:'全国',internal:'内部',reason:'理由',process:'讨论过程',schema:'记录格式'}[k]||k)+'：'+v).join('\n')}
 async function loadArchive(more=false){
  if(archiveBusy||!teacherView())return;archiveBusy=true;
  if(!more){archive=[];archiveAfter=0;archiveSession=$('#f36ArchiveSession').value;archiveGroup=$('#f36ArchiveGroup').value}
  try{const x=await api('discussions?'+new URLSearchParams({session:archiveSession,group:archiveGroup,after:String(archiveAfter)}));if(!teacherView())return;
   archiveSession=x.session;archive.push(...x.messages);archiveAfter=x.nextAfter;archiveMore=x.hasMore;
   $('#f36ArchiveSession').innerHTML=x.sessions.map(s=>`<option value="${E(s)}">${E(s===pace?.session?'当前课堂 · '+s:s)}</option>`).join('');$('#f36ArchiveSession').value=x.session;
   $('#f36ArchiveGroup').innerHTML='<option value="">全部组</option>'+x.groups.map(g=>`<option value="${E(g)}">第${E(g)}组</option>`).join('');$('#f36ArchiveGroup').value=archiveGroup;
   $('#f36Archive').innerHTML=archive.map(m=>`<article class="f36-message"><b>第${E(m.group)}组 · ${E(m.username)} · ${E({message:'发言',personal:'个人判断',result:'小组成果'}[m.kind])}</b><small>${E(m.time)}</small><p>${E(contentText(m))}</p></article>`).join('')||'<p>此筛选下还没有讨论记录。</p>';
   $('#f36ArchiveMore').hidden=!archiveMore;$('#f36ArchiveStatus').textContent=`已读取${archive.length}条${archiveMore?'，仍有后续记录':'，已显示此筛选的全部记录'}。`;
  }catch(e){if($('#f36ArchiveStatus'))$('#f36ArchiveStatus').textContent=e.message}finally{archiveBusy=false}
 }
 async function exportArchive(){
  if(!teacher()||archiveBusy)return;
  const sid=$('#f36ArchiveSession').value,group=$('#f36ArchiveGroup').value;let after=0,rows=[],more=true;archiveBusy=true;
  try{while(more){const x=await api('discussions?'+new URLSearchParams({session:sid,group,after:String(after)}));if(!teacher())return;rows.push(...x.messages);after=x.nextAfter;more=x.hasMore}
   const quote=window.GeoMindSpreadsheet.csvCell;
   const csv='\uFEFF'+[['课堂','小组','账号','类型','内容','时间'],...rows.map(x=>[sid,x.group,x.username,x.kind,contentText(x),x.time])].map(r=>r.map(quote).join(',')).join('\r\n');
   const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=window.GeoMindExportName('第二课完整讨论.csv');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){toast(e.message)}finally{archiveBusy=false}
 }
 let pack='mixed';
 async function pk(action,extras={}){
  const polling=action==='poll';if(!student()||!pace||matchBusy||(polling&&pkPollBusy))return;
  if(polling)pkPollBusy=true;else{matchBusy=true;pkRevision++;$$('#f36PKSetup button').forEach(b=>b.disabled=true)}
  const who=owner,revision=pkRevision;
  try{const r=await api('pk',{action,session:pace.session,code:match?.code,...extras});if(who!==owner||revision!==pkRevision)return;match=r;offset=r.serverNow-now();sessionStorage.setItem('geomind-pk36-'+user(),r.code);$('#f36PKError').textContent='';renderMatch();return true;
  }catch(e){if(who===owner&&revision===pkRevision&&$('#f36PKError'))$('#f36PKError').textContent=e.message}finally{if(polling)pkPollBusy=false;else{matchBusy=false;$$('#f36PKSetup button').forEach(b=>b.disabled=false)}}
 }
 function renderMatch(){
  if(!$('#f36Match'))return;
  const r=match;$('#f36PKSetup').hidden=!!r;
  if(!r){$('#f36Match').innerHTML='';matchDigest='';return}
  const digest=JSON.stringify([r.status,r.players,r.question?.index,r.result,r.reason]);
  if(digest!==matchDigest){matchDigest=digest;
   let html=`<div class="f36-score"><b>房间 ${E(r.code)}</b><span>${E({mixed:'综合挑战',province:'省级区域',city:'城市位置',water:'河流湖泊',mountain:'山脉位置',direction:'旧版方向',numbers:'旧版数字',logic:'旧版规律'}[r.pack])}</span></div>`;
   html+='<div class="f36-row">'+r.players.map(x=>`<span class="f36-seat">席位${x.seat}${x.mine?'（我）':''} · ${r.status==='ready'?(x.ready?'已确认':'等待确认'):x.answered+'/8题'}${r.status==='done'?` · 答对${x.correct}题（${x.correct/8*100}%） · ${x.seconds}秒`:''}</span>`).join('')+'</div>';
   if(r.status==='waiting')html+='<p>匹配室：正在寻找同题包的另一位同学。满两人后，双方分别点击“确认参加”才会开始；等待超过5分钟可重新匹配。</p>';
   if(r.status==='ready'){const me=r.players.find(x=>x.mine);html+='<h3>对手已到齐，请确认参加</h3><p>双方确认前不会发题或计时。</p>'+btn('pk-ready',me.ready?'已确认，等待对方':'确认参加',me.ready?'disabled':'')}
   if(r.status==='running')html+='<p id="f36MatchClock" role="status"></p>'+(r.question?`<h3>第${r.question.index+1}题 / 8 · ${E(r.question.text)}</h3><div class="f36-options">${r.question.options.map((x,i)=>btn('pk-answer',E(x),`data-index="${r.question.index}" data-choice="${i}"`)).join('')}</div>`:'<p>尚未开赛，或你已答完，等待对方完成。</p>');
   if(r.status==='done')html+=`<h3>${E(r.result)}</h3><details><summary>逐题解析</summary>${r.review.map((q,i)=>`<article class="f36-message"><b>${i+1}. ${E(q.text)}</b><p>你的选择：${E(q.chosen===null?'超时未答':q.options[q.chosen])}；正确答案：${E(q.options[q.correct])}</p><p>${E(q.explanation)}</p></article>`).join('')}</details><p>可以换题包再来一局，题目和选项顺序会重新抽取。</p>`;
   if(r.status==='cancelled')html+=`<p>${E(r.reason)}</p>`;
   if(!['done','cancelled'].includes(r.status))html+=btn('pk-leave','退出本局（不判胜负）');else html+='<div class="f36-row">'+btn('pk-finish','结束本次对战 · 返回学习')+btn('pk-again','加入新组 · 继续PK')+'</div>';
   $('#f36Match').innerHTML=html;
  }
  const clock=$('#f36MatchClock');if(clock)clock.textContent=schoolTime()<r.start?`共同开赛倒计时 ${Math.max(0,Math.ceil(r.start-schoolTime()))}秒`:r.question?`本题剩余 ${Math.max(0,Math.ceil(r.question.deadline-schoolTime()))}秒`:'等待对方完成，答案将在赛后揭晓。';
 }
 function aiLocked(){return student()&&!!($('#f36PK')?.open||match&&!['done','cancelled'].includes(match.status))}
 function resetMatch(){pkRevision++;match=null;matchDigest='';sessionStorage.removeItem('geomind-pk36-'+user());renderMatch()}
 async function endMatch(again=false){
  if(matchBusy)return;
  const ok=await pk('finish');if(!ok)return;
  resetMatch();if(again)await pk('match',{pack});else await closeGame();
 }
 async function closeGame(){
  if(matchBusy)return;
  if(match&&!['done','cancelled'].includes(match.status)){if(!await pk('leave'))return}
  try{await presence(false)}catch(e){$('#f36PKError').textContent='结束游戏未同步，请重试：'+e.message;return}
  resetMatch();$('#f36PK').close();$('#f36PK').hidden=true;window.GeoMindUI38?.tick();
 }
 async function openGame(){
  if(!student())return;
  $('#f36PK').hidden=false;if(!$('#f36PK').open)$('#f36PK').showModal();renderMatch();window.GeoMindUI38?.tick();
  try{await presence(true)}catch(e){$('#f36PKError').textContent='连接失败，请退出后重试：'+e.message;return}
  if(!pace)await refreshPace();
  if(!pace){$('#f36PKError').textContent='连接未完成，请稍后重新参加。';return}
  if(!match){const code=sessionStorage.getItem('geomind-pk36-'+user());if(code)pk('poll',{code})}
 }
 function blockCopy(e){
  if(!student())return;
  const area='#f35AIOutput,#f35AIHistory';const sel=window.getSelection();
  const inside=n=>(n?.nodeType===1?n:n?.parentElement)?.closest?.(area);
  if(e.target.closest?.(area)||inside(sel?.anchorNode)||inside(sel?.focusNode)){e.preventDefault();toast('请回到原图核验，并用自己的话记录判断。AI回答区不提供直接复制。')}
 }
 document.addEventListener('copy',blockCopy,true);document.addEventListener('cut',blockCopy,true);document.addEventListener('dragstart',blockCopy,true);
 document.addEventListener('paste',e=>{
  if(!student()||!['f35-finalReason','t1l2NationalView','t1l2InternalView','t1l2NextEvidence'].includes(e.target.id))return;
  const text=e.clipboardData?.getData('text/plain')||'';if(text.replace(/\s/g,'').length<80)return;
  // Permit normal paste/input, give local notice; never store clipboard text or label it cheating.
  const el=$('#f36PasteNote');el.hidden=false;el.textContent='检测到一次较长粘贴。内容已保留，请核对出处，并用自己的话重新组织证据与理由；粘贴本身不代表违规。';pasteUntil=Date.now()+30000;
  record('long-paste-notice',{field:e.target.id,characters:text.length});
 },true);
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-f36]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();const a=b.dataset.f36;
  if(a==='pace-refresh'){paceAt=0;return refreshPace()}
  if(a==='hub'){stopDynamic();window.openCourseHub?.();renderPace();return}
  if(['archive-load','archive-more','archive-export'].includes(a)){
   if(!teacherView())return;if(a==='archive-export')return exportArchive();return loadArchive(a==='archive-more');
  }
  if(!student())return;
  if(a==='game')return openGame();if(a==='game-close')return closeGame();
  if(a==='pack'){pack=b.dataset.pack;$$('#f36Packs button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
  if(a==='pk-match')return pk('match',{pack});
  if(a==='pk-ready')return pk('ready');
  if(a==='pk-finish')return endMatch();
  if(a==='pk-again')return endMatch(true);
  if(a==='pk-create'||a==='pk-solo')return pk('create',{pack,mode:a==='pk-solo'?'solo':'duel'});
  if(a==='pk-join')return pk('join',{code:$('#f36Code').value.trim().toUpperCase()});
  if(a==='pk-answer'){if(matchBusy)return;$$('#f36Match [data-f36="pk-answer"]').forEach(x=>x.disabled=true);return pk('answer',{index:Number(b.dataset.index),choice:Number(b.dataset.choice)}).finally(()=>$$('#f36Match [data-f36="pk-answer"]').forEach(x=>x.disabled=false))}
  if(a==='pk-leave')return pk('leave');
  if(a.startsWith('dyn-')){stopDynamic();if(a==='dyn-a'||a==='dyn-b'){dynIndex=a==='dyn-a'?0:1;drawDynamic()}
   if(a==='dyn-play'){dynSteps=0;dynTimer=setInterval(()=>{dynIndex=1-dynIndex;drawDynamic();if(++dynSteps>=8)stopDynamic()},1800)}
  }
 },true);
 document.addEventListener('change',e=>{if(e.target.id==='f36ArchiveSession'){$('#f36ArchiveGroup').value='';loadArchive(false)}else if(e.target.id==='f36ArchiveGroup')loadArchive(false)});
 function tick(){
  mount();if(!mounted)return;
  const who=(teacher()?'teacher':'student')+':'+user();if(who!==owner){owner=who;pace=null;paceError='';paceAt=0;match=null;matchDigest='';archive=[];stopDynamic();$('#f36PK').close();$('#f36PK').hidden=true;renderMatch()}
  mountTeacher();
  if(student()||teacherView()){if(Date.now()-paceAt>2500){paceAt=Date.now();refreshPace()}}
  renderPace();
  if(student()){
   if($('#f36PK').open&&Date.now()-presenceAt>12000)presence(true).catch(e=>{$('#f36PKError').textContent='连接中断：'+e.message});
   dynRefresh();if($('#page-t1l2-stage2')?.classList.contains('hidden')||blockReason())stopDynamic();
   if(match&&Date.now()-matchAt>900&&!['done','cancelled'].includes(match.status)){matchAt=Date.now();pk('poll')}
   renderMatch();
  }else{stopDynamic();if($('#f36PK').open)presence(false).catch(()=>{});$('#f36PK').close();$('#f36PK').hidden=true}
 }
 window.GeoMindLesson2Fix36={version:'43.0.0',tick,refreshPace,openGame};
 window.GeoMindLesson2Fix38={aiLocked};
 setInterval(tick,500);
})();

;
/* CASE002 UI and teacher PK reports. Existing serverSave owns all save states. */
(()=>{
 'use strict';
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const teacherView=()=>typeof currentRole!=='undefined'&&currentRole==='teacher'&&$('#teacherCourseFilter')?.value==='专题一·第二课时';
 const active=()=>document.body.classList.contains('tsb2-modern-mode');
 let busy=false,rows=[],offset=0;
 const status={waiting:'匹配中',ready:'等待双方确认',running:'进行中',done:'已完成',cancelled:'已取消'};
 const fmt=n=>Number(n||0).toLocaleString('zh-CN',{maximumFractionDigits:2});
 function table(head,body){return '<div class="f38-table"><table><thead><tr>'+head.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(c=>'<td>'+E(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
 async function load(more=false){
  if(busy||!teacherView())return;busy=true;$('#f38PKStatus').textContent='正在读取服务器记录……';
  if(!more){rows=[];offset=0}
  const sid=$('#f38PKSession').value,student=$('#f38PKStudent').value;
  try{
   const res=await fetch('/api/lesson2-fix38/pk-report?'+new URLSearchParams({session:sid,student,offset:String(offset)}),{credentials:'same-origin',cache:'no-store'}),x=await res.json();
   if(!res.ok)throw Error(x.error||'读取失败');if(!teacherView())return;
   rows.push(...x.matches);offset=x.nextOffset;
   $('#f38PKSession').innerHTML=x.sessions.map(v=>'<option value="'+E(v)+'">'+E(v===x.session?'所选课堂 · '+v:v)+'</option>').join('');$('#f38PKSession').value=x.session;
   $('#f38PKStudent').innerHTML='<option value="">全部学生</option>'+x.students.map(v=>'<option>'+E(v)+'</option>').join('');$('#f38PKStudent').value=student;
   $('#f38PKStatus').textContent=`已完成对局的总正确率 ${fmt(x.overall.accuracy)}%（${x.overall.correct}/${x.overall.total}题），累计答题用时 ${fmt(x.overall.seconds)}秒。已显示 ${rows.length}/${x.count} 个房间。未完成与取消的局不计入正确率。`;
   $('#f38PKSummary').innerHTML=table(['学生','完成局数','答对／总题数','总正确率','累计答题用时（秒）'],x.byStudent.map(s=>[s.username,s.rounds,s.correct+'/'+s.total,fmt(s.accuracy)+'%',fmt(s.seconds)]));
   $('#f38PKQuestions').innerHTML=table(['题目','答对／作答次数','正确率','平均答题用时（秒）'],x.byQuestion.map(q=>[q.text,q.correct+'/'+q.total,fmt(q.accuracy)+'%',fmt(q.seconds/q.total)]));
   $('#f38PKMatches').innerHTML=rows.map(r=>'<details><summary>'+E(r.code+' · '+status[r.status]+' · '+new Date(r.created*1000).toLocaleString('zh-CN'))+'</summary>'+r.players.map(p=>'<h4>'+E(p.username)+' · '+(p.accuracy===null?'未完成':fmt(p.accuracy)+'%')+' · '+fmt(p.seconds)+'秒</h4>'+table(['题目','学生作答','正确答案','结果','用时（秒）'],p.answers.map(a=>[a.text,a.choice,a.answer,a.correct?'正确':'错误／超时',fmt(a.seconds)]))).join('')+'</details>').join('')||'<p>当前筛选没有PK记录。</p>';
   $('#f38PKMore').hidden=!x.hasMore;
  }catch(e){if($('#f38PKStatus'))$('#f38PKStatus').textContent='未能读取：'+e.message}finally{busy=false}
 }
 function teacher(){
  const on=teacherView();document.body.classList.toggle('f38-teacher',on);
  if(!on){$('#f40TeacherData')?.remove();$('#f38PKReport')?.remove();$('#f40Release')?.remove();return}
  if(!$('#f38PKReport')){
   const section=document.createElement('section');section.id='f38PKReport';section.className='f36-card';
   section.innerHTML='<h3>第二课 · PK答题记录</h3><div class="f36-row"><label>课堂轮次 <select id="f38PKSession"><option value="">当前课堂</option></select></label><label>学生 <select id="f38PKStudent"><option value="">全部学生</option></select></label><button type="button" id="f38PKLoad">查询 / 刷新</button></div><p id="f38PKStatus" role="status">点击查询读取真实对战记录。</p><h4>学生汇总</h4><div id="f38PKSummary"></div><details><summary>按具体题目查看正确率</summary><div id="f38PKQuestions"></div></details><h4>逐局、逐人、逐题记录</h4><div id="f38PKMatches"></div><button type="button" id="f38PKMore" hidden>加载后续对局</button>';
   $('#page-teacher').append(section);$('#f38PKLoad').onclick=()=>load();$('#f38PKMore').onclick=()=>load(true);$('#f38PKSession').onchange=()=>{$('#f38PKStudent').value='';load()};$('#f38PKStudent').onchange=()=>load();
  }
  const page=$('#page-teacher'),extras=['#f36Teacher','#f38PKReport','#f35Teacher','#tsb2TeacherPanel'].map(s=>$(s)).filter(Boolean);
  // The teacher renderer already refreshes on actual data updates. A DOM
  // mutation observer here fed every panel move back into another layout pass.
  const anchor=$('#tsbDispatchPanelV39')||$('#gateControls')?.closest('.teacher-v11-grid');
  if(anchor){
   let host=$('#f40TeacherData');if(!host){host=document.createElement('div');host.id='f40TeacherData'}
   if(anchor.nextElementSibling!==host)anchor.after(host);
   extras.forEach((e,i)=>{if(host.children[i]!==e)host.insertBefore(e,host.children[i]||null)});
  }
  let stamp=$('#f40Release');if(!stamp){stamp=document.createElement('p');stamp.id='f40Release';stamp.setAttribute('role','status');stamp.style.setProperty('color','#214f40','important');stamp.style.setProperty('-webkit-text-fill-color','#214f40','important');stamp.style.setProperty('opacity','1','important');stamp.textContent='第二课界面 R43 · 正在核对服务版本';($('#page-teacher .teacher-v11-hero')||page).append(stamp);fetch('/api/lesson2-fix43/health',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('服务未更新');return r.json()}).then(x=>{stamp.textContent=x.version==='43.0.0'?'第二课界面 R43 · 服务 R43':'第二课界面 R43 · 服务版本不一致，请检查部署'}).catch(()=>stamp.textContent='第二课界面 R43 · 服务未通过版本检查，请检查部署')}

 }
 function rail(){
  if(!active())return;
  const rail=$('.tsb2-drawer-rail');if(!rail)return;
  rail.setAttribute('aria-label','AI互动助手与资料库');rail.id='f37Tools';rail.dataset.fix38='true';
  if(!rail.__f38Observer){rail.__f38Observer=new MutationObserver(()=>{if(active())window.GeoMindUI38?.tick()});rail.__f38Observer.observe(rail,{childList:true,subtree:true})}
  for(const b of [...rail.children]){const a=b.dataset.tsb2Action;if(a==='open-ai'){if(b.textContent!=='AI互动助手')b.textContent='AI互动助手';b.setAttribute('aria-label','AI互动助手');b.disabled=!!window.GeoMindLesson2Fix38?.aiLocked();b.title=b.disabled?'PK期间暂时停用，结束游戏后恢复':''}else if(a==='open-resources'){if(b.textContent!=='资料库')b.textContent='资料库'}else b.remove()}
  const ai=rail.querySelector('[data-tsb2-action="open-ai"]');if(ai&&rail.firstElementChild!==ai)rail.prepend(ai);
  const bar=$('.tsb2-commandbar'),bottom=bar?.getBoundingClientRect().bottom||125;
  rail.style.setProperty('top',Math.max(140,bottom+12)+'px','important');
 }
 function headings(){
  if(!active())return;
  const titles=['重启1935年旧档案','追踪这条线的变化','从哪组线索继续追？','签发时空复核意见'];
  const notes={3:'选择最让你好奇的一组证据。寻找支持，也留意例外；有疑问时，让AI与你一起核查。'};
  for(let n=1;n<=4;n++){
   const h=$('#page-t1l2-stage'+n+' .tsb2-section-head h1');if(h&&h.textContent!==titles[n-1])h.textContent=titles[n-1];
   const p=$('#page-t1l2-stage'+n+' .tsb2-section-head p');if(p&&notes[n]&&p.textContent!==notes[n])p.textContent=notes[n];
  }
 }
 function audit(){return {version:'43.0.0',course:typeof currentLesson==='undefined'?null:currentLesson,tools:$$('#f37Tools button').map(b=>b.textContent),headings:[1,2,3,4].map(n=>{const e=$('#page-t1l2-stage'+n+' .tsb2-section-head h1');return e?{text:e.textContent,color:getComputedStyle(e).color}:null}),save:!!$('#geomindSaveStatusV22'),legacyControls:$$('[data-f36="control-stage"],[data-f36="control-game"]').length,aiLocked:!!window.GeoMindLesson2Fix38?.aiLocked()}}
 function tick(){if(teacherView())teacher();else{rail();headings()}}
 window.GeoMindLesson2Fix40={version:'43.0.0',audit};

 tick();setInterval(()=>{if(teacherView())teacher();else{rail();headings()}},1500);window.GeoMindUI38=window.GeoMindUI39={tick,loadPK:load};
})();
