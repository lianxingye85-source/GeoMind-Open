/* Lesson 7 R64: source-integrated teaching components. No student image upload. */
(()=>{'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='/assets/lesson7-r64/';
const maps=[{asset:base+'image12.jpeg',name:'全球航线网络',note:'历史航线可视化：观察网络形态，不代表当前流量'}, {asset:base+'image1.png',name:'航道与咽喉',note:'比较主要航线与狭窄通道的位置'}, {asset:'/assets/c56ee5eb52af15579249.png',name:'南海及周边',note:'从全球网络回到区域海陆关系'}, {asset:'/assets/999f041e003ffac960b7.png',name:'岛屿与陆地',note:'观察岛屿、周边陆地与海域的关系'}, {asset:'/assets/88624b7c530e69b040c8.png',name:'东亚海域',note:'比较南海、东海与西太平洋的位置关系'}];
const legacy=['/assets/c56ee5eb52af15579249.png','/assets/999f041e003ffac960b7.png','/assets/88624b7c530e69b040c8.png'];
const rec=()=>window.L7Data?.get(), persist=()=>window.L7Data?.persist();
const owner=()=>typeof currentUser!=='undefined'?currentUser:'';
const st={i:0,zoom:1,x:0,y:0,mode:'mark',bound:false,account:null,drag:null};
function marks(){return rec()?.maps?.l1OpenMarks||[]}
const assetOf=m=>m.asset||legacy[m.fig||0];
function showMarks(host,points,w,h){host.setAttribute('viewBox',`0 0 ${w} ${h}`);host.innerHTML=points.map((m,i)=>`<g><circle cx="${m.x*w}" cy="${m.y*h}" r="10" fill="#ffe174" stroke="#7c351e" stroke-width="2"/><text x="${m.x*w+14}" y="${m.y*h-12}" fill="#fff" stroke="#153b4a" stroke-width="3" paint-order="stroke" font-size="18" font-weight="700">${i+1}</text></g>`).join('')}
function draw(){const plane=$('l7MapPlane'),svg=$('l7MapMarks');if(!plane||!svg)return;const points=marks().filter(m=>assetOf(m)===maps[st.i].asset);showMarks(svg,points,plane.offsetWidth||1000,plane.offsetHeight||600);
 document.querySelectorAll('[data-l7-map="undo"],[data-l7-map="clear"]').forEach(button=>button.disabled=!points.length);
 $('l7MarkCount').textContent=`本图 ${points.length} 处 · 共 ${marks().length} 处`}
function transform(){const p=$('l7MapPlane');if(p)p.style.transform=`translate(${st.x}px,${st.y}px) scale(${st.zoom})`}
function fit(reset=true){const vp=$('l7Viewport'),im=$('l7MapImage'),p=$('l7MapPlane');if(!vp?.clientWidth||!im?.naturalWidth)return;const ratio=Math.min((vp.clientWidth-24)/im.naturalWidth,(vp.clientHeight-24)/im.naturalHeight);p.style.width=(im.naturalWidth*ratio)+'px';p.style.height=(im.naturalHeight*ratio)+'px';p.style.left=(vp.clientWidth-im.naturalWidth*ratio)/2+'px';p.style.top=(vp.clientHeight-im.naturalHeight*ratio)/2+'px';if(reset){st.zoom=1;st.x=st.y=0}transform();draw()}
function mapAt(i){st.i=i;$('l7MapImage').src=maps[i].asset;$('l7MapCaption').textContent=maps[i].note;document.querySelectorAll('#l7MapTabs button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));fit();if(rec()){const d=rec();d.mapViews??=[];const item={asset:maps[i].asset,caption:maps[i].name,time:new Date().toISOString()};if(d.mapViews.at(-1)?.asset!==item.asset){d.mapViews.push(item);persist()}}}
function initMap(){if(st.bound||!$('l7Viewport'))return;st.bound=true;$('l7MapTabs').innerHTML=maps.map((m,i)=>`<button type="button" data-l7-tab="${i}" aria-pressed="${i===0}">${m.name}</button>`).join('');$('l7MapImage').addEventListener('load',()=>fit());$('l7Map').addEventListener('click',e=>{const t=e.target.closest('[data-l7-tab]');if(t){mapAt(Number(t.dataset.l7Tab));return}const b=e.target.closest('[data-l7-map]');if(!b)return;const a=b.dataset.l7Map;
if(a==='in'||a==='out'){st.zoom=Math.max(.35,Math.min(6,st.zoom*(a==='in'?1.2:1/1.2)));transform()}
if(a==='fit')fit();if(a==='fullscreen'){if(document.fullscreenElement)document.exitFullscreen();else $('l7Map').requestFullscreen?.().catch(()=>window.toast?.('可使用浏览器全屏查看'))}
if(a==='mark'||a==='pan'){st.mode=a;['mark','pan'].forEach(k=>document.querySelector(`[data-l7-map="${k}"]`).setAttribute('aria-pressed',String(a===k)));$('l7Viewport').style.cursor=a==='mark'?'crosshair':'grab'}
if(a==='clear'||a==='undo'){const d=rec();if(!d)return;const all=marks().slice();if(a==='clear')d.maps.l1OpenMarks=all.filter(m=>assetOf(m)!==maps[st.i].asset);else{const n=all.findLastIndex(m=>assetOf(m)===maps[st.i].asset);if(n>=0)all.splice(n,1);d.maps.l1OpenMarks=all}persist();draw()}});
const vp=$('l7Viewport');vp.addEventListener('wheel',e=>{e.preventDefault();st.zoom=Math.max(.35,Math.min(6,st.zoom*(e.deltaY<0?1.1:1/1.1)));transform()},{passive:false});vp.addEventListener('pointerdown',e=>{if(e.button!==0)return;st.drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:st.x,oy:st.y,moved:false};vp.setPointerCapture(e.pointerId)});vp.addEventListener('pointermove',e=>{const g=st.drag;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.hypot(dx,dy)>5)g.moved=true;if(st.mode==='pan'&&g.moved){st.x=g.ox+dx;st.y=g.oy+dy;transform()}});vp.addEventListener('pointerup',e=>{const g=st.drag;st.drag=null;if(!g||g.moved||st.mode!=='mark')return;const r=$('l7MapPlane').getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(x<0||x>1||y<0||y>1)return;const d=rec();if(!d)return;d.maps.l1OpenMarks??=[];d.maps.l1OpenMarks.push({x,y,asset:maps[st.i].asset,fig:st.i,type:'observe',schema:'image-normalized-v1',time:new Date().toISOString()});persist();draw()});vp.addEventListener('pointercancel',()=>{st.drag=null});new ResizeObserver(()=>fit(false)).observe(vp);document.addEventListener('fullscreenchange',()=>requestAnimationFrame(()=>fit()));mapAt(0)}
const quiz=[['从领海基线起，领海宽度最多可以达到多少海里？',['12海里','24海里','200海里'],0,'领海宽度最多为12海里；24海里是毗连区外缘的距离上限。'],['外国商船进入某国专属经济区，是否就不能继续正常航行？',['是，专属经济区禁止其他国家船舶航行','否，其他国家依法享有航行自由'],1,'专属经济区并非领海。资源开发等权利与航行自由要分别理解。'],['所有高潮时露出海面的岩礁，都可以产生200海里专属经济区吗？',['可以','不一定'],1,'不能维持人类居住或其本身经济生活的岩礁，没有专属经济区或大陆架。'],['地图显示一片海域可能位于两个国家的专属经济区主张范围内，可以直接确定两国边界吗？',['可以，把距离平均分开就行','不可以，还需要依据相关国际法规则划界'],1,'距离只能帮助识别可能的重叠；划界需要依据国际法，以达成公平解决。']];
function marine(){const d=rec();if(!d)return null;d.marine64??={distance:8,quiz:{},quizHistory:[]};return d.marine64}
function renderQuiz(){const m=marine();if(!m||!$('l7Quiz'))return;$('l7Quiz').innerHTML=quiz.map((q,i)=>`<fieldset><legend>${i+1}. ${q[0]}</legend>${q[1].map((a,k)=>`<label><input type="radio" name="l7q${i}" value="${k}" ${m.quiz[i]===k?'checked':''}>${a}</label>`).join('')}<p id="l7qfeedback${i}" class="l7-feedback" ${m.quiz[i]===undefined?'hidden':''}>${m.quiz[i]===q[2]?'判断正确。':'再想一想。'}${q[3]}</p></fieldset>`).join('');updateQuiz();}
function updateQuiz(){const m=marine();if(!m)return;let score=0;quiz.forEach((q,i)=>{const k=m.quiz[i],f=$('l7qfeedback'+i);if(k===q[2])score++;if(f){f.hidden=k===undefined;f.textContent=(k===q[2]?'判断正确。':'再想一想。')+q[3]}});m.quizScore=score;$('l7QuizResult').textContent=`已作答 ${Object.keys(m.quiz).length} / 4 · 答对 ${score} / 4`}
// Piecewise horizontal scale gives the narrow 12/24 nm zones room for direct dragging.
function dx(d){if(d<0)return 120+d*5;if(d<=12)return 120+d*10;if(d<=24)return 240+(d-12)*10;if(d<=200)return 360+(d-24)*400/176;return 760+(d-200)*3}
function distance(x){if(x<120)return (x-120)/5;if(x<240)return (x-120)/10;if(x<360)return 12+(x-240)/10;if(x<760)return 24+(x-360)*176/400;return 200+(x-760)/3}
function seaHTML(){return `<svg id="l7SeaSvg" viewBox="0 0 960 330" role="img" aria-label="海洋空间与海底剖面"><rect width="960" height="330" fill="#e9f5f8"/><path d="M0 80 H50 L80 130 L120 150 V300 H0Z" fill="#b7b485"/><rect x="80" y="130" width="40" height="65" fill="#6ca7a8"/><rect x="120" y="130" width="120" height="65" fill="#62b9d1"/><rect x="240" y="130" width="120" height="65" fill="#91cfdd"/><rect x="360" y="130" width="400" height="65" fill="#b4dfe6"/><path d="M80 195 L180 202 L300 213 L400 248 L580 274 L960 290 V330 H80Z" fill="#b09b71"/><g fill="#163f4b" font-size="18" font-family="sans-serif"><text x="15" y="60">陆地</text><text x="70" y="110">内水</text><text x="146" y="165">领海</text><text x="260" y="165">毗连区</text><text x="450" y="165">专属经济区</text><text x="792" y="165">公海水域</text><text x="160" y="310">大陆架权利指向海床与底土；外缘须依法确定</text></g><path d="M120 40V255M240 120V215M360 120V245M760 40V290" stroke="#244e5c" stroke-dasharray="5 5" fill="none"/><g font-size="17" fill="#153e4c"><text x="105" y="32">基线 0</text><text x="227" y="105">12</text><text x="347" y="105">24</text><text x="743" y="32">200 海里</text></g><path d="M240 60H760" stroke="#255a6b" stroke-width="2"/><text x="365" y="51" fill="#255a6b" font-size="17">专属经济区：领海外侧至最多200海里</text><g id="l7Ship" transform="translate(200 118)" tabindex="0" role="slider" aria-label="船只距基线距离" aria-valuemin="-10" aria-valuemax="260"><circle r="31" fill="#f7cc69" opacity=".25"/><path d="M-21 -2H23L14 10H-12Z" fill="#804230"/><path d="M-6 -20H7V-2H-6Z" fill="#fff" stroke="#315a63"/><path d="M0 -28V-20" stroke="#315a63"/></g></svg><label for="l7Distance">船只距基线 <output id="l7DistanceValue"></output></label><input type="range" id="l7Distance" min="-10" max="260" step="1" value="8"><div id="l7ZoneInfo" aria-live="polite" class="l7-zone-info"></div><p class="l7-note">毗连区可与专属经济区重叠，针对海关、财政、移民、卫生事项实行特定管制；不是额外增加24海里领海。</p>`}
function updateSea(d,save=false){d=Math.max(-10,Math.min(260,Math.round(d)));$('l7Ship')?.setAttribute('transform',`translate(${dx(d)} 118)`);$('l7Ship')?.setAttribute('aria-valuenow',String(d));if($('l7Distance'))$('l7Distance').value=d;if($('l7DistanceValue'))$('l7DistanceValue').textContent=d<0?`基线内侧 ${-d} 海里`:`${d} 海里`;
let title,text;if(d<0){title='内水';text='位于领海基线向陆一侧；沿海国享有主权。'}else if(d<=12){title='领海';text='从基线向外最多12海里。主权及于水域、上空、海床与底土，外国船舶依法享有无害通过权。'}else if(d<=24){title='专属经济区中的毗连区';text='毗连区外缘最多距基线24海里，沿海国可以行使特定事项的必要管制；并不享有与领海相同的完整主权。'}else if(d<=200){title='专属经济区';text='沿海国对资源勘探、开发、养护和管理等享有主权权利，并有特定管辖权；其他国家依法享有航行自由。'}else{title='专属经济区以外的水域';text='本示意中为公海。下面的海床仍可能属于依法确定的延伸大陆架；不能仅凭船到达200海里外，就把海床也判为国际海底区域。'}if($('l7ZoneInfo'))$('l7ZoneInfo').innerHTML=`<strong>${title}</strong><p>${text}</p>`;if(save){const m=marine();if(m){m.distance=d;m.updatedAt=new Date().toISOString();persist()}}}
function bindSea(){let moving=false;const svg=$('l7SeaSvg'),ship=$('l7Ship');const point=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return distance(p.x)};ship.addEventListener('pointerdown',e=>{moving=true;ship.setPointerCapture(e.pointerId);e.preventDefault()});ship.addEventListener('pointermove',e=>{if(moving)updateSea(point(e))});ship.addEventListener('pointerup',e=>{if(!moving)return;moving=false;updateSea(point(e),true)});ship.addEventListener('pointercancel',()=>{moving=false});ship.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const d=Number($('l7Distance').value);updateSea(e.key==='Home'?-10:e.key==='End'?260:d+(e.key==='ArrowLeft'?-1:1),true)});$('l7Distance').addEventListener('input',e=>updateSea(+e.target.value));$('l7Distance').addEventListener('change',e=>updateSea(+e.target.value,true))}
function updateEvidence(){const n=Object.keys(rec()?.evidence||{}).length;if($('l7EvidenceCount'))$('l7EvidenceCount').textContent=`已保存 ${n} / 3 组证据`}
function next(n){if(!window.L7Data?.classOpen(n)){window.toast?.('本步已记录，请等待教师开放下一步');return}window.openDefStep(1,n);requestAnimationFrame(()=>{const c=document.querySelector('#platform .content');if(c)c.scrollTop=0;})}
function archive(brief){if(typeof data==='undefined')return;data.investigationCasesV43??={};const j=data.investigationCasesV43['007']??={};j.report={caseId:'CASE 007',course:'专题四·第一课时',title:'一片海的重要性从何而来？',investigator:owner()||'教师演示',signedAt:brief.time,conclusion:brief.conclusion,evidence:brief.evidence,uncertainty:brief.unresolved,revision:'',schemaVersion:'7.64'};j.draft={conclusion:brief.conclusion,evidence:brief.evidence,uncertainty:brief.unresolved}}
function mapFigures(points){points=points.filter(m=>Number.isFinite(m.x)&&Number.isFinite(m.y)&&m.x>=0&&m.x<=1&&m.y>=0&&m.y<=1);return [...new Set(points.map(assetOf))].filter(asset=>maps.some(m=>m.asset===asset)).map(asset=>`<figure class="l7-saved-map"><div class="l7-saved-image"><img loading="lazy" src="${esc(asset)}" alt="学生标记地图"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none">${points.filter(m=>assetOf(m)===asset).map((m,i)=>`<circle cx="${m.x*1000}" cy="${m.y*1000}" r="10" fill="#ffd34e" stroke="#943b26" stroke-width="4" vector-effect="non-scaling-stroke"/>`).join('')}</svg></div><button type="button" data-l7-export="${esc(asset)}">下载标记 PNG</button></figure>`).join('')}
function complete(){const d=rec();if(!d)return;$('l7Finished').hidden=false;$('l7FinalMaps').innerHTML=mapFigures(d.maps?.l1OpenMarks||[]);$('l7FinalMaps').querySelectorAll('[data-l7-export]').forEach(b=>b.onclick=()=>exportMap(b.dataset.l7Export,marks(),owner()));}
function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=window.GeoMindExportName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
async function mapPNG(asset, points) {
  if (!maps.some(m => m.asset === asset)) throw Error('底图不在本课图集');
  const image = new Image();
  image.src = asset;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  try {
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const radius = Math.max(8, canvas.width / 90);
    ctx.font = `bold ${radius * 2}px sans-serif`;
    points.filter(m => assetOf(m) === asset).forEach((m, i) => {
      if (![m.x, m.y].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) {
        throw Error('标记坐标无效，原始坐标已保留');
      }
      const x = m.x * canvas.width, y = m.y * canvas.height;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#ffdf70';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#723727';
      ctx.stroke();
      ctx.fillStyle = '#713121';
      ctx.fillText(i + 1, x + radius + 2, y - radius);
    });
    const result = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!result) throw Error('地图生成失败');
    return result;
  } finally {
    canvas.width = canvas.height = 1;
  }
}
function mapExports(points) {
  return [...new Set(points.map(assetOf))].map(asset => ({
    name: maps.find(m => m.asset === asset)?.name || '待核对底图',
    render: () => mapPNG(asset, points)
  }));
}
async function exportMap(asset, points, name) {
  try {
    const blob = await mapPNG(asset, points);
    const student = String(name || 'student').replace(/[^\w\u4e00-\u9fff-]/g, '_');
    download(blob, `${student}_lesson7_${maps.findIndex(m => m.asset === asset)}.png`);
  } catch (error) {
    window.toast?.('地图导出未完成：' + error.message);
  }
}
function downloadReport(){const d=rec();if(!d?.fields?.briefConclusion)return window.toast?.('请先提交调查简报');const f=d.fields;download(new Blob(['\ufeff第七课时：一片海的重要性从何而来？\n\n学生：'+owner()+'\n最初问题：'+(f.openingOriginal?.rawQuestion||f.rawQuestion||'')+'\n\n我的判断\n'+f.briefConclusion+'\n\n证据\n'+(f.briefEvidence||'')+'\n\n继续调查\n'+(f.unresolved||'')],{type:'text/plain;charset=utf-8'}),'第七课时_调查简报.txt')}
function restore(){window.L7Quiz66?.restore();initMap();if(st.account!==owner()||st.record!==rec()){st.account=owner();st.record=rec();st.i=0;st.zoom=1;st.x=st.y=0;if($('l7MapImage'))$('l7MapImage').src=maps[0].asset;renderQuiz()}const m=marine();if(m&&$('l7Ship'))updateSea(m.distance??8);if($('l7Quiz')&&!$('l7Quiz').children.length)renderQuiz();draw();updateEvidence();if($('l7Finished')){$('l7Finished').hidden=!rec()?.completed.includes('brief');if(rec()?.completed.includes('brief'))complete()}requestAnimationFrame(()=>fit(false))}
function imageDialog(){const d=document.createElement('dialog');d.id='l7ImageDialog';d.innerHTML='<button type="button" class="l7-dialog-close">关闭 ×</button><img alt="放大图件">';document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});document.addEventListener('click',e=>{const b=e.target.closest('[data-l7-image]');if(!b)return;d.querySelector('img').src=b.dataset.l7Image;d.showModal()})}
function teacherInstall(){const old=window.viewStudentAnswersV49;if(typeof old!=='function'||old.__l764)return;const wrap=function(name){const out=old.apply(this,arguments);if($('teacherCourseFilter')?.value!=='专题四·第一课时')return out;const student=window.getAllStudents?.().find(x=>x.name===name),points=student?.defense?.l1?.maps?.l1OpenMarks||[];const host=$('studentAnswerContent');if(!host||!points.length)return out;$('l7TeacherMaps')?.remove();const sec=document.createElement('section');sec.id='l7TeacherMaps';sec.innerHTML='<h3>学生地图标记 · 按原底图还原</h3>'+mapFigures(points);host.append(sec);sec.querySelectorAll('[data-l7-export]').forEach(b=>b.onclick=()=>exportMap(b.dataset.l7Export,points,name));return out};wrap.__l764=true;window.viewStudentAnswersV49=wrap}
function init(){if(!$('l7SeaDemo')||$('l7SeaDemo').dataset.ready)return;$('l7SeaDemo').dataset.ready='1';$('l7SeaDemo').innerHTML=seaHTML();bindSea();renderQuiz();$('l7Quiz').addEventListener('change',e=>{if(e.target.type!=='radio')return;const i=Number(e.target.name.slice(3)),m=marine();if(!m)return;const answer=Number(e.target.value);m.quiz[i]=answer;m.quizHistory.push({question:i+1,answer,correct:answer===quiz[i][2],time:new Date().toISOString()});m.updatedAt=new Date().toISOString();updateQuiz();persist()});imageDialog();restore();setTimeout(teacherInstall,0)}
window.L7={init,restore,next,updateEvidence,archive,complete,downloadReport,exportMap,mapExports,fit,version:66,finishEvidence(){if(Object.keys(rec()?.evidence||{}).length<2)return window.toast?.('请先保存任意两组证据');next(4)},resetQuiz(){const m=marine();if(!m)return;m.quiz={};m.quizHistory.push({event:'reset',time:new Date().toISOString()});renderQuiz();persist()}};
})();
