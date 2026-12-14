/* CASE 001 · four-region decisions and the signed-telegram finale. */
(function(){
  'use strict';
  const DIRECTIONS=Object.freeze(['西北地区','西南地区','中部地区','两广地区']);
  const ALIASES=Object.freeze({西北:'西北地区',西南:'西南地区',中部:'中部地区',两广:'两广地区'});
  const NOTE='地理时空调查局 · 迁移路线故事';
  const REGIONS=Object.freeze([
    {name:'西北地区',strength:'空间辽阔，具有战略纵深',risk:'本次接收点经济基础薄弱，水粮与产业配套不足，难以承接大规模集中迁入。'},
    {name:'西南地区',strength:'四川盆地有周缘山地屏障、较好的水热条件与农业基础，人口较多',risk:'山地运输仍有难度；在本课条件下，承接与防护条件更均衡，是优先选择。'},
    {name:'中部地区',strength:'部分城市工业基础较好，水陆交通便利',risk:'交通干线同时可能成为敌军推进通道，一旦长江沿线运输节点被控制，安全和补给承压。'},
    {name:'两广地区',strength:'沿海商贸与港口经济较活跃',risk:'本次沿海接收点面临海上封锁、登陆风险，需要吸取上海遭受海上进攻的教训。'}
  ]);
  const ENDINGS=Object.freeze({"西南地区": {"code": "02", "title": "抵达西南，让希望重新生长", "badge": "安顿重建 · 积蓄力量", "route": ["转移西南", "安全抵达", "恢复生产与教学", "积蓄力量，迎来反攻"], "paragraphs": ["队伍沿选定的内迁路线进入西南，人员与重要设备陆续抵达接收地。山地屏障与较深的内陆位置，为安顿和重建争取了时间。", "工厂重新开工，学校恢复课堂。你们一边改善运输和生活条件，一边积蓄力量，为前线提供持续支持。", "艰难岁月中，每一次复工、每一堂课都让希望延续。队伍终于迎来反攻与胜利，最初的迁移决定留下了长久的回响。"], "encourage": "你的判断为重建争取了机会。愿你继续用地图寻找条件，用证据作出选择！"}, "西北地区": {"code": "01", "title": "调整方向，在西南续写希望", "badge": "发现限制 · 继续前行", "route": ["转移西北", "资源与供给不足", "转进西南", "重建与胜利"], "paragraphs": ["队伍向西北出发，希望借助远离沿海的空间获得安定。抵达后，接收点的水源、生活物资和运输能力难以同时满足大批人员与设备的需要。", "安置受阻后，队伍重新比较接收条件，决定转向西南。在新的接收地，生活逐渐安顿，工厂和学校重新运转。", "曾经的受阻成为再次出发的经验。你们保存了力量，支持前线，最终迎来反攻与胜利。"], "encourage": "发现条件不足后及时调整，同样需要判断力。带着新的证据，你仍能找到通向希望的路。"}, "中部地区": {"code": "03", "title": "穿过交通困局，保住重建的力量", "badge": "危局转进 · 希望未断", "route": ["转移中部", "交通节点失守", "转进西南", "重建与胜利"], "paragraphs": ["队伍向中部的交通节点集结，准备利用铁路和水运完成转移。战事推进使重要节点受到攻击，线路中断，原定接收方案难以维持。", "队伍调整运输安排，继续向西南转进。人员与设备分批抵达，在内陆接收地逐步恢复生产和教学。", "交通受阻没有终结重建的努力。保存下来的力量持续支援前线，最终迎来反攻与胜利。"], "encourage": "这次经历让交通优势与风险都变得具体。你可以把新的认识写进下一份更周全的方案。"}, "两广地区": {"code": "04", "title": "向内陆续行，把希望留下", "badge": "迎难转进 · 重新出发", "route": ["转移两广", "沿海防线失守", "转进西南", "重建与胜利"], "paragraphs": ["队伍选择两广沿海的接收点，希望利用港口与商贸条件安置人员。随后沿海防线失守，登陆进攻威胁接收地，原有的安置计划被迫中止。", "队伍再次向内陆转移，最终进入西南。新的接收条件帮助大家安顿生活，让设备重新运转、课堂重新响起读书声。", "海上的风浪没有带走希望。你们在重建中积蓄力量、支援前线，最终迎来反攻与胜利。"], "encourage": "一次受挫仍可以通向新的选择。继续观察、继续查证，你的下一次判断会更有力量。"}});
  function normalizeChoice(value){const v=String(value||'').trim();return DIRECTIONS.includes(v)?v:Object.hasOwn(ALIASES,v)?ALIASES[v]:''}
  function getEnding(value){return ENDINGS[normalizeChoice(value)]||null}
  function buildTelegram(report){return ['地理时空调查局 · 决策复电','建议迁往：'+normalizeChoice(report.choice),'',String(report.recommendation||''),'','调查员：'+String(report.investigator||'未署名')].join('\n')}
  function createReport(draft){
    const choice=normalizeChoice(draft.choice),recommendation=String(draft.recommendation||'').trim(),revision=String(draft.revision||'').trim();
    if(!choice)throw Error('请选择最终迁移方向。');
    if(!Array.isArray(draft.map)||!draft.map.length)throw Error('请先绘制并保存最终地图。');
    if(recommendation.length<20||revision.length<10)throw Error('请补全最终建议（至少20字）及与最初想法的比较和原因（至少10字）。');
    if(!Array.isArray(draft.evidence)||!draft.evidence.some(x=>['transport','rainfall','terrain'].includes(x)))throw Error('请在案卷三保存至少一条人口之外的地图证据。');
    return JSON.parse(JSON.stringify({...draft,caseId:'CASE-001',schemaVersion:'4.5',choice,recommendation,revision,uncertainty:'',initialChoice:normalizeChoice(draft.initialChoice)||String(draft.initialChoice||''),branchId:choice,branchVersion:'4.5',endingSnapshot:getEnding(choice),historyNote:NOTE}));
  }
  function signedRecord(current,report,createdAt){
    const next=JSON.parse(JSON.stringify(current)),signed=JSON.parse(JSON.stringify({...report,createdAt}));
    const previous=next.fields?.tsbFinalReport;
    if(previous&&!next.fields.tsbLegacyFinalReport){try{if(JSON.parse(previous).schemaVersion!=='3.7')next.fields.tsbLegacyFinalReport=previous}catch(_){next.fields.tsbLegacyFinalReport=previous}}
    const oldFinal=next.fields?.tsbFinalChoice;
    if(oldFinal&&!DIRECTIONS.includes(oldFinal)){let legacy={};try{legacy=JSON.parse(next.fields.tsbLegacyDirections||'{}')}catch(_){ }legacy.tsbFinalChoice??=oldFinal;next.fields.tsbLegacyDirections=JSON.stringify(legacy)}
    next.fields={...next.fields,tsbFinalReport:JSON.stringify(signed),tsbFinalChoice:signed.choice,tsbFinalRecommendation:signed.recommendation,tsbRevisionReason:signed.revision,tsbFinalUncertainty:signed.uncertainty,tsbFinalEvidence:JSON.stringify(signed.evidence||[]),tsbFinalRisks:JSON.stringify(signed.risks||[]),tsbEndingChoice:signed.choice,tsbEndingTitle:signed.endingSnapshot.title};
    next.completed=Array.isArray(next.completed)?next.completed:[];next.logs=Array.isArray(next.logs)?next.logs:[];
    if(!next.completed.includes(4)){next.completed.push(4);next.logs.push({time:createdAt,type:'tsb_case_stage_complete',stage:4})}
    next.logs.push({time:createdAt,type:'tsb_reply_confirmed',direction:signed.choice,branchVersion:signed.branchVersion});next.updatedAt=createdAt;
    return {record:next,report:signed};
  }
  const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state={dialog:null,phase:'closed',report:null,documentSpec:null,onConfirm:null,onClose:null,focus:null,raf:0,fire:0,timer:0,version:0,committing:false};
  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  function stop(){state.version++;cancelAnimationFrame(state.raf);cancelAnimationFrame(state.fire);clearTimeout(state.timer);state.raf=state.fire=state.timer=0}
  function mount(){
    if(state.dialog)return state.dialog;
    const el=document.createElement('dialog');el.id='tsb37Finale';el.className='tsb37-finale';el.setAttribute('aria-labelledby','tsb37Title');
    el.addEventListener('cancel',e=>{e.preventDefault();close()});
    el.addEventListener('click',e=>{const b=e.target.closest('[data-finale]');if(!b)return;const action=b.dataset.finale;if(action==='cancel'||action==='close')close();else if(action==='confirm')commit();else if(action==='skip')seal();else if(action==='ending')showEnding();else if(action==='letter')showLetter()});
    document.body.append(el);state.dialog=el;return el;
  }
  function open(){const el=mount();if(!el.open){state.focus=document.activeElement;if(el.showModal)el.showModal();else el.setAttribute('open','')}el.scrollTop=0}
  function close({restoreFocus=true,runCallback=true}={}){const callback=runCallback&&state.phase!=='confirm'?state.onClose:null;stop();state.phase='closed';state.onConfirm=null;state.report=null;state.documentSpec=null;state.onClose=null;if(state.dialog?.open){if(state.dialog.close)state.dialog.close();else state.dialog.removeAttribute('open')}if(restoreFocus&&state.focus?.isConnected)state.focus.focus();state.focus=null;callback?.()}
  function confirm(report,onConfirm,onClose){
    if(state.phase!=='closed')return false;
    if(!getEnding(report.choice))return false;
    state.documentSpec=null;state.report=JSON.parse(JSON.stringify(report));state.onConfirm=onConfirm;state.onClose=onClose;state.phase='confirm';state.committing=false;
    mount().innerHTML=`<section class="tsb37-confirm"><span class="tsb37-eyebrow">CASE 001 · 复电待发</span><h1 id="tsb37Title">是否确认提交复电？</h1><p>你的最终建议是 <strong>${esc(normalizeChoice(report.choice))}</strong>。确认后将保存这份复电，并查看这份方案的归档反馈。</p><blockquote>${esc(report.recommendation)}</blockquote><p class="tsb37-note">还想改一改？返回后，刚才写的内容都在。</p><div class="tsb37-actions"><button type="button" data-finale="cancel" class="tsb37-button secondary" autofocus>返回修改</button><button type="button" data-finale="confirm" class="tsb37-button">确认提交，发出复电 →</button></div><p class="tsb37-error" role="alert" hidden></p></section>`;
    open();$('[data-finale="cancel"]').focus();return true;
  }
  async function commit(){
    if(state.phase!=='confirm'||state.committing)return;
    const pendingReport=state.report;state.committing=true;const button=$('[data-finale="confirm"]');button.disabled=true;
    try{const result=await state.onConfirm?.(pendingReport);if(state.phase!=='confirm'||state.report!==pendingReport)return;if(result===false)throw Error('复电尚未保存，请返回检查后重试。');if(result&&typeof result==='object')state.report=JSON.parse(JSON.stringify(result));state.onConfirm=null;showLetter()}
    catch(error){if(state.phase!=='confirm'||state.report!==pendingReport)return;state.committing=false;button.disabled=false;const node=$('#tsb37Finale .tsb37-error');node.textContent=error.message||'提交未完成，请重试。';node.hidden=false}
  }
  function show(report,onClose){if(!getEnding(report?.choice))return false;close({restoreFocus:false});state.report=JSON.parse(JSON.stringify(report));state.onClose=onClose;mount();open();showLetter();return true}
  function showDocument(spec,onClose){
    if(!spec||typeof spec.text!=='string'||!spec.text.trim())return false;
    close({restoreFocus:false,runCallback:false});state.documentSpec=JSON.parse(JSON.stringify(spec));state.report={caseId:spec.caseId||'CASE 002'};state.onClose=onClose;mount();open();showLetter();return true;
  }
  function showLetter(){
    if(!state.report)return;stop();state.phase='letter';const doc=state.documentSpec,text=doc?doc.text:buildTelegram(state.report),caseId=doc?.caseId||'CASE 001',stamp=doc?.stamp||'复电收讫';
    state.dialog.innerHTML=`<section class="tsb37-letter-scene"><header class="tsb37-scene-head"><div><span class="tsb37-eyebrow">${esc(caseId)} · ${doc?'你的复核意见已签发':'你的复电已签发'}</span><h1 id="tsb37Title" tabindex="-1">${esc(doc?.heading||'字句落纸，案卷留名')}</h1></div><button type="button" class="tsb37-button secondary" data-finale="close">返回案卷</button></header><div class="tsb37-paper" id="tsb37Paper"><pre id="tsb37Typed" aria-hidden="true"></pre><div class="tsb37-sr" id="tsb37Readable"></div><div class="tsb37-seal" id="tsb37Seal" aria-label="地理时空调查局，${esc(stamp)}，归档完成"><span>地理时空调查局</span><b>${esc(stamp)}</b><small>${esc(caseId)} · 归档完成</small></div></div><footer class="tsb37-letter-footer"><p id="tsb37Status" role="status">${doc?'复核意见正在落纸……':'电文正在落纸……'}</p><div class="tsb37-actions"><button type="button" class="tsb37-button secondary" data-finale="skip">${doc?'立即显示完整文书':'立即显示完整复电'}</button><button type="button" class="tsb37-button tsb37-final-next" data-finale="${doc?'close':'ending'}" disabled>${esc(doc?.backLabel||'查看方案反馈 →')}</button></div></footer><canvas id="tsb37Fireworks" aria-hidden="true"></canvas></section>`;
    $('#tsb37Readable').textContent=text;state.dialog.scrollTop=0;$('#tsb37Title').focus();
    if(reduced()){seal();return}
    const chars=Array.from(text),duration=Math.min(doc?12000:4800,Math.max(2400,chars.length*24)),generation=state.version,start=performance.now();
    const frame=now=>{if(state.version!==generation||state.phase!=='letter')return;const fraction=Math.max(0,Math.min(1,(now-start-650)/duration));$('#tsb37Typed').textContent=chars.slice(0,Math.floor(chars.length*fraction)).join('');const paper=$('#tsb37Paper');paper.scrollTop=paper.scrollHeight;if(fraction<1)state.raf=requestAnimationFrame(frame);else seal()};state.raf=requestAnimationFrame(frame);
  }
  function seal(){
    if(state.phase!=='letter')return;stop();state.phase='sealed';$('#tsb37Typed').textContent=state.documentSpec?.text||buildTelegram(state.report);$('#tsb37Seal').classList.add('is-stamped');$('#tsb37Status').textContent=state.documentSpec?.status||'复电收讫，案卷留名。调查员，辛苦了！';$('[data-finale="skip"]').hidden=true;$('#tsb37Finale .tsb37-final-next').disabled=false;
    const paper=$('#tsb37Paper');paper.scrollTop=paper.scrollHeight;
    if(!reduced())fireworks();
  }
  function fireworks(){
    const canvas=$('#tsb37Fireworks'),ctx=canvas?.getContext('2d');if(!ctx)return;
    const w=window.innerWidth,h=window.innerHeight,dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
    const colors=['#ffdb79','#ff886d','#fef3cb','#9fdbc5'],particles=[];
    for(let burst=0;burst<7;burst++){const x=w*(.12+.76*Math.random()),y=h*(.12+.48*Math.random());for(let i=0;i<40;i++){const angle=Math.PI*2*i/40,speed=65+Math.random()*115;particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,delay:burst*.3,color:colors[(burst+i)%4]})}}
    const start=performance.now(),generation=state.version;const frame=now=>{if(state.version!==generation||state.phase!=='sealed')return;const time=(now-start)/1000;ctx.clearRect(0,0,w,h);for(const p of particles){const t=time-p.delay;if(t<0||t>1.65)continue;ctx.globalAlpha=Math.max(0,1-t/1.65);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x+p.vx*t,p.y+p.vy*t+50*t*t,2.2,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;if(time<4)state.fire=requestAnimationFrame(frame);else ctx.clearRect(0,0,w,h)};state.fire=requestAnimationFrame(frame);
  }
  function showEnding(){
    if(state.documentSpec)return;
    if(!state.report||!['sealed','ending'].includes(state.phase))return;stop();state.phase='ending';const ending=getEnding(state.report.choice)||state.report.endingSnapshot;
    state.dialog.innerHTML=`<section class="tsb37-ending"><header class="tsb37-scene-head"><div><span class="tsb37-eyebrow">CASE 001 · 路线 ${ending.code} / 04</span><p class="tsb37-note">路线故事 · ${esc(normalizeChoice(state.report.choice))}</p></div><span class="tsb37-complete">案卷完成</span></header><div class="tsb37-ending-copy"><span class="tsb37-badge">${esc(ending.badge)}</span><h1 id="tsb37Title" tabindex="-1">${esc(ending.title)}</h1><ol class="tsb37-route">${ending.route.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${ending.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}<blockquote class="tsb37-encouragement">${esc(ending.encourage)}</blockquote></div><details class="tsb37-review"><summary>展开四地复盘 · 各有条件，如何权衡？</summary><div class="tsb37-region-grid">${REGIONS.map(r=>`<article class="${normalizeChoice(state.report.choice)===r.name?'chosen':''}"><h2>${esc(r.name)}</h2><p><strong>可用条件：</strong>${esc(r.strength)}</p><p><strong>关键权衡：</strong>${esc(r.risk)}</p></article>`).join('')}</div><p class="tsb37-note">课堂可讨论在给定条件下优先考虑西南的理由，但地区名称本身不能保证方案可行。应把具体接收点、交通与生活生产条件说清楚。</p></details><footer class="tsb37-actions"><button type="button" class="tsb37-button secondary" data-finale="letter">重看我的复电</button><button type="button" class="tsb37-button" data-finale="close">回到已归档案卷 →</button></footer></section>`;
    state.dialog.scrollTop=0;$('#tsb37Title').focus();
  }
  window.TimeSpaceFinale=Object.freeze({DIRECTIONS,REGIONS,NOTE,normalizeChoice,getEnding,buildTelegram,createReport,signedRecord,confirm,show,showDocument,close,version:'3.8.0'});
})();
