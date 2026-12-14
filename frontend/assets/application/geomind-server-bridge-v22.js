(function(){
'use strict';
const ACCOUNT_KEY='geomindAccountsV3',STUDENT_PREFIX='geomindStudentV3:',PENDING_PREFIX='geomindPendingSaveV22:';
let loginRestoring55=false;
let serverStudents=[],saveTimer=0,retryTimer=0,saveChain=Promise.resolve(),generation=0,installed=false,authLost=false,localSequence=0,lastNotice='';
const byId=id=>document.getElementById(id),clone=value=>JSON.parse(JSON.stringify(value));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let routeSerial=0;
function ensureRouteTransition(){
 let style=byId('geomindRouteTransitionStyleV23');
 if(!style){
  style=document.createElement('style');style.id='geomindRouteTransitionStyleV23';style.textContent=`
html.geomind-route-lock-v23,html.geomind-route-lock-v23 body{overflow:hidden!important}
#geomindRouteMaskV23{display:none;position:fixed;inset:0;z-index:2147483646;background:#071f20;color:#f5e4b3;align-items:center;justify-content:center;pointer-events:all;font-family:"Microsoft YaHei",sans-serif}
html.geomind-route-lock-v23 #geomindRouteMaskV23{display:flex!important;visibility:visible!important;opacity:1!important}
#geomindRouteMaskV23 .route-v23-card{display:flex;flex-direction:column;align-items:center;gap:15px;padding:30px 36px;text-align:center}
#geomindRouteMaskV23 .route-v23-mark{width:52px;height:52px;border:1px solid #b99951;border-radius:50%;display:grid;place-items:center;font:700 27px Georgia,serif;box-shadow:0 0 0 7px rgba(185,153,81,.10)}
#geomindRouteMaskV23 .route-v23-title{font:700 22px/1.5 "KaiTi","STKaiti",serif;letter-spacing:.08em}
#geomindRouteMaskV23 .route-v23-note{font-size:13px;color:#bfcdbf;letter-spacing:.04em}
#geomindRouteMaskV23 .route-v23-line{width:150px;height:2px;overflow:hidden;background:rgba(185,153,81,.22)}
#geomindRouteMaskV23 .route-v23-line::after{content:"";display:block;width:46%;height:100%;background:#d3b563;animation:geomind-route-line-v23 .85s ease-in-out infinite alternate}
@keyframes geomind-route-line-v23{from{transform:translateX(-15%)}to{transform:translateX(145%)}}
@media(prefers-reduced-motion:reduce){#geomindRouteMaskV23 .route-v23-line::after{animation:none;width:100%}}
  `;document.head.appendChild(style);
 }
 let mask=byId('geomindRouteMaskV23');
 if(!mask){
  mask=document.createElement('div');mask.id='geomindRouteMaskV23';mask.setAttribute('role','status');mask.setAttribute('aria-live','polite');mask.setAttribute('aria-busy','true');
  mask.innerHTML='<div class="route-v23-card"><div class="route-v23-mark" aria-hidden="true">⌖</div><div class="route-v23-title">正在切换调查席位</div><div class="route-v23-line" aria-hidden="true"></div><div class="route-v23-note">地理时空调查局</div></div>';
  document.body.appendChild(mask);
 }
 return mask;
}
function beginRouteTransition(message){
 const token=++routeSerial,mask=ensureRouteTransition(),title=mask.querySelector('.route-v23-title');if(title)title.textContent=message||'正在切换调查席位';
 document.documentElement.classList.add('geomind-route-lock-v23');document.body.setAttribute('aria-busy','true');return token;
}
async function endRouteTransition(token,settle=180){
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(settle)await delay(settle);
 if(token!==routeSerial)return;document.documentElement.classList.remove('geomind-route-lock-v23');document.body.removeAttribute('aria-busy');
}
function cleanupRouteState(target){
 try{window.TimeSpaceFinale?.close?.({restoreFocus:false,runCallback:false})}catch(_){ }
 try{window.TimeSpaceBureau?.exit?.()}catch(_){ }
 try{window.Topic1Lesson2UI?.exit?.()}catch(_){ }
 try{window.GeoMindFloatingAIV45?.close?.()}catch(_){ }
 document.body.classList.remove('tsb-historical-mode','tsb2-modern-mode','tsb-allcases-mode','huaihe2-v82-active','defense-active','agri2-v100-active','geomind-presentation','geomind-login-transition-v11','tsb-teacher-role');
 ['tsbRoleModal','tsbEvidenceViewer','tsb2CompareViewer','studentAnswerModal'].forEach(id=>byId(id)?.classList.add('hidden'));
 const platform=byId('platform'),hub=byId('courseHub'),login=byId('loginScreen');
 if(target==='login'){
  platform?.classList.add('hidden');hub?.classList.add('hidden');document.querySelectorAll('#platform .page').forEach(page=>page.classList.add('hidden'));login?.classList.remove('hidden');
 }else{
  login?.classList.add('hidden');platform?.classList.remove('hidden');hub?.classList.add('hidden');document.querySelectorAll('#platform .page').forEach(page=>page.classList.add('hidden'));
 }
}
function enforceStudentLanding(){
 cleanupRouteState('platform');byId('courseHub')?.classList.remove('hidden');document.querySelectorAll('#platform .page').forEach(page=>page.classList.add('hidden'));byId('courseReturnBtn')?.classList.add('hidden');
 try{window.renderCourseHubV48?.()}catch(_){ }
}
function enforceTeacherLanding(){
 cleanupRouteState('platform');byId('page-teacher')?.classList.remove('hidden');document.body.classList.add('tsb-teacher-role');
 try{window.installTeacherQuickbarV11?.()}catch(_){ }
 try{window.renderTeacher?.()}catch(_){ }
 try{window.GeoMindTeacherShellV41?.sync?.()}catch(_){ }
}
async function api(path,options={}){
 const ctrl=new AbortController(),external=options.signal,abort=()=>ctrl.abort(),timer=setTimeout(abort,12000);
 if(external?.aborted)ctrl.abort();else external?.addEventListener('abort',abort,{once:true});
 try{const response=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,signal:ctrl.signal,headers:{'Content-Type':'application/json',...((path==='/api/state'||path==='/api/auth/session')&&window.GeoMindStudentToken44?.()?{'X-GeoMind-Student-Token':window.GeoMindStudentToken44()}:{}),...(options.headers||{})}});
 let out={};try{out=await response.json()}catch(_){throw new Error('服务器响应不完整，请重试')}
 if(!response.ok){const error=new Error(out.error?.message||out.error||out.message||('服务器返回 '+response.status));error.details=out;error.status=response.status;throw error}return out;
 }catch(error){if(error.name==='AbortError')throw new Error('请求超时，未上传内容保留在本机');throw error}
 finally{clearTimeout(timer);external?.removeEventListener('abort',abort)}
}
function initialState(username){const value=typeof cloneDefaultData==='function'?cloneDefaultData():{fields:{},completed:[],logs:[],aiHistory:[],xp:0,chatCount:0};value.name=username;return value}
function ensureSaveStatus(){
 let node=byId('geomindSaveStatusV22');if(node)return node;
 node=document.createElement('div');node.id='geomindSaveStatusV22';node.hidden=true;node.setAttribute('role','status');node.setAttribute('aria-live','polite');
 Object.assign(node.style,{position:'fixed',left:'18px',bottom:'76px',zIndex:'26000',padding:'9px 14px',borderRadius:'999px',fontSize:'14px',fontWeight:'700',boxShadow:'0 7px 24px rgba(0,0,0,.25)',transition:'opacity .2s',pointerEvents:'none'});
 document.body.appendChild(node);return node;
}
function setSaveStatus(kind,text){
 const node=ensureSaveStatus(),visible=typeof currentRole!=='undefined'&&currentRole==='student'&&!!currentUser;
 node.hidden=!visible;if(!visible)return;
 node.dataset.state=kind;
 if (kind!=='waiting') {
   node.removeAttribute('tabindex');
   node.setAttribute('role','status');
   node.onclick=node.onkeydown=null;
   node.style.pointerEvents='none';
 }
 node.textContent=text;const palette={local:['#fff4cf','#6f4b00','#b68b32'],saving:['#e8f4ff','#174d76','#6da8d3'],synced:['#e4f7ee','#176847','#68ad8f'],waiting:['#fff1d7','#7a4a00','#c99537'],auth:['#ffe5e5','#8b2424','#ce6666'],error:['#ffe5e5','#8b2424','#ce6666']}[kind]||['#f2f2f2','#333','#999'];
 node.style.background=palette[0];node.style.color=palette[1];node.style.border='1px solid '+palette[2];
}
function noticeOnce(key,message){if(lastNotice===key)return;lastNotice=key;window.toast?.(message)}
function rememberStudent(value,persistLocal=true,serialized52=null){
 if(!value?.name)return false;let stored=true;
 if(persistLocal){try{GeoMindLocal.setItem(STUDENT_PREFIX+value.name,serialized52??JSON.stringify(value))}catch(_){stored=false}}
 const index=serverStudents.findIndex(x=>x.name===value.name);if(index>=0)serverStudents[index]=value;else serverStudents.push(value);return stored;
}
let accountEpoch33='',stateRevision=0,confirmedState={},conflicted=false,signing=false;
function pendingKey(username){return PENDING_PREFIX+username}
function readPending(username){
 try{const meta=JSON.parse(GeoMindLocal.getItem(pendingKey(username))||'null'),snapshot=JSON.parse(GeoMindLocal.getItem(STUDENT_PREFIX+username)||'null');if(meta?.token&&snapshot?.name===username)return{meta,snapshot}}catch(_){ }
 return null;
}
function stageLocal(snapshot,username,serialized52=null){
 const token=Date.now().toString(36)+'-'+(++localSequence).toString(36)+'-'+Math.random().toString(36).slice(2,7),stored=rememberStudent(snapshot,true,serialized52);
 if(stored){try{GeoMindLocal.setItem(pendingKey(username),JSON.stringify({token,accountEpoch33,revision:stateRevision,updatedAt:snapshot.updatedAt||'',savedAt:new Date().toISOString()}))}catch(_){ }}
 setSaveStatus(stored?'local':'error',stored?'已保存在本机':'本地空间不足，正在直接上传');
 if(!stored)noticeOnce('local-full','本机存储空间不足；请不要关闭页面，并联系教师导出异常记录。');
 return{snapshot,username,token,myGeneration:generation};
}
function clearPending(item){
 try{const meta=JSON.parse(GeoMindLocal.getItem(pendingKey(item.username))||'null');if(meta?.token===item.token)GeoMindLocal.removeItem(pendingKey(item.username))}catch(_){ }
}
function showError(id,message){const node=byId(id);if(node)node.textContent=message}
async function serverRegister(){
 const username=byId('regUsername')?.value.trim()||'',password=byId('regPassword')?.value||'',again=byId('regPassword2')?.value||'';showError('registerError','');
 if(!/^[A-Za-z0-9_]{4,20}$/.test(username))return showError('registerError','账号须为4—20位字母、数字或下划线。');
 if(password.length<6)return showError('registerError','密码至少6位。');if(password!==again)return showError('registerError','两次输入的密码不一致。');
 const body={username,password,initial_state:initialState(username)};
 try{await api('/api/auth/register',{method:'POST',body:JSON.stringify(body)})}
 catch(error){if(error.details?.join_code_required){const code=window.prompt('请输入教师提供的课堂邀请码：','');if(code===null)return;body.join_code=code;try{await api('/api/auth/register',{method:'POST',body:JSON.stringify(body)})}catch(second){return showError('registerError',second.message)}}else return showError('registerError',error.message)}
 byId('username').value=username;byId('password').value=password;window.closeRegister?.();window.toast?.('注册成功，账号和密码已自动填入，可直接登录');
}
const CONFLICT=Symbol('independent editors');
// Flask may return identical objects in a different key order. Stroke arrays stay ordered.
function equivalent(a, b) {
 if (a === b) return true;
 if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
 if (Array.isArray(a) !== Array.isArray(b)) return false;
 const keys = Object.keys(a);
 return keys.length === Object.keys(b).length &&
   keys.every(key => Object.hasOwn(b, key) && equivalent(a[key], b[key]));
}
function reconcileState(base,local,remote) {
 if(equivalent(local,remote)||equivalent(base,remote))return local;
 if(equivalent(base,local))return remote;
 // A new account may have no namespace yet for two independently added cases.
 if (base === undefined && local && remote) base = {};
 if(![base,local,remote].every(x=>x&&typeof x==='object'&&!Array.isArray(x)))return CONFLICT;
 const merged={};
 for(const key of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){
   if(['__proto__','constructor','prototype'].includes(key))continue;
   const value=key==='updatedAt'&&typeof local[key]==='string'&&typeof remote[key]==='string'?
     (local[key]>remote[key]?local[key]:remote[key]):reconcileState(base[key],local[key],remote[key]);
   if(value===CONFLICT)return CONFLICT;
   if(value!==undefined)merged[key]=value;
 }
 return merged;
}
async function uploadItem(item){
 let lastError;for(const wait of [0,700,1800]){if(wait)await delay(wait);if(item.myGeneration!==generation||currentRole!=='student'||currentUser!==item.username)return false;
  try{let next=item.snapshot,ack;
   const put=()=>api('/api/state',{method:'PUT',body:JSON.stringify({data:next,expected_revision:stateRevision})});
   try { ack=await put(); }
   catch(error) {
     if(error.status!==409)throw error;
     const server=await api('/api/state');
     // A specialist lesson may have committed its own part of the record.
     // Reconcile independent keys; concurrent edits to the same value stay in the outbox.
     const merged=reconcileState(confirmedState,next,server.data);
     if(merged===CONFLICT)throw error;
     stateRevision=server.revision;
     next=merged;ack=await put();
     if(data && currentUser===item.username) {
       const current=reconcileState(item.snapshot,data,next);
       if(current!==CONFLICT)for(const [key,value] of Object.entries(current)){if(!equivalent(data[key],value))data[key]=value}
     }
   }
   confirmedState=clone(next);stateRevision=Number(ack.revision);return true}catch(error){lastError=error;if(error.status===401||error.status===403||error.status===400||error.status===409||error.status===413)break}}
 throw lastError||new Error('同步未完成');
}
function scheduleRetry(item){clearTimeout(retryTimer);retryTimer=setTimeout(()=>{retryTimer=0;if(!authLost&&item.myGeneration===generation&&currentRole==='student'&&currentUser===item.username&&JSON.parse(GeoMindLocal.getItem(pendingKey(item.username))||'{}').token===item.token)sendSnapshot(item)},8000)}
function handleAuthLost(message){
 authLost=true;clearTimeout(retryTimer);setSaveStatus('auth','登录状态失效 · 内容已留在本机');noticeOnce('auth-lost','检测到登录状态被其他标签页改变；内容已保存在本机。请使用独立浏览器重新登录学生账号。');
 if(message)console.warn('GeoMind save session:',message);
}
let queuedUpload52=null,uploading52=false;
function showDraftConflict(snapshot) {
 const status=ensureSaveStatus();
 setSaveStatus('waiting','服务器已有新进度 · 点击下载本机草稿');
 status.style.pointerEvents='auto';status.setAttribute('role','button');status.tabIndex=0;
 status.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));a.download=window.GeoMindExportName('GeoMind-本机草稿.json');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 status.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();status.click()}};
}
function sendSnapshot(item){
 if(conflicted){showDraftConflict(item.snapshot);return Promise.resolve(false)}

 queuedUpload52=item;if(uploading52)return saveChain;uploading52=true;
 saveChain=(async()=>{try{while(queuedUpload52){const job=queuedUpload52;queuedUpload52=null;
 if(job.myGeneration!==generation||currentRole!=='student'||currentUser!==job.username||authLost)continue;
 setSaveStatus('saving','本机已保存 · 正在上传');
 try{const sent=await uploadItem(job);if(sent){clearPending(job);lastNotice='';if(!queuedUpload52&&!GeoMindLocal.getItem(pendingKey(job.username)))setSaveStatus('synced','服务器已保存')}}
 catch(error){if(error.status===409){conflicted=true;showDraftConflict(job.snapshot);}else if(error.status===401||error.status===403)handleAuthLost(error.message);else{setSaveStatus('waiting',error.status===413?'档案过大，上传被拒绝 · 请联系教师':error.status===400?'记录格式异常 · 请联系教师':'已保存在本机 · 等待自动重试');noticeOnce('save-waiting',error.status===413||error.status===400?error.message:'网络暂时不稳定，记录已保存在本机，系统会自动重试。');if(error.status!==400&&error.status!==413&&!queuedUpload52)scheduleRetry(job)}}
 }}finally{uploading52=false}})();return saveChain;
}

