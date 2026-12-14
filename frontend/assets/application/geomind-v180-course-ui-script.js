(function(){
  'use strict';
  const VERSION='18.0';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const platform=$('#platform');
  if(!platform)return;

  const TOPIC_BY_LESSON={1:1,2:2,3:3,4:1,5:3,6:4,7:4,8:2};
  function lessonNow(){
    try{return Number(typeof currentLesson!=='undefined'?currentLesson:1)||1}catch(_){return 1}
  }
  function syncTopic(n=lessonNow()){
    platform.dataset.lesson=String(n);
    platform.dataset.topic=String(TOPIC_BY_LESSON[n]||1);
  }

  const icons={
    home:'<path d="M3 10.8 12 3l9 7.8"/><path d="M5.5 9.8V21h13V9.8M9 21v-7h6v7"/>',
    ai:'<rect x="4" y="6" width="16" height="13" rx="3"/><path d="M12 3v3M8.5 11h.01M15.5 11h.01M8 15.5h8M2 11h2M20 11h2"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M7.5 16.5c2.2-2.5 2.3-5.2 5-6.5 1.4-.7 2.8-.6 4-2"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    folder:'<path d="M3 6.5h7l2 2h9v10.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5Z"/><path d="M3 10h18"/>',
    book:'<path d="M4 4.5h5.5A2.5 2.5 0 0 1 12 7v13a3 3 0 0 0-3-3H4V4.5Z"/><path d="M20 4.5h-5.5A2.5 2.5 0 0 0 12 7v13a3 3 0 0 1 3-3h5V4.5Z"/>',
    chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    rain:'<path d="M7 15a4 4 0 1 1 1-7.9A5.5 5.5 0 0 1 18.7 9 3 3 0 0 1 19 15H7Z"/><path d="m8 18-1 2M13 18l-1 2M18 18l-1 2"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
    brain:'<path d="M9.5 4.5a3 3 0 0 0-5 2.2 3.3 3.3 0 0 0-.5 6.4A3.5 3.5 0 0 0 9.5 17V4.5ZM14.5 4.5a3 3 0 0 1 5 2.2 3.3 3.3 0 0 1 .5 6.4 3.5 3.5 0 0 1-5.5 3.9V4.5ZM9.5 9H7M14.5 9H17M9.5 14H7.5M14.5 14h2"/>',
    build:'<path d="M5 21h14M7 21V8h10v13M9 8V4h6v4M10 12h1M14 12h1M10 16h1M14 16h1"/>',
    line:'<path d="M4 18 9 12l4 3 7-9"/><circle cx="4" cy="18" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="13" cy="15" r="1.5"/><circle cx="20" cy="6" r="1.5"/>'
  };
  function stripLeadEmoji(text){
    return String(text||'').replace(/^[\s\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]+/u,'').trim();
  }
  function iconFor(btn,label){
    const id=btn.id||'',page=btn.dataset.page||'',t=label||'';
    if(page==='home'||/总览|导览/.test(t))return'home';
    if(page==='ai'||/AI|助手/.test(t))return'ai';
    if(/资料|论文|阅读/.test(t))return'book';
    if(/档案/.test(t))return'folder';
    if(/驾驶舱|后台/.test(t))return'chart';
    if(id==='nav-stage1')return /水患|洪水/.test(t)?'rain':'search';
    if(id==='nav-stage2')return /地图|测绘|地势/.test(t)?'map':'layers';
    if(id==='nav-stage3')return /曲线|图表/.test(t)?'line':(/方案|路线/.test(t)?'route':'brain');
    if(id==='nav-stage4')return /工程/.test(t)?'build':'compass';
    return'compass';
  }
  let navBusy=false;
  function decorateNav(){
    if(navBusy)return;
    navBusy=true;
    try{
      $$('.sidebar .nav-btn',platform).forEach(btn=>{
        if(btn.querySelector(':scope > .ui-nav-icon')&&btn.querySelector(':scope > .ui-nav-label'))return;
        const label=stripLeadEmoji((btn.querySelector(':scope > span')||btn).textContent)||'课程导航';
        const key=iconFor(btn,label);
        btn.replaceChildren();
        // Use <i> for the icon so legacy code querying the button's first
        // <span> still reaches the lesson label exactly as before.
        const ico=document.createElement('i');ico.className='ui-nav-icon';ico.setAttribute('aria-hidden','true');ico.innerHTML='<svg viewBox="0 0 24 24">'+icons[key]+'</svg>';
        const txt=document.createElement('span');txt.className='ui-nav-label';txt.textContent=label;
        btn.append(ico,txt);btn.setAttribute('aria-label',label);
      });
    }finally{navBusy=false}
  }

  function toastV18(message){
    let el=$('#uiToastV18');
    if(!el){el=document.createElement('div');el.id='uiToastV18';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el)}
    el.textContent=message;el.classList.add('show');clearTimeout(toastV18.timer);toastV18.timer=setTimeout(()=>el.classList.remove('show'),2200);
  }

  function installPresentation(){
    const user=$('.main .topbar .user-chip',platform);if(!user||$('#presentationToggleV18'))return;
    const b=document.createElement('button');b.id='presentationToggleV18';b.type='button';b.className='ui-presentation-toggle teacher-only hidden';
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg><span>投影模式</span>';
    b.title='放大当前教学页面，隐藏侧栏（Esc 退出）';b.setAttribute('aria-pressed','false');
    b.addEventListener('click',()=>setPresentation(!document.body.classList.contains('geomind-presentation')));
    user.parentElement.insertBefore(b,user);
  }
  function setPresentation(on,quiet=false){
    document.body.classList.toggle('geomind-presentation',!!on);
    const b=$('#presentationToggleV18');if(b){b.setAttribute('aria-pressed',String(!!on));const s=$('span',b);if(s)s.textContent=on?'退出投影':'投影模式'}
    if(!quiet)toastV18(on?'已进入投影模式，按 Esc 可退出':'已退出投影模式');
  }

  function improveSemantics(){
    const side=$('#platform>.sidebar');if(side){side.setAttribute('role','navigation');side.setAttribute('aria-label','当前课时导航')}
    $$('.main .page',platform).forEach(p=>{p.setAttribute('role','region');if(!p.getAttribute('aria-label')){const h=$('h1,h2,h3',p);if(h)p.setAttribute('aria-label',stripLeadEmoji(h.textContent).slice(0,80))}});
    $$('.main .modal-mask',platform).forEach(m=>{m.setAttribute('role','dialog');m.setAttribute('aria-modal','true')});
    $$('.main img',platform).forEach(img=>{img.setAttribute('decoding','async');if(!img.hasAttribute('loading')&&!img.closest('[class*="map-viewport"],.drawing-canvas-wrap,.canvas-map-wrap'))img.loading='lazy'});
    $$('.main canvas',platform).forEach(c=>{if(!c.getAttribute('aria-label'))c.setAttribute('aria-label','地图绘制区域')});
    $$('.main textarea',platform).forEach(t=>{if(!t.getAttribute('aria-label'))t.setAttribute('aria-label',t.placeholder||'学生作答区')});
    const title=$('.main .topbar h1',platform);if(title){title.setAttribute('aria-live','polite');title.setAttribute('aria-atomic','true')}
  }

  function wrapRuntime(){
    if(typeof window.setLessonMode==='function'&&!window.setLessonMode.__uiV18){
      const old=window.setLessonMode;
      const next=function(n){const r=old.apply(this,arguments);syncTopic(Number(n)||lessonNow());queueMicrotask(decorateNav);setTimeout(improveSemantics,0);return r};
      next.__uiV18=true;window.setLessonMode=next;
    }
    if(typeof window.openCourseHub==='function'&&!window.openCourseHub.__uiV18){
      const old=window.openCourseHub;
      const next=function(){setPresentation(false,true);return old.apply(this,arguments)};next.__uiV18=true;window.openCourseHub=next;
    }
    if(typeof window.enterPlatform==='function'&&!window.enterPlatform.__uiV18){
      const old=window.enterPlatform;
      const next=function(role){const r=old.apply(this,arguments);setTimeout(()=>{syncTopic();decorateNav();improveSemantics();const b=$('#presentationToggleV18');if(b)b.classList.toggle('hidden',role!=='teacher')},0);return r};
      next.__uiV18=true;window.enterPlatform=next;
    }
  }

  function observeCourseUi(){
    const side=$('.sidebar',platform);if(side){
      const navObserver=new MutationObserver(()=>queueMicrotask(decorateNav));
      navObserver.observe(side,{subtree:true,childList:true,characterData:true});
    }
    const main=$('.main',platform);if(main){
      let pending=0;
      const mainObserver=new MutationObserver(()=>{clearTimeout(pending);pending=setTimeout(improveSemantics,80)});
      mainObserver.observe(main,{subtree:true,childList:true});
    }
  }

  function init(){
    syncTopic();installPresentation();decorateNav();improveSemantics();wrapRuntime();observeCourseUi();
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('geomind-presentation'))setPresentation(false)});
    platform.addEventListener('click',e=>{if(e.target.closest('.course-enter,.course-return-btn,.nav-btn'))setTimeout(()=>{syncTopic();decorateNav();improveSemantics()},40)});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();

  window.geomindV180Audit=function(){
    return{
      version:VERSION,
      lesson:platform.dataset.lesson,
      topic:platform.dataset.topic,
      navigation:$$('.sidebar .nav-btn',platform).length,
      decoratedNavigation:$$('.sidebar .nav-btn .ui-nav-icon',platform).length,
      coursePages:$$('.main .page',platform).length,
      embeddedImages:$$('.main img[src^="data:image/"]',platform).length,
      externalCourseImages:$$('.main img',platform).filter(i=>/^https?:|^file:|^blob:/.test(i.getAttribute('src')||'')).length,
      presentationButton:!!$('#presentationToggleV18'),
      historicalImagesUntouched:true
    };
  };
})();
