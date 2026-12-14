/* Fourth lesson only. One durable outbox per account/tab; ACKs follow server COMMIT. */
(() => {
'use strict';
const KEY='专题二·第二课时', PREFIX='geomind:l4:r53:', $=id=>document.getElementById(id);
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const copy=x=>JSON.parse(JSON.stringify(x)), user=()=>typeof currentUser==='undefined'?'':currentUser;
const owner=()=>typeof data==='undefined'?null:data;
const student=()=>typeof currentRole!=='undefined'&&currentRole==='student'&&!!user();
const active=()=>student()&&Number(typeof currentLesson==='undefined'?0:currentLesson)===8&&$('courseHub')?.classList.contains('hidden');
const token=()=>window.GeoMindStudentToken44?.()||sessionStorage.getItem('geomind:student-token44')||'';
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tabId;try{tabId=sessionStorage.getItem(PREFIX+'tab')||uid();sessionStorage.setItem(PREFIX+'tab',tabId)}catch{tabId=uid()}
let current=null, dbPromise=null, teacherTimer=0,teacherSequence59=0;
window.addEventListener('geomind-cache-scope',()=>{if(dbPromise)dbPromise.then(v=>v.close()).catch(()=>{});dbPromise=null});
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=indexedDB.open(GeoMindLocal.db('lesson4-outbox'),1);q.onupgradeneeded=()=>q.result.createObjectStore('outbox',{keyPath:'key'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});return dbPromise}
async function storage(action,value){
 try{const d=await db();return await new Promise((resolve,reject)=>{const t=d.transaction('outbox',action==='getAll'?'readonly':'readwrite'),q=t.objectStore('outbox')[action](...(value===undefined?[]:[value]));let result;q.onsuccess=()=>{result=q.result};t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('本机保存被中断'))})}
 catch(e){if(action==='put'){GeoMindLocal.setItem(PREFIX+value.key,JSON.stringify(value));return}if(action==='getAll'){return GeoMindLocal.keys().filter(k=>k.startsWith(PREFIX)&&k!==PREFIX+'tab').map(k=>{try{return JSON.parse(GeoMindLocal.getItem(k))}catch{return null}}).filter(x=>x?.key)}throw e}
}
function extract(d){return{agricultureLesson2:d?.agricultureLesson2||{},case004:d?.investigationCasesV43?.['004']||{},lessonAI:d?.lessonAI?.[KEY]||{}}}
function apply(c,payload){if(current!==c||owner()!==c.owner)return;const p=copy(payload);c.owner.agricultureLesson2=p.agricultureLesson2;c.owner.investigationCasesV43??={};c.owner.investigationCasesV43['004']=p.case004;c.owner.lessonAI??={};c.owner.lessonAI[KEY]=p.lessonAI;window.GeoMindLesson4Maps53?.restore();window.GeoMindCasesV43?.refresh?.()}
function record(c){return{key:c.key,username:c.username,epoch:c.epoch,revision:c.revision,sequence:c.sequence,ackedSequence:c.ackedSequence||0,payload:copy(c.payload),dirty:c.dirty,pending:c.pending?copy(c.pending):null,updatedAt:new Date().toISOString(),ack:c.ack,hashes:c.hashes,images:c.images}}
function persist(c){const value=record(c);c.storageChain=(c.storageChain||Promise.resolve()).catch(()=>{}).then(()=>storage('put',value));return c.storageChain.then(()=>{c.localOK=true;if(current===c)render()},e=>{c.localOK=false;c.error='本机存储失败，请保持页面打开并立即导出作业';render();throw e})}
async function request(path,options={},timeout=12000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const t=options.teacher?'':token(),headers={...(options.body instanceof Blob?{}:{'Content-Type':'application/json'}),...(t?{'X-GeoMind-Student-Token':t}:{}),...(options.headers||{})};const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,headers,signal:controller.signal});let out;try{out=await r.json()}catch{throw Error('服务器响应不完整，请重试')}
 if(!r.ok){const e=Error(out.error?.message||out.error||'服务器暂不可用');e.status=r.status;e.details=out;throw e}return out;
 }catch(e){if(e.name==='AbortError')throw Error('请求超时，本机作业保留，稍后自动重试');throw e}finally{clearTimeout(timer)}
}
function setError(c,e){c.error=String(e.message||e);c.blocked=[400,401,403,413].includes(e.status)||e.status===409;if(e.status===409)c.conflict=e.details;render()}
function later(c){clearTimeout(c.retry);if(c.blocked||!c.dirty)return;c.retry=setTimeout(()=>flush(c),Math.min(30000,2000*2**Math.min(c.attempt++,4))+Math.random()*500)}
function payloadNow(c){if(c===current&&owner()===c.owner){window.GeoMindLesson4Maps53?.capture();window.GeoMindLesson4Flow54?.normalize(c.owner)}return copy(extract(c.owner))}
function stage(c=current){if(!c||current!==c||owner()!==c.owner||!student()||user()!==c.username)return Promise.resolve();
 c.payload=payloadNow(c);const raw=stable(c.payload);if(raw===c.raw)return c.storageChain||Promise.resolve();c.raw=raw;c.dirty=true;c.localOK=false;c.sequence++;c.firstDirty??=Date.now();c.error=c.blocked?c.error:'';render();
 const stored=persist(c);clearTimeout(c.timer);c.timer=setTimeout(()=>flush(c),Math.max(0,Math.min(650,2500-(Date.now()-c.firstDirty))));return stored.catch(()=>{});
}
async function refresh(c,initial=null){
 const out=initial||await request('/api/lesson4/state',{},8000);if(current!==c||owner()!==c.owner)return false;
 if(out.epoch!==c.epoch)throw Object.assign(Error('账号版本已变化，请导出本机作业后联系教师'),{status:409,details:{code:'epoch_changed'}});
 c.delta57=out.delta57===true;c.gzip57=out.gzip57===true;if(c.revision===null||c.revision===out.revision)c.basePayload57=copy(out.payload);c.confirmedPayload=out.payload;c.hashes=out.drawing_hashes;c.images=out.images||{};
 if(c.revision===null){
  if(c.dirty&&out.revision>0&&stable(c.payload)!==stable(out.payload))throw Object.assign(Error('发现服务器与本机有不同作业，请处理版本差异'),{status:409,details:{...out,code:'revision_conflict'}});
  c.revision=out.revision;
 }
 if(!c.dirty&&!c.pending){c.revision=out.revision;c.payload=out.payload;c.raw=stable(out.payload);c.ack=out.updated_at;apply(c,out.payload)}
 c.ready=true;await persist(c);render();return true;
}
// R57: one revision-checked delta; unchanged maps/history never cross the wire again.
function delta57(before,after,path=[],ops=[]){
 if(before===after)return ops;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(object(before)&&object(after)){
  for(const k of Object.keys(before))if(!Object.prototype.hasOwnProperty.call(after,k))ops.push({path:[...path,k],remove:true});
  for(const k of Object.keys(after)){if(!Object.prototype.hasOwnProperty.call(before,k))ops.push({path:[...path,k],value:after[k]});else delta57(before[k],after[k],[...path,k],ops)}
 }else if(JSON.stringify(before)!==JSON.stringify(after))ops.push({path,value:after});
 return ops;
}
function wire57(c,job){
 if(job.wire57)return job.wire57;
 const full={operation_id:job.operation_id,base_revision:job.base_revision,client_sequence:job.client_sequence,epoch:job.epoch,payload:job.payload};
 let method='PUT',body=JSON.stringify(full);
 if(c.delta57&&c.basePayload57&&job.base_revision===c.revision){
  const patch={operation_id:job.operation_id,base_revision:job.base_revision,epoch:job.epoch,changes:delta57(c.basePayload57,job.payload)};
  const raw=JSON.stringify(patch);if(raw.length<body.length*.85&&patch.changes.length<=2000){method='PATCH';body=raw}
 }
 return job.wire57={method,body};
}
async function transport57(wire,enabled){
 if(!enabled||wire.body.length<16384||typeof CompressionStream==='undefined')return{options:wire,bytes:new Blob([wire.body]).size};
 try{const packed=await new Response(new Blob([wire.body]).stream().pipeThrough(new CompressionStream('gzip'))).blob();if(packed.size<wire.body.length*.9)return{options:{method:wire.method,body:packed,headers:{'Content-Type':'application/json','Content-Encoding':'gzip'}},bytes:packed.size}}catch{}
 return{options:wire,bytes:new Blob([wire.body]).size};
}
function flush(c=current){
 if(!c||current!==c||user()!==c.username||!student()||owner()!==c.owner)return Promise.resolve(false);
 if(c.busy)return c.busy;if(c.blocked)return Promise.resolve(false);clearTimeout(c.timer);clearTimeout(c.retry);
 c.busy=Promise.resolve().then(async()=>{try{
  if(!c.ready&&!await refresh(c))return false;
  while(c.dirty||c.pending){
   if(current!==c||owner()!==c.owner||user()!==c.username)return false;
   if(!c.pending){c.pending={operation_id:uid(),base_revision:c.revision,client_sequence:c.sequence,payload:copy(c.payload),epoch:c.epoch};wire57(c,c.pending);await persist(c).catch(()=>{})}
   const job=c.pending,wire=wire57(c,job);c.sending=true;c.error='';render();
   const started=performance.now(),transport=await transport57(wire,c.gzip57);const result=await request('/api/lesson4/state',transport.options);
   c.lastTransfer57={method:wire.method,bytes:transport.bytes,ms:Math.round(performance.now()-started),serverMs:result.server_ms57};
   if(current!==c||owner()!==c.owner)return false;
   if(!result.ok||result.operation_id!==job.operation_id||!Number.isInteger(result.revision))throw Error('服务器尚未确认写入，请重试');
   c.revision=result.revision;c.ack=result.updated_at;c.hashes=result.drawing_hashes||c.hashes;c.ackPayload=job.payload;c.basePayload57=job.payload;c.confirmedPayload=job.payload;c.ackedSequence=Math.max(c.ackedSequence||0,job.client_sequence||0);c.pending=null;settleSubmits(c,true);window.dispatchEvent(new Event('geomind-l4-ack57'));window.GeoMindLesson4Maps53?.progress();c.error='';c.attempt=0;
   c.dirty=stable(c.payload)!==stable(job.payload);if(!c.dirty)c.firstDirty=null;
   await persist(c).catch(()=>{});window.GeoMindLesson4Maps53?.progress();render();
  }
  scheduleImages(c);return true;
 }catch(e){setError(c,e);settleSubmits(c,false);later(c);return false}finally{c.sending=false;c.busy=null;render()}});return c.busy;
}
function captureLegacy(username){try{const meta=JSON.parse(GeoMindLocal.getItem('geomindPendingSaveV22:'+username)||'null'),snapshot=JSON.parse(GeoMindLocal.getItem('geomindStudentV3:'+username)||'null');return meta&&snapshot?{meta,snapshot}:null}catch{return null}}
async function attach(login,legacy){
 if(current){clearTimeout(current.timer);clearTimeout(current.retry);clearTimeout(current.imageTimer)}
 const d=owner(),username=login.username,epoch=login.account_epoch33||'';
 const c={username,epoch,key:username+':'+tabId,owner:d,payload:copy(extract(d)),revision:null,raw:'',sequence:0,dirty:false,pending:null,localOK:false,ready:false,attempt:0,images:{},hashes:{},ack:'',error:'',storageChain:Promise.resolve()};current=c;
 let saved=[];try{saved=(await storage('getAll')).filter(x=>x.username===username)}catch(e){c.error='无法读取本机作业，请保持页面打开'}
 const matching=saved.filter(x=>x.epoch===epoch&&!x.key.includes(':recovery-')&&!x.key.includes(':legacy-')),own=matching.find(x=>x.key===c.key),pending=matching.filter(x=>x.dirty||x.pending).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),chosen=(own?.dirty||own?.pending)?own:pending[0]||own;
 if(chosen){c.sequence=Math.max(chosen.sequence||0,chosen.pending?.client_sequence||0);c.ackedSequence=chosen.ackedSequence||0;c.revision=chosen.revision;c.payload=chosen.payload;c.dirty=!!chosen.dirty;c.pending=chosen.pending;c.ack=chosen.ack||'';c.images=chosen.images||{};c.hashes=chosen.hashes||{};apply(c,c.payload)}
 else if(legacy?.snapshot?.agricultureLesson2){
  const recovered=copy(extract(legacy.snapshot));
  if(!legacy.meta.accountEpoch33||legacy.meta.accountEpoch33===epoch){c.payload=recovered;c.dirty=true;apply(c,recovered)}
  else{await storage('put',{key:username+':legacy-'+uid(),username,epoch:legacy.meta.accountEpoch33,payload:recovered,dirty:true,updatedAt:new Date().toISOString()});c.warning='保留了一份旧账号版本的本机作业，可导出恢复；未自动覆盖当前作业'}
 }
 c.raw=stable(c.payload);await persist(c).catch(()=>{});
 try{await refresh(c,login.lesson4_state55)}catch(e){setError(c,e)}
 if(c.dirty&&!c.blocked)setTimeout(()=>flush(c),150);else if(c.ready)scheduleImages(c);
 render();return c;
}
function scheduleImages(c){}
async function uploadImages(){return true}
function settleSubmits(c,ok){for(const w of c.submitWaiters||[]){if(!ok||(c.ackedSequence||0)>=w.sequence){clearTimeout(w.timer);w.resolve(ok);c.submitWaiters.delete(w)}}}
async function submit(){if(!student())return true;await stage();const c=current;if(!c)return false;if(!c.dirty&&!c.pending)return true;if(c.blocked)return false;
 const sequence=c.sequence;const result=new Promise(resolve=>{c.submitWaiters??=new Set();const w={sequence,resolve};w.timer=setTimeout(()=>{c.submitWaiters.delete(w);resolve(false)},30000);c.submitWaiters.add(w)});
 flush(c).then(ok=>{if(!ok)settleSubmits(c,false)});return result;
}
async function retry(){const c=current;if(!c)return;if(c.conflict)return render();c.blocked=false;c.error='';c.attempt=0;await stage(c);await flush(c);await uploadImages(c)}
function download(value,name,type='application/json'){const blob=value instanceof Blob?value:new Blob([JSON.stringify(value,null,2)],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=window.GeoMindExportName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
async function exportWork(){if(current)await stage();const records=await storage('getAll').catch(()=>[]);download({format:'GeoMind-L4-R53',exportedAt:new Date().toISOString(),username:user(),current:current?record(current):null,recoveries:records.filter(x=>x.username===user())},'第四课时作业-'+user()+'.json')}
async function downloadMap(slot){try{if(current)await stage();const blob=await window.GeoMindLesson4Maps53.renderImage(current?.payload||extract(owner()),slot);download(blob,'第四课时-'+(slot==='initial'?'初划地图':'四条分界线')+'.png')}catch(e){window.toast?.('图片生成失败：'+e.message+'；可先导出本机作业')}}
async function resolveConflict(useLocal){const c=current;if(!c?.conflict||c.conflict.code!=='revision_conflict')return;
 const remote=c.conflict;await storage('put',{...record(c),key:c.username+':recovery-'+uid(),dirty:true});
 if(useLocal&&!confirm('将当前本机内容作为新版本提交？服务器原版本仍保留在修订历史中。'))return;
 c.pending=null;c.basePayload57=copy(remote.payload);c.revision=remote.revision;c.ready=true;c.blocked=false;c.conflict=null;c.error='';
 if(useLocal){c.dirty=true;await persist(c);await flush(c)}else{c.payload=remote.payload;c.raw=stable(c.payload);c.dirty=false;c.ack=remote.updated_at;c.hashes=remote.drawing_hashes;c.images=remote.images||{};c.ackPayload=null;c.confirmedPayload=c.payload;apply(c,c.payload);await persist(c);scheduleImages(c)}render();
}
async function importWork(file){if(!file||!current)return;try{const parsed=JSON.parse(await file.text()),p=parsed.current?.payload||parsed.payload;
 if(parsed.username&&parsed.username!==user())throw Error('文件属于其他账号，请登录对应账号再导入');
 if(!p||typeof p.agricultureLesson2!=='object'||!p.case004||!p.lessonAI)throw Error('不是第四课时作业导出文件');
 if(!confirm('导入内容将成为本机当前草稿；当前内容会先保留一份恢复副本。'))return;
 const c=current;await storage('put',{...record(c),key:c.username+':recovery-'+uid()});apply(c,p);await stage(c);await flush(c);
 }catch(e){window.toast?.('导入失败：'+e.message)}}
function render(){
 mount();const c=current,bar=$('l4Sync53');bar.hidden=!active();if(!c)return;
 const text=c.blocked?'本机已保存 · 上传未完成':c.sending?'本机已保存 · 正在上传':c.dirty?(c.localOK?'本机已保存，待上传':'本机保存中…'):c.ack?'本机已保存 · 服务器已保存':'正在读取第四课时记录';
 $('l4Text53').textContent=text;$('l4Error53').textContent=c.error||c.warning||'';
 $('l4Images53').textContent='';
 $('l4Conflict53').hidden=!c.conflict;$('l4UseLocal53').hidden=c.conflict?.code!=='revision_conflict';$('l4UseServer53').hidden=c.conflict?.code!=='revision_conflict';
 $('l4Retry53').disabled=!!c.busy;$('l4Retry53').textContent=c.busy?'上传中…':'立即重试';
}
function mount(){if($('l4Sync53'))return;
 const style=document.createElement('style');style.textContent=`#l4Sync53{position:fixed;left:12px;bottom:88px;z-index:26010;max-width:min(430px,calc(100vw - 24px));padding:10px 14px;background:#fff8e7;color:#183f34;border:1px solid #a58b53;border-radius:10px;box-shadow:0 4px 20px #0002;font:14px/1.45 system-ui}#l4Sync53[hidden],#l4Teacher53[hidden]{display:none!important}#l4Sync53 small{display:block}#l4Sync53 button,#l4Teacher53 button,#l4TeacherOpen53{font:inherit;border:1px solid #b7a581;border-radius:6px;padding:5px 9px;margin:4px 4px 0 0;background:#fff;color:#173f34;cursor:pointer}#l4Error53{color:#9a361b}#l4Teacher53{position:fixed;inset:18px;z-index:27000;background:#fffaf0;color:#24382d;border:2px solid #947a45;border-radius:12px;overflow:auto;padding:20px;font:16px/1.5 system-ui}#l4Teacher53 header{display:flex;gap:15px;align-items:center;justify-content:space-between;position:sticky;top:-20px;background:#fffaf0;padding:10px;z-index:2}#l4Teacher53 table{width:100%;border-collapse:collapse}#l4Teacher53 th,#l4Teacher53 td{padding:10px;border-bottom:1px solid #d9cdae;text-align:left}#l4Teacher53 img{max-width:100%;display:block}#l4Teacher53 pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}body.agri2-v100-active #geomindSaveStatusV22{display:none!important}body.agri2-v100-active .content{padding-bottom:150px!important}`;document.head.append(style);
 document.body.insertAdjacentHTML('beforeend',`<aside id="l4Sync53" hidden><b id="l4Text53" role="status" aria-live="polite"></b><small id="l4Error53"></small><small id="l4Images53"></small><button id="l4ToolsToggle53" type="button">详情 ▾</button><div id="l4Tools53" hidden><button id="l4Retry53">立即重试</button><button id="l4Export53">导出本机作业</button><button id="l4Import53">导入作业</button><button id="l4MapInitial53">下载初划图</button><button id="l4MapLines53">下载分界线图</button></div><div id="l4Conflict53" hidden><small>本机内容已保留，请先导出，再选择要继续使用的版本。</small><button id="l4UseLocal53">提交本机版本</button><button id="l4UseServer53">使用服务器版本</button></div><input type="file" accept=".json" id="l4File53" hidden></aside><section id="l4Teacher53" hidden role="dialog" aria-label="第四课时作业"><header><b>第四课时 · 作业与地图</b><div><button id="l4TeacherRefresh53">刷新名单</button><button id="l4TeacherClose53">关闭</button></div></header><div id="l4TeacherBody53"></div></section>`);
 $('l4ToolsToggle53').onclick=()=>{$('l4Tools53').hidden=!$('l4Tools53').hidden};$('l4Retry53').onclick=retry;$('l4Export53').onclick=()=>exportWork().catch(e=>window.toast?.(e.message));$('l4Import53').onclick=()=>$('l4File53').click();$('l4File53').onchange=e=>{importWork(e.target.files[0]);e.target.value=''};$('l4MapInitial53').onclick=()=>downloadMap('initial');$('l4MapLines53').onclick=()=>downloadMap('lines');$('l4UseLocal53').onclick=()=>resolveConflict(true).catch(e=>window.toast?.(e.message));$('l4UseServer53').onclick=()=>resolveConflict(false).catch(e=>window.toast?.(e.message));$('l4TeacherClose53').onclick=()=>{teacherSequence59++;$('l4Teacher53').hidden=true;window.GeoMindMapExport54?.clearPreviews();clearTimeout(teacherTimer)};$('l4TeacherRefresh53').onclick=teacherList;
}
function teacherButton(){const host=$('page-teacher');if(!host||$('l4TeacherOpen53'))return;const b=document.createElement('button');b.id='l4TeacherOpen53';b.textContent='第四课时作业与地图';b.onclick=()=>{$('l4Teacher53').hidden=false;teacherList()};host.prepend(b)}
async function teacherList(){const sequence=++teacherSequence59;window.GeoMindMapExport54?.clearPreviews();clearTimeout(teacherTimer);const host=$('l4TeacherBody53');if(!host.querySelector('table'))host.textContent='正在读取第四课时摘要…';try{const out=await request('/api/lesson4/teacher/summary',{teacher:true});if(sequence!==teacherSequence59||typeof currentRole==='undefined'||currentRole!=='teacher')return;
 host.innerHTML='<p>草稿与正式提交均可查看，地图由底图和笔画还原。</p><button data-course-export-action onclick="GeoMindMapExport54.exportCourse()">导出全班作业 ZIP</button><p data-course-export-copy role="status"></p><table><thead><tr><th>学生</th><th>服务器完成记录</th><th>地图</th><th>最后保存</th><th>查看</th></tr></thead><tbody>'+out.students.map(s=>`<tr><td>${esc(s.username)}</td><td>${s.revision?esc(s.completed.length+' / 4')+(s.has_draft?' · 有草稿':''):'旧档案待查看'}</td><td>初划 ${s.initial_items} 项 / 分界线 ${s.line_groups} 组</td><td>${esc(s.updated_at?new Date(s.updated_at).toLocaleString('zh-CN'):'—')}</td><td><button data-l4-student="${esc(s.username)}">打开作业</button></td></tr>`).join('')+'</tbody></table>';host.querySelectorAll('[data-l4-student]').forEach(b=>b.onclick=()=>teacherDetail(b.dataset.l4Student));
 if(!$('l4Teacher53').hidden)teacherTimer=setTimeout(teacherList,5000);
 }catch(e){if(sequence===teacherSequence59&&!$('l4Teacher53').hidden)host.textContent='读取失败：'+e.message}}
async function teacherDetail(username){const sequence=++teacherSequence59;clearTimeout(teacherTimer);const host=$('l4TeacherBody53');host.textContent='正在读取该学生作业…';try{const out=await request('/api/lesson4/teacher/student/'+encodeURIComponent(username),{teacher:true});if(sequence!==teacherSequence59||$('l4Teacher53').hidden)return;const p=out.payload,d=p.agricultureLesson2,f=d.fields||{},draft=d.drafts?.values||{};
 const labels={ag2Observation:'作物空间差异',ag2InitialReason:'初划理由',ag2UncertainBoundary:'不确定边界',ag2S3Q2:'叠图判断②',ag2S3Q3:'叠图判断③',ag2S3Q4:'叠图判断④',ag2S3Q5:'叠图判断⑤',ag2PopulationRelation52:'人口密度与农业区划的关联',ag2PopulationCause52:'关联原因'};
 const groupLabels={phenomenon:'两侧现象',factor:'主导因素',natural:'自然界线',overlap:'对应关系',types:'证据类型',conclusion:'解释',ag2GroupPhenomenon:'两侧现象',ag2GroupFactor:'主导因素',ag2GroupNatural:'自然界线',ag2GroupOverlap:'对应关系',ag2GroupConclusion:'解释'};
 const groups=(values,draftMode=false)=>Object.entries(values||{}).map(([g,item])=>{const v=draftMode?item.values||{}:item;const lines=Object.entries(groupLabels).filter(([k])=>v[k]&&(Array.isArray(v[k])?v[k].length:String(v[k]).trim())).map(([k,label])=>label+'：'+(Array.isArray(v[k])?v[k].join('、'):v[k]));return lines.length?g+g+'线\n'+lines.join('\n'):''}).filter(Boolean).join('\n\n');
 const answers={'作物空间差异':f.cropObservation,'初划理由':f.initialReason,'不确定边界':f.uncertainBoundary,'四线阅读回答':Object.entries(d.readingAnswers||{}).map(([g,a])=>{const v=a.filter(x=>String(x).trim());return v.length?g+g+'线：\n'+v.join('\n'):''}).filter(Boolean).join('\n\n'),'四线证据':groups(d.groupEvidence),'四线草稿':groups(d.groupDrafts,true),'叠图判断':[2,3,4,5].filter(n=>f['overlayQ'+n]).map(n=>'问题'+n+'：'+f['overlayQ'+n]).join('\n\n'),'人口关联':f.populationRelation52?['关联：'+(f.populationRelation52.relation||''),'原因：'+(f.populationRelation52.cause||'')].join('\n'):'','想法与疑问':p.case004?.report?.reflection||p.case004?.draft?.reflection};
 host.innerHTML=`<button id="l4TeacherBack59">← 返回名单</button><h2>${esc(username)}</h2><p>服务器版本 ${out.revision} · ${esc(out.updated_at?new Date(out.updated_at).toLocaleString('zh-CN'):'尚无独立提交')}</p><button id="l4TeacherDownload53">下载作业数据</button><button id="l4JumpAnswers53">查看文字答案</button><h3>作图成果</h3><div id="l4TeacherMaps53"></div><h3 id="l4Answers53">正式答案</h3>`+Object.entries(answers).filter(([,v])=>v&&String(v).trim()).map(([k,v])=>`<b>${esc(k)}</b><pre>${esc(v)}</pre>`).join('')+'<h3>未正式提交的输入草稿</h3>'+Object.entries(draft).filter(([,v])=>v).map(([k,v])=>`<b>${esc(labels[k]||'其他草稿')}</b><pre>${esc(v)}</pre>`).join('');
 $('l4TeacherBack59').onclick=teacherList;$('l4JumpAnswers53').onclick=()=>$('l4Answers53').scrollIntoView({block:'start'});
 $('l4TeacherDownload53').onclick=()=>download({format:'GeoMind-L4-R53',username,payload:p,revision:out.revision},'第四课时-'+username+'.json');
 await window.GeoMindMapExport54.showLesson4(out,$('l4TeacherMaps53'));
 }catch(e){if(sequence===teacherSequence59&&!$('l4Teacher53').hidden)host.textContent='读取失败：'+e.message}}
window.GeoMindLesson4Sync53={teacherDetail,teacherList,confirmedCompleted:()=>current?.confirmedPayload?.agricultureLesson2?.completed||[],active,stage,flush,submit,attach,captureLegacy,retry,exportWork,uploadImages,downloadMap,request,getContext:()=>current,delta57};
let inputTimer57=0;function inputStage57(){clearTimeout(inputTimer57);inputTimer57=setTimeout(()=>stage(),100)}
function init(){mount();teacherButton();document.addEventListener('input',e=>{if(active()&&e.target.closest('.ag2-page,#case43Seal-004,#ag2AIPanel51'))inputStage57()});document.addEventListener('change',e=>{if(active()&&e.target.closest('.ag2-page'))inputStage57()});
 window.addEventListener('online',()=>{if(current&&!current.conflict){current.blocked=false;flush();uploadImages()}});
 document.addEventListener('visibilitychange',()=>{if(student()&&current){if(document.visibilityState==='hidden')stage().then(()=>flush());else if(!current.conflict){flush();uploadImages()}}});
 window.addEventListener('pagehide',()=>{if(student()&&current)stage()});
 const obs=new MutationObserver(()=>{render();teacherButton();if(typeof currentRole!=='undefined'&&currentRole!=='teacher'){teacherSequence59++;$('l4Teacher53').hidden=true;window.GeoMindMapExport54?.clearPreviews();clearTimeout(teacherTimer)}});for(const el of [document.body,$('platform'),$('courseHub')])if(el)obs.observe(el,{attributes:true,attributeFilter:['class']});
 document.addEventListener('fullscreenchange',()=>{const parent=document.fullscreenElement||document.body;parent.append($('l4Sync53'))});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
