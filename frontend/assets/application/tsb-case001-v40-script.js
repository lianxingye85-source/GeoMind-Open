/* GeoMind CASE 001 interaction patch v4.0 */
(()=>{
  'use strict';
  const VERSION='4.0.2';
  const SHARED_KEY='geomind_tsb_case001_showcase_v40';
  const STUDENT_KEY_PREFIX='geomindStudentV3:';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const parse=(v,fallback)=>{if(v&&typeof v==='object')return v;try{return JSON.parse(v||'')??fallback}catch(_){return fallback}};
  const notify=message=>{try{if(typeof toast==='function')return toast(message)}catch(_){ }alert(message)};
  const students=()=>{try{return typeof getAllStudents==='function'?getAllStudents():[]}catch(_){return []}};
  const currentName=()=>{try{return String(currentUser||data?.name||'').trim()}catch(_){return ''}};
  let teacherDraft=null;
  const emptyShared=()=>({selected:[],snapshots:{},ratings:{},updatedAt:''});

  function readShared(){
    const raw=parse(GeoMindLocal.getItem(SHARED_KEY),emptyShared());
    return{
      selected:Array.isArray(raw.selected)?raw.selected.map(String):[],
      snapshots:raw.snapshots&&typeof raw.snapshots==='object'?raw.snapshots:{},
      ratings:raw.ratings&&typeof raw.ratings==='object'?raw.ratings:{},
      updatedAt:raw.updatedAt||''
    };
  }
  function writeShared(state){
    state.updatedAt=new Date().toISOString();
    GeoMindLocal.setItem(SHARED_KEY,JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('geomind-tsb-showcase-v40'));
  }
  function fieldObject(student){return student&&student.fields&&typeof student.fields==='object'?student.fields:{}}
  function candidate(student){
    const f=fieldObject(student),name=String(student?.name||'').trim();
    return{name,direction:String(f.tsbGroupDirection||f.tsbGroupPosition||'').trim(),reason:String(f.tsbGroupDirectionReason||'').trim(),updatedAt:student?.updatedAt||''};
  }
  function validCandidate(x){return !!(x&&x.name&&x.direction&&x.reason)}
  function ratingMapFromStudents(list=students()){
    const out={};
    list.forEach(student=>{
      const rater=String(student?.name||'').trim(),mine=parse(fieldObject(student).tsbShowcaseRatings,{}),shared=readShared();
      if(!rater||!mine||typeof mine!=='object')return;
      Object.entries(mine).forEach(([target,value])=>{
        if((value?.version||'legacy')!==(shared.snapshots[target]?.version||'legacy'))return;
        const stars=Number(value?.stars??value);
        if(stars>=1&&stars<=5){(out[target]||(out[target]={}))[rater]=stars}
      });
    });
    return out;
  }
  function mergedRatings(state=readShared(),list=students()){
    const out={};
    Object.entries(state.ratings||{}).forEach(([target,ratings])=>{
      out[target]={};
      Object.entries(ratings||{}).forEach(([rater,stars])=>{const n=Number(stars);if(n>=1&&n<=5)out[target][rater]=n})
    });
    const fromStudents=ratingMapFromStudents(list);
    Object.entries(fromStudents).forEach(([target,ratings])=>Object.assign(out[target]||(out[target]={}),ratings));
    return out;
  }
  function aggregateRatings(target,state=readShared(),list=students()){
    const ratings=mergedRatings(state,list)[target]||{},distribution=[0,0,0,0,0];
    const entries=Object.entries(ratings).filter(([,stars])=>Number(stars)>=1&&Number(stars)<=5);
    entries.forEach(([,stars])=>distribution[Number(stars)-1]++);
    const total=entries.reduce((sum,[,stars])=>sum+Number(stars),0);
    return{count:entries.length,average:entries.length?total/entries.length:0,distribution,entries};
  }

  function arrangeDossierTwo(){
    const page=$('#page-stage2');if(!page||page.dataset.tsb402AnswersSwapped)return;
    const notes=$('.tsb-study-left .tsb-map-note',page),commission=$('.tsb-hu-commission',page);
    const observation=$('#tsbPopulationObservation',page)?.closest('.tsb-field');
    const dense=$('#tsbPopulationDenseArea',page)?.closest('.tsb-field');
    const sparse=$('#tsbPopulationSparseArea',page)?.closest('.tsb-field');
    const overviewGrid=dense?.parentElement===sparse?.parentElement?dense?.parentElement:null;
    const reason=$('#tsbPopulationBoundaryReason',page)?.closest('.tsb-field');
    const support=$('#tsbPopulationLimitation',page)?.closest('.tsb-field');
    if(!notes||!commission||!observation||!overviewGrid||!reason||!support||reason.parentElement!==notes)return;
    // Swap existing answer nodes only. Keep the original map column and canvas untouched.
    notes.insertBefore(observation,reason);
    notes.insertBefore(overviewGrid,reason);
    overviewGrid.classList.add('tsb402-overview-grid');
    commission.append(reason,support);
    const saveButton=$('[data-tsb-action="save-map"]',notes),saveState=$('#tsbMapSaveState',notes);
    if(saveButton)commission.append(saveButton);
    if(saveState)commission.append(saveState);
    page.dataset.tsb402AnswersSwapped='1';
  }

  const mapState={scale:1,x:0,y:0,drag:false,moved:false,suppressClick:false,sx:0,sy:0,ox:0,oy:0};
  function mapImage(){return $('#tsbEvidenceView img')}
  function clampMap(){
    const host=$('#tsbEvidenceView');if(!host)return;
    if(mapState.scale<=1){mapState.x=0;mapState.y=0;return}
    const mx=host.clientWidth*(mapState.scale-1),my=host.clientHeight*(mapState.scale-1);
    mapState.x=Math.max(-mx,Math.min(mx,mapState.x));mapState.y=Math.max(-my,Math.min(my,mapState.y));
  }
  function paintMap(){
    const img=mapImage();if(!img)return;clampMap();
    img.style.transform=`translate(${mapState.x}px,${mapState.y}px) scale(${mapState.scale})`;
    const status=$('#tsb40MapScale');if(status)status.textContent=Math.round(mapState.scale*100)+'%';
    const host=$('#tsbEvidenceView');host?.classList.toggle('is-zoomed',mapState.scale>1);
  }
  function resetMap(){Object.assign(mapState,{scale:1,x:0,y:0,drag:false});paintMap()}
  function zoomMap(next,clientX,clientY){
    const host=$('#tsbEvidenceView'),img=mapImage();if(!host||!img)return;
    const old=mapState.scale;next=Math.max(1,Math.min(5,next));if(next===old)return;
    const rect=host.getBoundingClientRect(),px=(clientX??rect.left+rect.width/2)-rect.left,py=(clientY??rect.top+rect.height/2)-rect.top,ratio=next/old;
    mapState.x=px-(px-mapState.x)*ratio;mapState.y=py-(py-mapState.y)*ratio;mapState.scale=next;paintMap();
  }
  function installMapNavigator(){
    const host=$('#tsbEvidenceView');if(!host||host.dataset.tsb40Panzoom)return;host.dataset.tsb40Panzoom='1';
    const caption=$('#tsbEvidenceSource');if(caption&&!$('#tsbEvidenceNav'))caption.insertAdjacentHTML('afterend','<div class="tsb40-map-nav" id="tsbEvidenceNav"><button type="button" data-tsb40-map="out" aria-label="缩小">−</button><strong id="tsb40MapScale">100%</strong><button type="button" data-tsb40-map="in" aria-label="放大">＋</button><button type="button" data-tsb40-map="reset" aria-label="复位">↺</button><span>滚轮缩放 · 放大后按住地图拖动</span></div>');
    host.addEventListener('wheel',event=>{if(!mapImage())return;event.preventDefault();zoomMap(mapState.scale*(event.deltaY<0?1.16:1/1.16),event.clientX,event.clientY)},{passive:false});
    host.addEventListener('pointerdown',event=>{if(event.button!==0||mapState.scale<=1||!mapImage())return;mapState.drag=true;mapState.moved=false;mapState.sx=event.clientX;mapState.sy=event.clientY;mapState.ox=mapState.x;mapState.oy=mapState.y;host.classList.add('is-dragging');host.setPointerCapture?.(event.pointerId);event.preventDefault()});
    host.addEventListener('pointermove',event=>{if(!mapState.drag)return;const dx=event.clientX-mapState.sx,dy=event.clientY-mapState.sy;if(Math.abs(dx)+Math.abs(dy)>4)mapState.moved=true;mapState.x=mapState.ox+dx;mapState.y=mapState.oy+dy;paintMap()});
    const stop=event=>{if(!mapState.drag)return;mapState.drag=false;if(mapState.moved){mapState.suppressClick=true;setTimeout(()=>{mapState.suppressClick=false},0)}host.classList.remove('is-dragging');host.releasePointerCapture?.(event.pointerId)};
    host.addEventListener('pointerup',stop);host.addEventListener('pointercancel',stop);host.addEventListener('dblclick',resetMap);
    host.addEventListener('click',event=>{if(mapState.suppressClick){event.preventDefault();event.stopImmediatePropagation()}},true);
    $('#tsbEvidenceNav')?.addEventListener('click',event=>{const action=event.target.closest('[data-tsb40-map]')?.dataset.tsb40Map;if(action==='in')zoomMap(mapState.scale*1.25);if(action==='out')zoomMap(mapState.scale/1.25);if(action==='reset')resetMap()});
    new MutationObserver(()=>{const img=mapImage();if(img){img.draggable=false;resetMap()}}).observe(host,{childList:true});
    const img=mapImage();if(img)img.draggable=false;paintMap();
  }

  function ensureGroupReason(){
    const consensus=$('#page-stage3 .tsb-group-consensus');if(!consensus||$('#tsbGroupDirectionReason'))return;
    consensus.insertAdjacentHTML('beforeend','<div class="tsb-field tsb40-group-reason"><label for="tsbGroupDirectionReason">小组讨论后选择这一方向的理由</label><textarea id="tsbGroupDirectionReason" data-tsb-save="tsbGroupDirectionReason" rows="4" placeholder="写下小组引用了哪些地图证据、比较了哪些条件，为什么作出这一选择。"></textarea></div><div class="tsb40-share-submit"><button class="tsb-btn" id="tsbSubmitGroupReason" type="button">提交讨论结论</button><span class="tsb40-submit-state" id="tsbGroupReasonState">提交后，教师可从总署调度台选择优秀案例公开研究。</span></div>');
    try{$('#tsbGroupDirectionReason').value=String(data?.fields?.tsbGroupDirectionReason||'')}catch(_){ }
  }
  function saveGroupReason(){
    const direction=$('#tsbGroupDirection')?.value||'',reason=$('#tsbGroupDirectionReason')?.value.trim()||'';
    if(!direction){notify('请先选择小组最后的迁移方向');return}
    if(reason.length<8){notify('请用一句完整的话写出小组选择理由');return}
    try{if(currentRole!=='student'||!currentName()){notify('请先以学生账号登录');return}data.fields=data.fields||{};data.fields.tsbGroupDirection=direction;data.fields.tsbGroupPosition=direction;data.fields.tsbGroupDirectionReason=reason;save();const s=$('#tsbGroupReasonState');if(s)s.textContent='已提交 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});notify('小组讨论结论已提交，等待总署选择展示')}catch(_){notify('保存失败，请重新登录后再试')}
    renderStudentShowcase();
  }
  function showcaseItems(state=readShared()){
    const list=students(),byName=Object.fromEntries(list.map(s=>[String(s?.name||''),candidate(s)]));
    return state.selected.map(name=>{const live=byName[name],snap=state.snapshots[name];return validCandidate(snap)?snap:live}).filter(validCandidate);
  }
  function myRating(target,state=readShared()){
    const name=currentName();if(!name)return 0;
    try{const own=parse(data?.fields?.tsbShowcaseRatings,{}),v=Number(own?.[target]?.stars??own?.[target]);if(v>=1&&v<=5&&(own?.[target]?.version||'legacy')===(state.snapshots[target]?.version||'legacy'))return v}catch(_){ }
    const v=Number(state.ratings?.[target]?.[name]);return v>=1&&v<=5?v:0;
  }
  function renderStudentShowcase(){
    const consensus=$('#page-stage3 .tsb-group-consensus');if(!consensus)return;
    let panel=$('#tsbShowcasePanelV40');if(!panel){panel=document.createElement('section');panel.id='tsbShowcasePanelV40';panel.className='tsb40-showcase';consensus.insertAdjacentElement('afterend',panel)}
    const state=readShared(),items=showcaseItems(state);
    panel.innerHTML='<div class="tsb40-showcase-head"><div><h3>共享研究席</h3><p>本机演示：显示同一浏览器内总署发布的案例。跨电脑课堂可由教师投屏研究；星评为选做。</p></div><span class="tsb40-showcase-status">'+items.length+' 份待审</span></div>'+(items.length?'<div class="tsb40-showcase-list">'+items.map(item=>{
      const mine=myRating(item.name,state),count=aggregateRatings(item.name,state).count,self=item.name===currentName();
      return'<article class="tsb40-case-card"><div class="tsb40-case-meta"><span class="tsb40-case-name">调查员 '+esc(item.name)+'</span><span class="tsb40-case-direction">'+esc(item.direction)+'</span></div><p class="tsb40-case-reason">'+esc(item.reason)+'</p><div class="tsb40-rating" data-target="'+esc(item.name)+'"><span class="tsb40-rating-label">认同度</span>'+[1,2,3,4,5].map(n=>'<button class="tsb40-star '+(n<=mine?'is-on':'')+'" type="button" data-stars="'+n+'" aria-label="'+n+'星" '+(self?'disabled':'')+'>★</button>').join('')+'<span class="tsb40-rating-note">'+(self?'自己的案例不参与评分':mine?'你已评 '+mine+' 星，可修改':'1星不认同 · 5星非常认同')+' · 已有 '+count+' 人评分</span></div></article>'
    }).join('')+'</div>':'<div class="tsb40-showcase-empty">尚无公开案例。完成小组判断后可继续下一案卷，无需等待星评。</div>');
  }
  function rateCase(target,stars){
    const rater=currentName();if(!rater){notify('请先以学生账号登录');return}if(target===rater){notify('自己的案例不参与评分');return}
    stars=Number(stars);if(stars<1||stars>5)return;
    const state=readShared();if(typeof currentRole==='undefined'||currentRole!=='student'||!state.selected.includes(target))return;(state.ratings[target]||(state.ratings[target]={}))[rater]=stars;writeShared(state);
    try{data.fields=data.fields||{};const mine=parse(data.fields.tsbShowcaseRatings,{});mine[target]={stars,version:state.snapshots[target]?.version||'legacy',updatedAt:new Date().toISOString()};data.fields.tsbShowcaseRatings=mine;save()}catch(_){ }
    renderStudentShowcase();notify('已提交 '+stars+' 星认同度');
  }

  function teacherCandidates(){return students().map(candidate).filter(validCandidate)}
  function renderTeacherShowcase(){
    const page=$('#page-teacher');if(!page?.classList.contains('tsb39-dispatch'))return;
    const selectedCourse=$('#teacherCourseFilter')?.value||'';if(!['专题一·第一课时','topic1_lesson1'].includes(selectedCourse)){$('#tsbShowcaseAdminV40')?.remove();return}
    const anchor=$('#tsbDispatchPanelV39',page);if(!anchor)return;
    let panel=$('#tsbShowcaseAdminV40',page);if(!panel){panel=document.createElement('section');panel.id='tsbShowcaseAdminV40';panel.className='tsb40-showcase-admin';anchor.insertAdjacentElement('afterend',panel)}
    const state=readShared(),list=teacherCandidates();
    const signature=JSON.stringify([list,state]);if(panel.dataset.signature===signature)return;panel.dataset.signature=signature;
    panel.innerHTML='<div class="tsb40-admin-head"><div><h3>总署精选 · 学生端共享研究</h3><p>本机演示：建议勾选两例，点击更新后在同一浏览器内展示。跨电脑同步需要服务器支持；课堂可投屏研究。</p></div><span class="tsb40-admin-count">已展示 '+state.selected.length+' 份</span></div><div class="tsb40-admin-actions"><button class="btn" id="tsbPublishShowcaseV40" type="button">更新学生端展示</button><span class="tsb40-admin-hint">学生可评1—5星，5星表示非常认同；同一学生对同一案例只保留最新评分。</span></div>'+(list.length?'<div class="tsb40-admin-list">'+list.map(item=>{const stats=aggregateRatings(item.name,state),checked=(teacherDraft||new Set(state.selected)).has(item.name),dist=stats.distribution.map((n,i)=>(i+1)+'星 '+n).join(' · ');return'<article class="tsb40-admin-row"><div class="tsb40-admin-main"><label class="tsb40-admin-student"><input type="checkbox" data-tsb40-pick="'+esc(item.name)+'" '+(checked?'checked':'')+'><span>'+esc(item.name)+'</span><span class="tsb40-admin-direction">'+esc(item.direction)+'</span></label><p class="tsb40-admin-reason">'+esc(item.reason)+'</p></div><div class="tsb40-admin-score"><b>'+(stats.count?stats.average.toFixed(1)+' / 5':'暂无评分')+'</b><span>'+stats.count+' 人参与</span><small>'+dist+'</small></div></article>'}).join('')+'</div>':'<div class="tsb40-admin-empty">还没有学生提交完整的“小组方向＋选择理由”。</div>');
  }
  function publishTeacherSelection(){
    if(typeof currentRole==='undefined'||currentRole!=='teacher')return;
    const chosen=$$('#tsbShowcaseAdminV40 [data-tsb40-pick]:checked').map(x=>x.dataset.tsb40Pick),list=teacherCandidates(),state=readShared();state.selected=chosen;const previous=state.snapshots;state.snapshots={};teacherDraft=null;
    list.forEach(item=>{if(chosen.includes(item.name)){const old=previous[item.name],unchanged=old&&old.direction===item.direction&&old.reason===item.reason;state.snapshots[item.name]={...item,version:unchanged?(old.version||'legacy'):new Date().toISOString()};if(!unchanged)delete state.ratings[item.name]}});writeShared(state);
    renderTeacherShowcase();notify(chosen.length?'已在本机发布 '+chosen.length+' 份案例':'已撤下全部共享案例');
  }
  function wrapTeacherRender(){
    try{if(typeof window.renderTeacher!=='function'||window.renderTeacher.__tsb40Wrapped)return;const original=window.renderTeacher;const wrapped=function(...args){const result=original.apply(this,args);setTimeout(renderTeacherShowcase,90);return result};wrapped.__tsb40Wrapped=true;window.renderTeacher=wrapped}catch(_){ }
  }
  function restoreNewField(){try{const el=$('#tsbGroupDirectionReason');if(el&&!el.value)el.value=String(data?.fields?.tsbGroupDirectionReason||'')}catch(_){ }}
  function refreshCurrentView(){
    arrangeDossierTwo();installMapNavigator();ensureGroupReason();restoreNewField();
    try{if(currentRole==='teacher')renderTeacherShowcase();else renderStudentShowcase()}catch(_){ }
  }
  function init(){
    arrangeDossierTwo();installMapNavigator();ensureGroupReason();restoreNewField();renderStudentShowcase();wrapTeacherRender();setTimeout(renderTeacherShowcase,140);
    document.addEventListener('click',event=>{
      if(event.target.closest('#tsbSubmitGroupReason'))saveGroupReason();
      const star=event.target.closest('.tsb40-star[data-stars]');if(star)rateCase(star.closest('[data-target]')?.dataset.target,star.dataset.stars);
      if(event.target.closest('#tsbPublishShowcaseV40'))publishTeacherSelection();
      if(event.target.closest('[data-nav],[data-tsb-stage],[data-tsb-case]'))setTimeout(refreshCurrentView,120);
    });
    document.addEventListener('change',event=>{if(event.target.matches('[data-tsb40-pick]'))teacherDraft=new Set($$('#tsbShowcaseAdminV40 [data-tsb40-pick]:checked').map(x=>x.dataset.tsb40Pick));if(event.target.id==='teacherCourseFilter')setTimeout(renderTeacherShowcase,100)});
    document.addEventListener('click',event=>{
      const finish=event.target.closest('[data-tsb-action="finish-stage3"]');if(!finish)return;
      const direction=$('#tsbGroupDirection')?.value||'',reason=$('#tsbGroupDirectionReason')?.value.trim()||'';
      if(direction&&reason.length>=8)return;
      event.preventDefault();event.stopImmediatePropagation();notify(direction?'请先写下小组讨论后选择这一方向的理由':'请先完成小组迁移方向和选择理由');
    },true);
    GeoMindLocal.onChange(event=>{if(event.key===SHARED_KEY||String(event.key||'').startsWith(STUDENT_KEY_PREFIX)){renderStudentShowcase();setTimeout(renderTeacherShowcase,30)}});
    window.addEventListener('geomind-tsb-showcase-v40',()=>{renderStudentShowcase();setTimeout(renderTeacherShowcase,30)});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){restoreNewField();renderStudentShowcase();setTimeout(renderTeacherShowcase,30)}});
    setInterval(()=>{if($('#page-stage3:not(.hidden)'))renderStudentShowcase();if($('#page-teacher:not(.hidden)'))renderTeacherShowcase()},5000);
  }
  window.GeoMindCase001V40={version:VERSION,readShared,aggregateRatings,arrangeDossierTwo,installMapNavigator,renderStudentShowcase,renderTeacherShowcase};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,80),{once:true});else setTimeout(init,80);
})();
