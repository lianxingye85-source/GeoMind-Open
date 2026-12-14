(()=>{
const H2V82_PAGE_IDS=['page-huaihe2-home','page-huaihe2-stage1','page-huaihe2-stage2','page-huaihe2-stage3','page-huaihe2-stage4'];
function h2v82Content(){return document.querySelector('#studentApp .main .content')||document.querySelector('.shell .main .content')||document.querySelector('main.content')}
function h2v82MountPages(){
  const content=h2v82Content();if(!content)return false;
  const footer=content.querySelector('.footer-note');
  H2V82_PAGE_IDS.forEach(id=>{const page=document.getElementById(id);if(page&&page.parentElement!==content)content.insertBefore(page,footer||null)});
  return H2V82_PAGE_IDS.every(id=>document.getElementById(id)?.parentElement===content)
}
function h2v82FlattenStages(){
  for(let n=1;n<=4;n++){
    const page=document.getElementById('page-huaihe2-stage'+n),main=page?.querySelector('.huaihe2-maincol'),rail=page?.querySelector('.huaihe2-rightcol');
    if(!main||!rail||rail.dataset.v82Moved)return;
    const cards=[...rail.children];
    if(cards.length){const head=document.createElement('div');head.className='h2v82-material-head';head.textContent='补充材料与后续任务';main.appendChild(head);cards.forEach(card=>main.appendChild(card))}
    rail.dataset.v82Moved='1';rail.remove();
  }
  document.querySelectorAll('#page-huaihe2-stage1 h3,#page-huaihe2-stage2 h3,#page-huaihe2-stage3 h3,#page-huaihe2-stage4 h3').forEach(h=>{
    h.textContent=h.textContent.replace('右栏 · ','').replace('右侧 · ','');
  });
  document.querySelectorAll('#page-huaihe2-stage1 .huaihe2-kicker,#page-huaihe2-stage2 .huaihe2-kicker,#page-huaihe2-stage3 .huaihe2-kicker,#page-huaihe2-stage4 .huaihe2-kicker').forEach(k=>{
    if(/SOURCE DESK|SOURCE COMPARISON/.test(k.textContent))k.textContent='LEARNING MATERIAL';
  });
}
function h2v82RemoveLinks(){
  H2V82_PAGE_IDS.forEach(id=>document.getElementById(id)?.querySelectorAll('a[href]').forEach(a=>{
    const s=document.createElement('span');s.className='h2v82-source-label';s.textContent=(a.textContent||'资料摘要')+' · 已离线内置';a.replaceWith(s);
  }))
}
function h2v82SetNav(){
  if(typeof currentLesson==='undefined'||currentLesson!==5)return;
  const labels=['🔎 <span>关卡1 · 工程后评价</span>','🧩 <span>关卡2 · 流域系统建模</span>','📈 <span>关卡3 · 新问题再生</span>','🧭 <span>关卡4 · 迭代决策</span>'];
  ['nav-stage1','nav-stage2','nav-stage3','nav-stage4'].forEach((id,i)=>{const e=document.getElementById(id);if(e)e.innerHTML=labels[i]});
}
function h2v82Activate(){
  h2v82MountPages();h2v82FlattenStages();h2v82RemoveLinks();document.body.classList.add('huaihe2-v82-active');h2v82SetNav();
}
function h2v82OfflineTiles(containerId){
  const box=document.getElementById(containerId);if(!box)return;
  const src=document.querySelector('#h2TerrainWorld img')?.src||document.querySelector('#h2HistoryReflectionCard img')?.src||'';
  box.innerHTML=src?`<img loading="lazy" decoding="async" class="h2v82-offline-map" alt="离线内置江苏与淮河下游地势图" src="${src}"><span class="h2v82-offline-note">离线地势底图</span>`:'<span class="h2v82-offline-note">离线底图正在初始化</span>';
}
function h2v82PatchNavigation(){
  if(typeof window.setLessonMode==='function'&&!window.setLessonMode.__h2v82){const old=window.setLessonMode;const next=function(lesson){const r=old(lesson);document.body.classList.toggle('huaihe2-v82-active',lesson===5);if(lesson===5){h2v82MountPages();h2v82FlattenStages();h2v82SetNav()}return r};next.__h2v82=true;window.setLessonMode=next}
  if(typeof window.showHuaihe2Page==='function'&&!window.showHuaihe2Page.__h2v82){const old=window.showHuaihe2Page;const next=function(id,btn){h2v82Activate();const r=old(id,btn);const page=document.getElementById('page-'+id);if(page){page.classList.remove('hidden');page.style.display='block'}return r};next.__h2v82=true;window.showHuaihe2Page=next}
  if(typeof window.openCourseHub==='function'&&!window.openCourseHub.__h2v82){const old=window.openCourseHub;const next=function(){document.body.classList.remove('huaihe2-v82-active');return old()};next.__h2v82=true;window.openCourseHub=next}
}
function h2v82Init(){return; /* R73 owns lesson-six layout and source links. */h2v82MountPages();h2v82FlattenStages();h2v82RemoveLinks();h2v82PatchNavigation();if(typeof currentLesson!=='undefined'&&currentLesson===5)h2v82Activate()}
window.h2v82LayoutAudit=function(){const content=h2v82Content();return {contentFound:!!content,pages:H2V82_PAGE_IDS.map(id=>({id,parent:document.getElementById(id)?.parentElement===content,hidden:document.getElementById(id)?.classList.contains('hidden')})),rightRails:document.querySelectorAll('#page-huaihe2-stage1 .huaihe2-rightcol,#page-huaihe2-stage2 .huaihe2-rightcol,#page-huaihe2-stage3 .huaihe2-rightcol,#page-huaihe2-stage4 .huaihe2-rightcol').length,externalMaterialLinks:H2V82_PAGE_IDS.reduce((n,id)=>n+(document.getElementById(id)?.querySelectorAll('a[href^="http"]').length||0),0)}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',h2v82Init,{once:true});else h2v82Init();
})();
