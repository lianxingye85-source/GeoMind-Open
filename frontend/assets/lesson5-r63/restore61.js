/* R61 restores the original lesson's DOM, translations and tasks.
 * Original handlers remain attached. A scoped adapter stores only this lesson. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),M=window.GeoMindLesson5Maps;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const course='专题三·第一课时';
  let mounted=false,restoring=false,captureTimer=0,lastCompleted='',hydrated=false;
  const active=()=>{try{return Number(currentLesson)===3&&currentRole==='student'&&!!currentUser}catch{return false}};
  function prepareTerrain(h){
    if(h.terrainBase61===M.BASE)return;
    const names=['detailedTerrainPoints','schemeRoutePoints','excavationRoutePoints','profilePoints','route'];
    const old=Object.fromEntries(names.filter(k=>Array.isArray(h[k])&&h[k].length).map(k=>[k,clone(h[k])]));
    if(Object.keys(old).length){h.terrainArchive61??=[];h.terrainArchive61.push({base:'/assets/23741e7206399ec84a94.jpg',width:1080,height:738,points:old,fields:clone(h.fields||{})});for(const k of names)h[k]=[]}
    h.terrainBase61=M.BASE;
  }
  function capture(formal=false){
    if(restoring||!hydrated||!active()||!window.GeoMindLesson5?.ready())return false;
    const h=window.GeoMindHuaiheOriginal61?.capture?.()||ensureHuaiheData();
    for(const el of document.querySelectorAll('.l5-restored61 textarea[id]'))if(el.id.startsWith('huaihe'))h.fields[el.id]=el.value;
    try{h.contours=clone(huaiheContourLines||[]);h.flowArrows=clone(huaiheFlowArrows||[]);h.roughDraft61=clone(huaiheCurrentContour||[])}catch{}
    if(data.lessonAI?.[course])h.aiHistory61=clone(data.lessonAI[course]);
    const done=JSON.stringify(h.completed||[]),changed=done!==lastCompleted;lastCompleted=done;
    return window.GeoMindLesson5.saveLegacy(h,formal||changed);
  }
  function hydrate(){
    if(!mounted||!window.GeoMindLesson5?.ready())return;
    restoring=true;
    try{
      const saved=window.GeoMindLesson5.legacy();
      if(saved&&(Object.keys(saved.fields||{}).length||(saved.completed||[]).length||saved.terrainBase61))data.huaihe=clone(saved);
      const h=ensureHuaiheData();prepareTerrain(h);lastCompleted=JSON.stringify(h.completed||[]);
      if(h.aiHistory61){data.lessonAI??={};data.lessonAI[course]=clone(h.aiHistory61)}
      restoreHuaihe();window.GeoMindHuaiheOriginal61?.restore();
      try{huaiheCurrentContour=clone(h.roughDraft61||[])}catch{}
      renderArchiveEvidence();renderSandboxHistory();hydrated=true;
    }finally{restoring=false}
    capture(false);
  }
  function opening(){
    const home=$('l5-home');if(!home)return;home.classList.add('l5-case-opening61');
    home.innerHTML=`<div class="case43-home tsb-page tsb-scene-home"><section class="case43-home-sheet"><div class="case43-home-copy"><div class="case43-home-meta">地理时空调查局　／　CASE 005　／　专题三·第一课时</div><h1>淮水为患，<br>出路何在？</h1><div class="case43-kicker">治淮调查 · 从历史水患到地势论证</div><p>20世纪30年代，淮河流域仍面临严重水患。洪水积聚，低洼地区频繁受灾，沿岸民众的生产与生活受到威胁。</p><p>原刊记载，黄河夺淮及泥沙淤积改变了原有水路。淮水下泄困难，洪泽湖、运河与下游低地之间的蓄泄关系，成为治淮必须面对的问题。</p><p>面对水患，人们提出了不同主张：整治旧河道、另辟新河道，或借长江排水。究竟哪种方向更适宜，需要把各自主张放到地势、水情与区域联系中比较。</p><blockquote>读史料、察地势、画路线：怎样为淮河提出有依据的治水方案？</blockquote><p>现在，请沿着胡焕庸治淮研究的思路，查阅原刊与译读，勾画地势，开展模拟和讨论，形成自己的建议。</p><div class="case43-home-label">待签发文书</div><p>治淮勘查复电 · 地势、路线与依据</p></div><div class="case43-home-road"><div class="case43-home-label">办案路线 · 4 份案卷</div>${[['水患探查','历史水情、原刊译读与初步判断'],['水道勘验','数据分类、地势勾画与三向论证'],['出路推演','洪水沙盘、方案执行、会议与修订'],['治淮复电','历史对照、原文阅读与研究反思']].map(([title,sub],i)=>`<button type="button" data-l5-go="${i+1}"><strong>${String(i+1).padStart(2,'0')}</strong><span><b>${title}</b><small>${sub}</small></span></button>`).join('')}</div><footer class="case43-home-foot"><p>先查明历史背景，再提出排水方案。<br>让每一条路线，都能在史料与地势中找到依据。</p><button type="button" class="case43-button" data-l5-go="1">接收委托，打开首卷 →</button></footer></section></div>`;
  }
  function mount(original){
    if(mounted)return;mounted=true;opening();
    original.forEach((nodes,i)=>{
      const root=$('l5-stage-'+(i+1));if(!root)return;
      const restored=document.createElement('div');restored.className='l5-restored61';restored.dataset.originalStage=String(i+1);
      for(const node of nodes){node.style.removeProperty('display');node.classList.remove('case43-superseded');restored.append(node)}
      if(i===0){root.querySelector('.l5-evidence-row')?.remove();root.querySelector('.l5-field')?.before(restored)}
      if(i===1){root.querySelector('.l5-option-tabs')?.before(restored)}
      if(i===2){root.querySelector('.l5-chat')?.before(restored)}
      if(i===3){const comparison=root.querySelector('.l5-comparison');comparison?.querySelectorAll('section')[1]?.remove();comparison?.after(restored)}
      const names=['水患探查','水道勘验','出路推演','治淮复电'];const eyebrow=root.querySelector('header .l5-eyebrow');if(eyebrow)eyebrow.textContent=String(i+1).padStart(2,'0')+' / '+names[i];
    });
    // Reuse all ten original cards and their original translations; no thumbnail clones.
    document.querySelectorAll('.l5-restored61 .archive-image-stage img').forEach(img=>{img.style.removeProperty('height');img.style.removeProperty('max-height')});
    const rawSave=window.save;
    window.save=function(...args){if(active()&&mounted){if(restoring)return;if(capture(false))return}return rawSave?.apply(this,args)};
    document.addEventListener('input',e=>{if(!e.target.closest('.l5-restored61')||!active())return;clearTimeout(captureTimer);captureTimer=setTimeout(()=>capture(false),400)});
    document.addEventListener('change',e=>{if(e.target.closest('.l5-restored61'))capture(false)});
    document.addEventListener('click',e=>{
      if(!e.target.closest('.l5-restored61')||!active())return;
      const button=e.target.closest('button'),action=button?.getAttribute('onclick')||'';
      const formal=/^(submit|save|record|check)/.test(action);
      queueMicrotask(()=>capture(formal));
    });
    window.addEventListener('pagehide',()=>capture(false));
  }
  function show(n){
    if(!mounted)return;
    if(n===4)renderHuaiheResult();
    setTimeout(()=>window.GeoMindHuaiheOriginal61?.refresh(n),80);
  }
  function cleanPoints(points){return (points||[]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)}
  function vector(points,type){
    const ps=cleanPoints(points),strokes=[];
    if(type==='area')for(const p of ps){const ring=Array.from({length:49},(_,i)=>[Math.max(0,Math.min(1,p.x+30/M.W*Math.cos(i*Math.PI/24))),Math.max(0,Math.min(1,p.y+30/M.H*Math.sin(i*Math.PI/24)))]);strokes.push({kind:'solid',color:'#106847',points:ring})}
    else if(ps.length>1)strokes.push({kind:'solid',color:'#c52b30',points:ps.map(p=>[p.x,p.y])});
    if(type!=='area')for(const p of ps)strokes.push({kind:'point',color:'#176d9b',points:[[p.x,p.y]]});
    return {base:M.BASE,strokes};
  }
  function drawings(h){
    if(!h||h.terrainBase61!==M.BASE)return [];
    return [['详细地势圈选','detailedTerrainPoints','area'],['方案执行路线','schemeRoutePoints','route'],['纵剖面选点路线','excavationRoutePoints','route']].filter(([n,k])=>cleanPoints(h[k]).length).map(([name,key,type])=>({name,drawing:vector(h[key],type)}));
  }
  function oldMapPNG(points,area){
    return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=1080;c.height=738;const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);x.strokeStyle='#b42f35';x.fillStyle='#b42f35';x.lineWidth=4;x.font='18px sans-serif';const ps=cleanPoints(points);x.beginPath();ps.forEach((p,i)=>{if(area){x.moveTo(p.x*1080+30,p.y*738);x.arc(p.x*1080,p.y*738,30,0,Math.PI*2)}else i?x.lineTo(p.x*1080,p.y*738):x.moveTo(p.x*1080,p.y*738)});x.stroke();ps.forEach((p,i)=>x.fillText(String(i+1),p.x*1080+10,p.y*738-8));c.toBlob(b=>b?resolve(b):reject(Error('旧图生成失败')),'image/png')};img.onerror=()=>reject(Error('旧底图加载失败'));img.src='/assets/23741e7206399ec84a94.jpg'});
  }
  function teacherDetail(host,h,username){
    if(!h)return;const section=document.createElement('section'),title=document.createElement('h3');title.textContent='原有调查任务 · 史料、勘验、模拟、会议与阅读';section.append(title);
    const done=document.createElement('p');done.textContent='已记录任务：'+(h.completed||[]).join('、');section.append(done);
    for(const [key,v] of Object.entries(h.fields||{})){const p=document.createElement('p');p.className='l5-long-text';let title;try{title=HUAIHE_FIELD_META_V63?.[key]?.[2]}catch{}p.textContent=(title||key)+'：'+(typeof v==='string'?v:JSON.stringify(v));section.append(p)}
    for(const item of drawings(h)){const view=document.createElement('button');view.textContent='查看'+item.name;view.onclick=()=>M.zoom(item.drawing,username+' · '+item.name);const down=document.createElement('button');down.textContent='下载'+item.name+' PNG';down.onclick=async()=>{try{GeoMindLesson5.download(await M.png(item.drawing),username+'-'+item.name+'.png')}catch(e){alert(e.message)}};section.append(view,down)}
    for(const [i,archive] of (h.terrainArchive61||[]).entries()){const note=document.createElement('p');note.textContent='旧底图作图保留（未套用新高清图）';section.append(note);for(const [key,points] of Object.entries(archive.points||{})){if(!cleanPoints(points).length)continue;const button=document.createElement('button');button.textContent='下载旧底图作图 '+key;button.onclick=async()=>{try{GeoMindLesson5.download(await oldMapPNG(points,key==='detailedTerrainPoints'),username+'-旧底图-'+i+'-'+key+'.png')}catch(e){alert(e.message)}};section.append(button)}}
    host.append(section);
  }
  window.GeoMindLesson5Restore61={mount,hydrate,capture,show,prepareTerrain,drawings,teacherDetail};
})();
