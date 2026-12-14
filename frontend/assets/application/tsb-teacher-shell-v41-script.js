/* Teacher-only multi-course navigation. Student routes and lesson DOM are preserved. */
(()=>{
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const originals=new Map();let timer;
  const routes=[['dispatch','⌖','总署调度台','统筹本课教学'],['courses','▦','全部课时','查看课程与专题'],['gates','◇','课时签发','控制学生入口'],['records','▤','调查员档案','查看学生回答'],['exports','⇩','导出作业','下载本课记录'],['services','☰','课堂服务','留言与账号'],['sources','▧','本课资料','调阅课时材料']];
  const roleActive=()=>typeof currentRole!=='undefined'&&currentRole==='teacher'&&!$('#platform')?.classList.contains('hidden');
  function setText(el,text){if(el&&el.textContent!==text)el.textContent=text}
  function temporaryLabel(el,value){if(!el)return;if(!originals.has(el))originals.set(el,{before:el.textContent,applied:value});originals.get(el).applied=value;setText(el,value)}
  function installNav(){
    const side=$('#platform>.sidebar');if(!side||$('#tsbTeacherNavV41'))return;
    const nav=document.createElement('nav');nav.id='tsbTeacherNavV41';nav.setAttribute('aria-label','教师多课时管理');
    nav.innerHTML='<div class="tsb41-identity"><span class="tsb41-compass" aria-hidden="true">⌖</span><div><small>GENERAL DISPATCH</small><b>总署 · 教师席</b></div><span class="tsb41-stamp">执教</span></div><div class="tsb41-nav-caption">教学调度</div>'+routes.map(([key,icon,title,note])=>'<button type="button" class="tsb41-nav" data-tsb41-route="'+key+'"><i aria-hidden="true">'+icon+'</i><span><b>'+title+'</b><small>'+note+'</small></span></button>').join('')+'<div class="tsb41-duty"><small>当前调阅课时</small><b id="tsbTeacherCourseV41"></b><p>选择课时 → 签发任务 → 调阅记录</p></div>';
    side.append(nav);
    nav.addEventListener('click',event=>{const b=event.target.closest('[data-tsb41-route]');if(b)navigate(b.dataset.tsb41Route)});
  }
  const destinations = {
    dispatch: '.teacher-v11-hero',
    gates: '#gateControls',
    records: '.teacher-answers-v11',
    services: '#u32TeacherDesk',
    exports: '#course-export77',
  };
  let navigationTimer;
  function navigate(route) {
    if (!roleActive()) return;
    clearTimeout(navigationTimer);
    if (route === 'courses') return window.openCourseHub?.();
    if (route === 'sources') {
      window.showPage?.('sources');
      markActive(route);
      return;
    }
    if ($('#page-teacher').classList.contains('hidden')) window.teacherReturnDashboardV11();
    markActive(route);
    const course = $('#teacherCourseFilter')?.value;
    const records = {
      '专题三·第二课时': '#huaihe-teacher73',
      '专题四·第二课时': '#l8-teacher-panel'
    };
    const selector = (route === 'records' && records[course]) || destinations[route];
    let retries = 0;
    // The two specialised panels mount asynchronously after the course changes.
    navigationTimer = setTimeout(function locate() {
      if (!roleActive() || $('#page-teacher').classList.contains('hidden') ||
          course !== $('#teacherCourseFilter')?.value) return;
      const target = $$(selector, $('#page-teacher')).find(node => node.getClientRects().length);
      if (!target && retries++ < 20) { navigationTimer = setTimeout(locate, 100); return; }
      if (!target) return window.toast?.('本课内容还在加载，请稍后再试。');
      const top = route === 'dispatch' ? 0 : window.scrollY + target.getBoundingClientRect().top
        - $('.topbar').getBoundingClientRect().height - 16;
      window.scrollTo({top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.getAnimations().filter(anim=>anim.id==='desk-focus').forEach(anim=>anim.cancel());
      target.animate([{outline:'3px solid #bd8e39'}, {outline:'3px solid transparent'}],
        {duration:1350, id:'desk-focus'});
    }, 100);
  }
  function markActive(route){$$('#tsbTeacherNavV41 [data-tsb41-route]').forEach(el=>{const active=el.dataset.tsb41Route===route;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})}
  function sync(){
    const active=roleActive();document.body.classList.toggle('tsb-teacher-role',active);
    if(!active){originals.forEach((record,el)=>{if(el.textContent===record.applied)setText(el,record.before)});originals.clear();return}
    installNav();
    temporaryLabel($('#platform>.sidebar .side-brand .logo'),'⌖');
    temporaryLabel($('#platform>.sidebar .side-brand>span'),'地理时空调查局');
    temporaryLabel($('#roleText'),'教师席 · 多课时管理');
    const quick=$$('#teacherQuickbarV11 button');temporaryLabel(quick[0],'进入教学现场');temporaryLabel(quick[1],'总署调度台');
    const selected=$('#teacherCourseFilter'),option=selected?.selectedOptions?.[0];
    const quickCourse=$('#teacherQuickCourseV11');
    if (quickCourse) quickCourse.setAttribute('aria-label','快速选择课时');
    const fullscreen=$('#tsb35GlobalFullscreen');
    const topbar=$('#platform .topbar');
    if (fullscreen && topbar && fullscreen.parentNode !== topbar) topbar.insertBefore(fullscreen,$('.user-chip',topbar));
    setText($('#tsbTeacherCourseV41'),option?.textContent||selected?.value||'请在顶部选择课时');
    const dashboard=$('#page-teacher'),sources=$('#page-sources');
    if(dashboard&&!dashboard.classList.contains('hidden')){
      setText($('#pageTitle'),'总署调度台');
      setText($('.teacher-v11-hero h2',dashboard),'总署调度台');
      setText($('.teacher-v11-hero .badge',dashboard),'地理时空调查局 · 教师总署');
      if(!$('#tsbTeacherNavV41 .active')||$('#tsbTeacherNavV41 .active')?.dataset.tsb41Route==='sources')markActive('dispatch');
    }else if(sources&&!sources.classList.contains('hidden')){setText($('#pageTitle'),'本课资料');markActive('sources')}
  }
  function queue(){clearTimeout(timer);timer=setTimeout(sync,140)}
  function init(){
    installNav();
    ['enterPlatform','showPage','renderTeacher','logout','openCourseHub','teacherCourseChangedV11','teacherEnterSelectedCourseV11'].forEach(name=>{
      const original=window[name];if(typeof original!=='function'||original.__tsb41Shell)return;
      const wrapped=function(...args){try{return original.apply(this,args)}finally{queue()}};
      wrapped.__tsb41Shell=true;window[name]=wrapped;
    });
    const platform=$('#platform');if(platform)new MutationObserver(queue).observe(platform,{attributes:true,attributeFilter:['class']});
    document.addEventListener('change',e=>{if(['teacherCourseFilter','teacherQuickCourseV11'].includes(e.target.id)){
        markActive('dispatch');
        if (!$('#page-teacher').classList.contains('hidden')) window.scrollTo({top:0,behavior:'instant'});
        queue();
      }});
    sync();
  }
  window.GeoMindTeacherShellV41={version:'4.1.0',sync,navigate};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,180),{once:true});else setTimeout(init,180);
})();
