(() => {
  'use strict';
  const KEY='geomind:case002:pending44';
  let inFlight=false;
  const current=()=>typeof currentUser==='string'?currentUser:'';
  const status=(text,kind)=>{
    const node=document.getElementById('geomindSaveStatusV22');
    if(node){node.hidden=false;node.textContent=text;node.style.background=kind==='ok'?'#e4f7ee':'#fff1d7';node.style.color=kind==='ok'?'#176847':'#7a4a00'}
  };
  const read=()=>{try{return JSON.parse(sessionStorage.getItem(KEY)||'null')}catch(_){return null}};
  function pending(report){
    const item={username:current(),report};
    try{sessionStorage.setItem(KEY,JSON.stringify(item))}catch(_){ /* Current page still holds the report. */ }
    status('个人档案已签发 · 正在确认服务器回执');
  }
  async function send(report){
    if(inFlight)return;
    const username=current();if(!username||!report)return;
    inFlight=true;
    try{
      const token=window.GeoMindStudentToken44?.()||'';
      const response=await fetch('/api/case002/sign',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...(token?{'X-GeoMind-Student-Token':token}:{})},body:JSON.stringify({report})});
      const body=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error((typeof body.error==='string'?body.error:body.error?.message)||'服务器返回 '+response.status);
      const old=read();if(old?.username===username&&old?.report?.signedAt===report.signedAt)sessionStorage.removeItem(KEY);
      const lesson=typeof data==='object'&&data?.topic1Lesson2;
      if(current()===username&&lesson?.signedReviewReport?.signedAt===report.signedAt){lesson.signSyncPending=false;status('签发已同步到服务器','ok');window.Topic1Lesson2UI?.renderArchive?.()}
    }catch(error){
      if(current()===username){status('签发已留在本页 · 待上传，点击档案中的重新上传');window.toast?.('签发待同步：'+error.message+'。请保持本页或重新登录后重试。')}
    }finally{inFlight=false}
  }
  function recover(){
    const p=read();if(!p||p.username!==current())return;
    const lesson=typeof data==='object'&&data?.topic1Lesson2;
    if(lesson){lesson.reviewReport=p.report;lesson.signedReviewReport=p.report;lesson.archiveCompleted=true;lesson.archivedAt=p.report.signedAt;lesson.signSyncPending=true;lesson.completed??=[];if(!lesson.completed.includes('conclusion'))lesson.completed.push('conclusion')}
    send(p.report);
  }
  window.GeoMindCase002Sign44={pending,send,recover,read};
  window.addEventListener('online',recover);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recover()});
  setTimeout(recover,1000);
})();
