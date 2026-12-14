/* The original exercise, draw layer and scroll position stay mounted underneath the reading room. */
(() => {
  'use strict';
  const registry=()=>window.GeoMindV45?.courses || window.GeoMindCourseRegistry || [];
  let modal,origin,frame;
  const currentMode=()=>typeof currentLesson==='undefined'?0:Number(currentLesson);
  const isStaff=()=>typeof currentRole!=='undefined' && currentRole==='teacher';
  function scope(){
    const free=isStaff() || document.documentElement.classList.contains('demo-session');
    let gates={};
    try{gates=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}')}catch{}
    const open=registry().filter(c=>isStaff() || window.GeoMindV45?.allowed(c.mode));
    const available=open.map(c=>Number(c.id || c.number));
    const availableStages=open.map(c=>{
      const states=gates[c.key];
      return free?'1111':Array.isArray(states)?states.map(v=>v?'1':'0').join(''):'1000';
    });
    return {free,available,availableStages};
  }
  function open(mode,id=null,page=1){
    if(modal?.open)return;
    const {free,available,availableStages}=scope();
    const chosen=registry().find(c=>Number(c.mode)===Number(mode));
    const course=Number(chosen?.id||chosen?.number||0);
    if(!available.length || course&&!available.includes(course)){
      window.toast?.('请先等老师开放这份案卷。');return;
    }
    origin=document.activeElement;
    const params=new URLSearchParams({course,scope:available.join(','),stages:availableStages.join(','),browse:free?'1':'0',v:'1.0'});
    if(id!==null && id!==undefined){params.set('id',id);params.set('page',page)}
    if(!modal){
      modal=document.createElement('dialog');
      modal.id='gmLibrary';
      modal.setAttribute('aria-label','教学资料馆');
      modal.innerHTML='<div class="gm-toolbar"><strong>地理时空调查局<span>　/　教学资料馆</span></strong><button type="button">关闭资料　×</button></div><iframe title="教学资料与原文" allow="fullscreen"></iframe>';
      document.body.append(modal);
      frame=modal.querySelector('iframe');
      modal.querySelector('button').onclick=()=>modal.close();
      modal.addEventListener('close',()=>{
        frame.src='about:blank';
        document.documentElement.classList.remove('gm-reading');
        if(origin?.isConnected)origin.focus({preventScroll:true});
      });
      window.addEventListener('message',e=>{
        if(e.origin===location.origin && e.source===frame.contentWindow && e.data==='gm:close') modal.close();
      });
      const check=()=>{if(modal.open && modal.dataset.scope!==JSON.stringify(scope()))modal.close()};
      window.addEventListener('geomind-gates-v11',check);
      window.GeoMindLocal?.onChange?.(e=>{if(e.key==='geomindCourseAvailabilityV45')check()});
    }
    modal.dataset.scope=JSON.stringify(scope());
    frame.src='/assets/reading-room/index.html?'+params;
    document.documentElement.classList.add('gm-reading');
    modal.showModal();
  }
  document.addEventListener('click',e=>{
    const key=e.target.closest('[data-gm-library]');
    if(!key)return;
    e.preventDefault();
    const m=key.dataset.gmLibrary;
    open(m==='all'?0:m==='current'?currentMode():Number(m),key.dataset.gmId);
  });
  window.addEventListener('message',e=>{
    const pdf=document.getElementById('t1l2PdfFrame');
    if(e.origin===location.origin&&pdf&&e.source===pdf.contentWindow&&e.data?.channel==='gm-page'&&Number.isInteger(e.data.page)){
      const input=document.getElementById('t1l2PdfPage');
      if(input && document.activeElement!==input)input.value=e.data.page;
    }
  });
  window.GeoMindLibrary={open,close:()=>modal?.close()};
})();