function queueCurrent(delayMs=450){
 if(loginRestoring55||signing)return null;
 if(window.GeoMindLesson4Sync53?.active()){window.GeoMindLesson4Sync53.stage();return null;}
 if(currentRole!=='student'||!currentUser||!data)return null;if(!byId('courseHub')?.classList.contains('hidden'))return null;data.updatedAt=new Date().toISOString();const serialized52=JSON.stringify(data),item=stageLocal(JSON.parse(serialized52),currentUser,serialized52);clearTimeout(saveTimer);
 if(conflicted)showDraftConflict(item.snapshot);
 if(!authLost&&!conflicted)saveTimer=setTimeout(()=>{saveTimer=0;sendSnapshot(item)},delayMs);return item;
}
function serverSave(){if(window.GeoMindLesson4Sync53?.active()){window.GeoMindLesson4Sync53.stage();return;}if(currentRole!=='student'||!currentUser||!data)return;queueCurrent(450);window.dispatchEvent(new Event('geomind-state-changed52'));try{window.renderStats?.()}catch(_){ }}
async function serverStudentLogin(identity=null){
 const username=byId('username')?.value.trim()||'',password=byId('password')?.value||'';showError('loginError','');if(!identity&&(!username||!password))return showError('loginError','请输入学生账号和密码。');
 loginRestoring55=true;const transition=beginRouteTransition('正在进入调查局…');
 try{const result=identity||await api('/api/auth/student-login',{method:'POST',body:JSON.stringify({username,password})});
 GeoMindLocal.activate(result);conflicted=false;stateRevision=Number(result.revision||0);confirmedState=clone(result.data||{});const recovery53=window.GeoMindLesson4Sync53?.captureLegacy(result.username);let pending=readPending(result.username);
 accountEpoch33=result.account_epoch33||'';if(accountEpoch33&&pending?.meta.accountEpoch33!==accountEpoch33)pending=null;generation++;authLost=false;lastNotice='';try{sessionStorage.setItem('geomind:student-token44',result.student_token||sessionStorage.getItem('geomind:student-token44')||'')}catch(_){}currentRole='student';currentUser=result.username;data=Object.assign(initialState(result.username),pending?.snapshot||result.data);data.name=result.username;rememberStudent(data,true);await window.GeoMindLesson4Sync53?.attach(result,recovery53);cleanupRouteState('platform');window.enterPlatform?.('student',result.username);enforceStudentLanding();window.dispatchEvent(new Event('geomind-role-ready'));window.GeoMindV44?.connect?.();window.GeoMindCase002Sign44?.recover();
  if (pending && equivalent(pending.snapshot, confirmedState)) {
    clearPending({username:result.username, token:pending.meta.token});
    pending=null;
  }
  if(pending && pending.meta.revision!==stateRevision){conflicted=true;showDraftConflict(pending.snapshot);}else if(pending){setSaveStatus('local','已找回本机未同步内容');window.toast?.('已找回上次未同步内容，正在自动补传。');const item={snapshot:clone(data),username:result.username,token:pending.meta.token,myGeneration:generation};setTimeout(()=>sendSnapshot(item),180)}else setSaveStatus('synced','服务器记录已载入');
 }catch(error){cleanupRouteState('login');showError('loginError',error.message)}finally{await endRouteTransition(transition,220);loginRestoring55=false}
}
let teacherSync49=null,teacherAbort49=null,teacherEpoch49=0,teacherTokens49={},teacherVersion49=0,teacherCourse54='';
function resetTeacherSync49(){teacherEpoch49++;teacherAbort49?.abort();teacherSync49=null;teacherTokens49={};serverStudents=[]}
async function fetchTeacherStudents(render=true, manual=false, strict=false){
 const course=document.getElementById('teacherCourseFilter')?.value||'专题一·第一课时';
 if(teacherCourse54!==course){resetTeacherSync49();teacherCourse54=course;teacherVersion49++;}

 if(!teacherSync49){const epoch=teacherEpoch49,controller=new AbortController();teacherAbort49=controller;
 const timer=setTimeout(()=>controller.abort(),15000);
 const request=(async()=>{const out=await api('/api/teacher/course-students54',{method:'POST',body:JSON.stringify({known:teacherTokens49,course,overview59:course==='专题二·第二课时'}),signal:controller.signal});
 if(epoch!==teacherEpoch49)return false;
 const byName=new Map(serverStudents.map(d=>[d.name,d]));let changed=false;
 for(const item of out.students||[]){if(item.data){byName.set(item.username,item.data);changed=true}}
 const roster=out.roster||[];if(roster.length!==serverStudents.length)changed=true;
 serverStudents=roster.map(name=>byName.get(name)).filter(Boolean);teacherTokens49=out.tokens||{};
 if(changed)teacherVersion49++;if(changed)window.dispatchEvent(new CustomEvent('geomind-cloud-students',{detail:{students:serverStudents}}));return changed;
 })().finally(()=>{clearTimeout(timer);if(teacherSync49===request){teacherSync49=null;teacherAbort49=null}});teacherSync49=request;
 }
 try {
   const changed = await teacherSync49;
   if (course !== byId('teacherCourseFilter')?.value || currentRole !== 'teacher') return serverStudents;
   if (render && (changed || manual)) window.renderTeacher?.();
   if (manual) window.toast?.('已刷新本课名单 · ' + serverStudents.length + ' 人');
 } catch (error) {
   if (strict) throw error;
   if (render && currentRole === 'teacher' && course === byId('teacherCourseFilter')?.value) {
     window.toast?.('学生数据刷新失败，请重试：' + error.message);
   }
 }
 return serverStudents;
}
window.GeoMindRefreshCourse54 = async button => {
 if (!(button instanceof HTMLButtonElement)) return fetchTeacherStudents(true);
 if (button.disabled) return;
 button.disabled = true;
 button.setAttribute('aria-busy','true');
 try { return await fetchTeacherStudents(true, true); }
 finally { button.disabled = false; button.removeAttribute('aria-busy'); }
};
async function serverTeacherLogin(identity=null){
 const password=byId('teacherPassword')?.value||'';showError('teacherError','');
 const transition=beginRouteTransition('正在打开总署调度台…');
 try{GeoMindLocal.activate(identity||await api('/api/auth/teacher-login',{method:'POST',body:JSON.stringify({password})}));resetTeacherSync49();generation++;authLost=false;currentRole='teacher';currentUser='';data=initialState('');setSaveStatus('synced','');window.closeTeacherLogin?.();cleanupRouteState('platform');window.enterPlatform?.('teacher','教师');enforceTeacherLanding();window.GeoMindV44?.connect?.();fetchTeacherStudents(true)}
 catch(error){cleanupRouteState('login');byId('teacherModal')?.classList.remove('hidden');showError('teacherError',error.message)}finally{await endRouteTransition(transition,280)}
}
async function verifySession(){
 if(currentRole!=='student'||!currentUser)return;const username=currentUser;
 try{const result=await api('/api/auth/session');if(result.role!=='student'||result.username!==username){const error=new Error('服务器中的登录身份已改变');error.status=401;throw error}accountEpoch33=result.account_epoch33||'';if(authLost){authLost=false;lastNotice='';const pending=readPending(username);if(pending&&(!accountEpoch33||pending.meta.accountEpoch33===accountEpoch33)){setSaveStatus('local','登录已恢复 · 正在补传');sendSnapshot({snapshot:pending.snapshot,username,token:pending.meta.token,myGeneration:generation})}}}
 catch(error){if(error.status===401||error.status===403)handleAuthLost(error.message);else setSaveStatus('waiting','本机已保存 · 暂时无法检查连接')}
}
async function serverLogout(){
 resetTeacherSync49();
 const transition=beginRouteTransition('正在安全保存并退出…');
 if(window.GeoMindLesson4Sync53?.active()){await window.GeoMindLesson4Sync53.stage();await Promise.race([window.GeoMindLesson4Sync53.flush(),delay(3500)])}
 clearTimeout(saveTimer);if(currentRole==='student'&&currentUser&&data){const item=queueCurrent(0);if(item&&!authLost)sendSnapshot(item)}
 try{await Promise.race([saveChain,delay(2500)]);await api('/api/auth/logout',{method:'POST',body:'{}'})}catch(_){ }
 generation++;authLost=false;try{sessionStorage.removeItem('geomind:student-token44')}catch(_){}serverStudents=[];currentUser='';currentRole='student';data=initialState('');setSaveStatus('synced','');cleanupRouteState('login');byId('teacherModal')?.classList.add('hidden');byId('registerModal')?.classList.add('hidden');if(byId('password'))byId('password').value='';if(byId('teacherPassword'))byId('teacherPassword').value='';showError('loginError','');GeoMindLocal.activate(null);window.scrollTo(0,0);await endRouteTransition(transition,220);location.replace('/');
}
function install(){
 if(installed)return;installed=true;ensureSaveStatus();window.registerStudent=serverRegister;window.studentLogin=serverStudentLogin;window.teacherLogin=serverTeacherLogin;window.logout=serverLogout;window.save=serverSave;
 window.getAllStudents=()=>serverStudents.slice();window.getAccounts=()=>Object.fromEntries(serverStudents.map(x=>[x.name,{server:true}]));
 try{registerStudent=serverRegister;studentLogin=serverStudentLogin;teacherLogin=serverTeacherLogin;logout=serverLogout;save=serverSave;getAllStudents=window.getAllStudents;getAccounts=window.getAccounts}catch(_){ }
 document.addEventListener('visibilitychange',()=>{if(currentRole!=='student'||!currentUser)return;if(document.visibilityState==='hidden')serverSave();else verifySession()});
 window.addEventListener('pagehide',()=>{if(window.GeoMindLesson4Sync53?.active()){window.GeoMindLesson4Sync53.stage();return;}if(currentRole!=='student'||!currentUser||!data)return;const item=queueCurrent(0);if(!item)return;clearTimeout(saveTimer);if(conflicted)return;if(uploading52){queuedUpload52=item;return}try{fetch('/api/state',{method:'PUT',keepalive:true,credentials:'same-origin',headers:{'Content-Type':'application/json',...(window.GeoMindStudentToken44?.()?{'X-GeoMind-Student-Token':window.GeoMindStudentToken44()}:{})},body:JSON.stringify({data:item?.snapshot||data,expected_revision:stateRevision})})}catch(_){ }});
 let lastTeacherPoll59=0;setInterval(()=>{if(document.visibilityState==='visible'&&typeof currentRole!=='undefined'&&currentRole==='teacher'&&Date.now()-lastTeacherPoll59>=(teacherCourse54==='专题二·第二课时'?4500:19000)){lastTeacherPoll59=Date.now();const old=teacherVersion49;fetchTeacherStudents(false).then(()=>{if(currentRole==='teacher'&&old!==teacherVersion49)window.renderTeacher?.()})}},5000);
 setInterval(()=>{if(typeof currentRole!=='undefined'&&currentRole==='student'&&currentUser)verifySession()},90000);
}
install();
window.GeoMindAccess={restore:identity=>identity.role==='teacher'?serverTeacherLogin(identity):serverStudentLogin(identity)};
async function commitReport(owner,snapshot) {
 if(signing||authLost||conflicted||currentRole!=='student'||data!==owner)throw Error('请先恢复当前学生的连接，再签发。');
 const username=currentUser,myGeneration=generation;
 clearTimeout(saveTimer);saveTimer=0;signing=true;
 try {
   const job=stageLocal(snapshot,username);
   await sendSnapshot(job);
   if(generation!==myGeneration||username!==currentUser||!confirmedState.completed?.includes(4)||
      confirmedState.fields?.tsbFinalReport!==snapshot.fields?.tsbFinalReport){
      throw Error('服务器尚未确认保存。草稿已留在本机，恢复连接后可再次确认签发。');
   }
   Object.assign(owner,clone(confirmedState));
 } finally {signing=false;}
}
window.GeoMindServerBridge={api,commitReport,fetchTeacherStudents,verifySession,version:'49-delta-sync'};
})();
