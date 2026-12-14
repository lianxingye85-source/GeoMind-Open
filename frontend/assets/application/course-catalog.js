(function(){
'use strict';
const $=id=>document.getElementById(id), q=(s,r=document)=>r.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
const KEY='geomindCourseAvailabilityV45';
const courses=(window.GeoMindCourseRegistry || []).map(c=>({...c,registryCode:c.code,code:c.number}));
const byMode=Object.fromEntries(courses.map(c=>[c.mode,c]));
const teacher=()=>typeof currentRole!=='undefined'&&currentRole==='teacher';
const currentMode=()=>typeof currentLesson!=='undefined'?Number(currentLesson):0;
const record=()=>typeof data!=='undefined'&&data?data:{};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function parse(v,f={}){try{return JSON.parse(v)||f}catch(_){return f}}
const assets=parse($('case45Assets')?.textContent);
const state={ready:location.protocol==='file:',courses:parse(GeoMindLocal.getItem(KEY)),status:null,pending:false,mounted:false,renderKey:'',redirecting:false};
function cleanAI(value){
 return String(value??'').replace(/```[^\n]*\n?/g,'').replace(/(^|\n)\s{0,3}#{1,6}\s+/g,'$1').replace(/(^|\n)\s*>\s?/g,'$1').replace(/\*\*([^]*?)\*\*/g,'$1').replace(/__([^]*?)__/g,'$1').replace(/~~([^]*?)~~/g,'$1').replace(/\*\*/g,'').replace(/`([^`\n]+)`/g,'$1').replace(/!\[([^\]]*)\]\(([^)]+)\)/g,'$1（$2）').replace(/\[([^\]]+)\]\(([^)]+)\)/g,'$1（$2）').replace(/(^|\n)\s*(?:[-*_]\s*){3,}(?=\n|$)/g,'$1').replace(/(^|\n)\s*[-•]\s+/g,'$1').replace(/\n{3,}/g,'\n\n').trim();
}
function allowed(mode){return Boolean(byMode[mode])&&(teacher()||(state.ready&&state.courses[byMode[mode].key]!==false))}
function tell(text){window.toast?.(text)}
function returnToCatalog(){if(state.redirecting)return;state.redirecting=true;try{window.openCourseHub?.()}finally{state.redirecting=false}}
function guard(mode){if(allowed(Number(mode)))return true;tell(state.ready?'这份案卷尚未开放，请先完成当前调查。':'正在接收课堂目录，请稍候。');returnToCatalog();return false}
const extensionProgress=new Map();
async function refreshExtensions(){
 if(teacher() || typeof currentUser==='undefined' || !currentUser)return;
 for(const course of courses.filter(c=>c.extension)){
  try {const r=await fetch('/api/extensions/'+encodeURIComponent(course.registryCode)+'/state');
    if(r.ok){const model=await r.json();extensionProgress.set(course.mode,Object.keys(model.value.answers||{}).length);renderCatalog(true)}
  }catch{ /* A failed refresh leaves previously confirmed progress visible. */ }
 }
}
window.addEventListener('geomind-role-ready',refreshExtensions);
function progress(c){if(c.extension){const count=extensionProgress.get(c.mode)||0;return {count,percent:Math.round(count*25)}}const d=c.path.reduce((o,k)=>o?.[k],record())||{},done=Array.isArray(d.completed)?d.completed:[];const has=k=>done.includes(k);let flags=[];if(c.mode===1)flags=[1,2,3,4].map(has);else if(c.mode===4)flags=[has('intro'),has('fourq'),has('evidence'),!!d.archiveCompleted];else{const meta=window.GeoMindCasesV43?.cases.find(x=>x.mode===c.mode);flags=meta?window.GeoMindCasesV43.completed(meta):[]}const count=flags.filter(Boolean).length;return {count,percent:Math.round(count/c.total*100)}}
function renderCatalog(force=false){
 if(!state.mounted)return;const host=$('case45Catalog');if(!host)return;
 const fingerprint=JSON.stringify([teacher(),state.ready,state.courses,courses.map(progress)]);if(!force&&state.renderKey===fingerprint)return;state.renderKey=fingerprint;
 const page=Math.round(host.scrollTop/Math.max(1,host.clientHeight));
 host.innerHTML=courses.map((c,i)=>{
  const opened=allowed(c.mode),locked=!opened,done=progress(c),cover=assets['cover'+c.code];
  if(locked)return '<section class="case45-course is-closed" data-case45-mode="'+c.mode+'" aria-label="CASE'+c.code+' 尚未开放"><div class="case45-course-copy"><span class="case45-closed-mark" aria-hidden="true">⌑</span><div class="case45-case-code">CASE'+c.code+'</div><h2>'+(state.ready?'案卷尚未开放':'正在接收课堂目录')+'</h2><p>'+(state.ready?'这份案卷已封存。开放后，案情与入口将在这里出现。':'正在确认本次课堂可以调阅的案卷。')+'</p><button class="case45-button secondary" disabled>'+ (state.ready?'等待总署开放':'请稍候')+'</button></div><div class="case45-scroll-hint"><b>↓</b><span>'+String(i+1).padStart(2,'0')+' / '+String(courses.length).padStart(2,'0')+' · 滚动切换</span></div></section>';
  return '<section class="case45-course" data-case45-mode="'+c.mode+'" aria-label="CASE'+c.code+' '+esc(c.title)+'">'+(cover?'<img loading="lazy" decoding="async" class="case45-cover" src="'+cover+'" alt="" aria-hidden="true">':'')+'<div class="case45-course-copy"><div class="case45-case-code">CASE'+c.code+' <span>'+ (teacher()?(state.courses[c.key]===false?'学生端已关闭':'学生端已开放'):'档案已送达')+'</span></div><h2>'+esc(c.title)+'</h2><p>'+esc(c.desc)+'</p><div class="case45-tags">'+c.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><div class="case45-course-foot"><button class="case45-button" data-case45-enter="'+c.mode+'">'+(teacher()?'进入教学现场':'调阅案卷，进入现场')+' →</button><div class="case45-progress">'+done.percent+'% · 已完成 '+done.count+' / '+c.total+' 份案卷<div class="case45-progress-track"><i style="width:'+done.percent+'%"></i></div></div></div></div><div class="case45-scroll-hint"><b>'+(i===courses.length-1?'↑':'↓')+'</b><span>'+String(i+1).padStart(2,'0')+' / '+String(courses.length).padStart(2,'0')+' · 滚动切换</span></div></section>';
 }).join('');
 host.scrollTop=page*host.clientHeight;
 const back=$('case45BackTeacher');if(back)back.hidden=!teacher();
 const password=$('case45Password');if(password)password.hidden=teacher()||document.documentElement.classList.contains('demo-session');
}
async function api(path,body){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);try{const res=await fetch('/api/classroom/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal});const out=await res.json();if(!res.ok)throw Error(out.error||'课堂操作未完成');return out}finally{clearTimeout(timer)}}
function receiveStatus(status){
 if(!status||status.mode!=='classroom')return;state.status=status;state.ready=true;
 window.GeoMindLesson2V45?.receiveStatus(status);
 if(status.courses){state.courses=status.courses;GeoMindLocal.setItem(KEY,JSON.stringify(state.courses))}
 renderCatalog();renderControls();
 if(!teacher()&&byMode[currentMode()]&&!allowed(currentMode())&&$('courseHub')?.classList.contains('hidden'))returnToCatalog();
}
async function setCourse(key,open){
 if(!teacher()||state.pending||!courses.some(c=>c.key===key))return;
 if(location.protocol!=='file:'&&!state.status?.canManage){tell('请在教师主机的本机课堂地址设置课程开放状态。');return}
 state.pending=true;renderControls();const previous={...state.courses};
 try{if(location.protocol==='file:'){state.courses={...state.courses,[key]:open};GeoMindLocal.setItem(KEY,JSON.stringify(state.courses));state.ready=true}else receiveStatus(await api('courses',{session:state.status.session,courses:{[key]:open}}));renderCatalog(true);tell(open?'这门课程已开放，学生可以调阅。':'这门课程已关闭，学生端将隐藏案名、背景和入口。')}
 catch(e){state.courses=previous;tell('课程设置未保存：'+e.message)}
 finally{state.pending=false;renderControls()}
}
function renderControls(){
 const root=$('page-teacher');if(!root||!state.mounted)return;
 let panel=$('case45CourseControls');if(!panel){panel=document.createElement('section');panel.id='case45CourseControls';panel.innerHTML='<h3>整课开放管理</h3><p>决定学生可以调阅哪些课程。关闭后，学生目录只显示封存案卷，案名、背景图与进入按钮一并收起。</p><div class="case45-course-controls-grid"></div><p id="case45CourseStatus" role="status"></p>';const anchor=$('case44ClassroomService');anchor?anchor.before(panel):root.prepend(panel)}
 panel.hidden=!teacher();q('.case45-course-controls-grid',panel).innerHTML=courses.map(c=>{const on=state.courses[c.key]!==false;return '<div class="case45-course-control"><div><b>CASE'+c.code+' · '+esc(c.title)+'</b><small>'+(on?'学生端已开放':'学生端已关闭')+'</small></div><button type="button" class="case45-button secondary" data-case45-course="'+esc(c.key)+'" data-open="'+String(!on)+'" '+(state.pending?'disabled':'')+'>'+(on?'关闭课程':'开放课程')+'</button></div>'}).join('');
 const status=$('case45CourseStatus');status.textContent=state.pending?'正在保存课程设置……':location.protocol==='file:'?'单机模式：本浏览器中的学生账号共享这份开放设置。全班课堂请使用v4.5课堂启动器。':state.status?.canManage?'课堂已连接，开放设置将自动同步到学生目录。':'请通过教师主机本机网址管理课程开放状态。';
}
function decorateRegister(){
 const modal=$('registerModal');if(!modal)return;const title=q('h2',modal);if(title)title.textContent='建立调查员档案';
 const card=q('.modal-card',modal);if(card&&!q('.case45-register-note',card))q('.split',card)?.insertAdjacentHTML('afterend','<p class="case45-register-note">领取你的调查员身份。以后凭档案编号与通行口令，调取个人案卷和调查记录。</p>');
 const pairs=[['regUsername','档案编号'],['regPassword','通行口令'],['regPassword2','再次确认口令']];pairs.forEach(([id,label])=>{const el=$(id),field=el?.closest('.field');if(field&&q('label',field))q('label',field).textContent=label});
 $('regUsername').placeholder='4—20位字母、数字或下划线';$('regPassword').placeholder='至少6位，妥善保管你的口令';$('regPassword2').placeholder='再次输入通行口令';
 const submit=q('button[onclick="registerStudent()"]',modal);if(submit)submit.textContent='封存档案，领取身份';
 all('button[onclick="openRegister()"],a[onclick="openRegister()"]',document).forEach(el=>el.textContent='建立调查员档案');
}
function installGuards(){
 function wrap(name,modeGetter){const old=window[name];if(typeof old!=='function'||old.__case45Gate)return;const fn=function(...args){const mode=modeGetter(...args);if(!guard(mode))return;return old.apply(this,args)};fn.__case45Gate=true;window[name]=fn}
 wrap('showPage',page=>/^stage[1-4]$/.test(String(page))?1:currentMode());wrap('openT1L2Stage',()=>4);wrap('openStage',()=>1);
 wrap('enterCourse',n=>Number(n));wrap('enterAgriLesson2',()=>8);wrap('enterDefenseLesson',n=>Number(n)===1?6:7);
 for(const [name,mode] of [['showAgriPage',2],['openAgriStage',2],['showHuaihePage',3],['openHuaiheStage',3],['showT1L2Page',4],['showHuaihe2Page',5],['openHuaihe2Stage',5],['showAgri2Page',8],['openAgri2Stage',8]])wrap(name,()=>mode);
 wrap('showDefensePage',page=>/l2/.test(String(page))?7:/l1/.test(String(page))?6:currentMode()===7?7:6);wrap('openDefStep',n=>Number(n)===1?6:7);
 const second=window.Topic1Lesson2UI;if(second?.enter){const before=second.enter;second.enter=function(...args){if(guard(4))return before.apply(this,args)}}
 const bureau=window.TimeSpaceBureau;if(bureau?.enter&&!bureau.enter.__case45Gate){const before=bureau.enter;bureau.enter=function(...args){if(guard(1))return before.apply(this,args)};bureau.enter.__case45Gate=true}
}
function sync(){if(!state.mounted)return;renderCatalog();renderControls();decorateRegister();window.GeoMindAgricultureV45?.sync()}
function mount(){
 if(state.mounted)return;const hub=$('courseHub');if(!hub){setTimeout(mount,150);return}state.mounted=true;
 hub.insertAdjacentHTML('beforeend','<header id="case45CatalogHeader"><div class="case45-brand">⌖ 地理时空调查局 · 案卷库</div><p>选择一份案卷，进入问题发生的现场</p><div class="case45-head-actions"><button type="button" class="case45-button secondary" data-gm-library="all">教学资料馆</button><button type="button" class="case45-button secondary" id="case45Password" data-u32="password" hidden>修改密码</button><button type="button" class="case45-button secondary" id="case45BackTeacher">返回总署</button><button type="button" class="case45-button secondary" id="case45Logout">退出</button></div></header><div id="case45Catalog" tabindex="0" aria-label="课程案卷目录，滚动切换课程"></div>');
 $('case45BackTeacher').addEventListener('click',()=>window.teacherReturnDashboardV11?.());$('case45Logout').addEventListener('click',()=>window.logout?.());
 document.addEventListener('click',e=>{const enter=e.target.closest('[data-case45-enter]');if(enter){e.preventDefault();const mode=Number(enter.dataset.case45Enter);if(guard(mode)){const course=byMode[mode];if(course.extension){location.assign('/extensions/'+encodeURIComponent(course.registryCode))}else window.enterCourse(mode)}}const control=e.target.closest('[data-case45-course]');if(control){e.preventDefault();setCourse(control.dataset.case45Course,control.dataset.open==='true')}});
 for(const name of ['openCourseHub','enterPlatform','renderTeacher','save']){const old=window[name];if(typeof old==='function')window[name]=function(...args){const result=old.apply(this,args);clearTimeout(state.syncTimer51);state.syncTimer51=setTimeout(sync,120);return result}}
 installGuards();decorateRegister();renderCatalog(true);renderControls();refreshExtensions();
 if(location.protocol!=='file:')window.GeoMindV44?.connect();
}
window.GeoMindV45={courses,assets,cleanAI,allowed,guard,receiveStatus,setCourse,mount,sync,renderCatalog,renderControls};
GeoMindLocal.onChange(e=>{if(e.key===KEY){state.courses=parse(e.newValue);renderCatalog(true);if(!teacher()&&!allowed(currentMode()))returnToCatalog()}});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,1550),{once:true});else setTimeout(mount,1550);
})();
