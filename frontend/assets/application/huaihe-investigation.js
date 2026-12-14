/* v6.0 专题三第一课时运行逻辑 */
const HUAIHE_PDFS={chron:"/assets/gm-guide-141.pdf",anlan:"/assets/gm-guide-37.pdf"};
let currentLesson=1,huaiheRouteChoice='',huaiheContourLines=[],huaiheCurrentContour=[],huaiheRoutePoints=[];
function ensureHuaiheData(){
  if(!data.huaihe)data.huaihe={fields:{},completed:[],logs:[],xp:0,contours:[],route:[]};
  if(!data.huaihe.fields)data.huaihe.fields={}; if(!data.huaihe.completed)data.huaihe.completed=[]; if(!data.huaihe.logs)data.huaihe.logs=[];
  return data.huaihe;
}
function saveHuaiheField(k,v){const h=ensureHuaiheData();h.fields[k]=v;h.logs.push({time:new Date().toISOString(),step:k,type:"input",length:String(v).length});save();renderHuaiheProgress();}
function markHuaihe(task,xp){const h=ensureHuaiheData();if(!h.completed.includes(task))h.completed.push(task);h.xp=Math.min(400,h.completed.reduce((s,t)=>s+({problem:60,terrain:90,contours:50,route:40,plan:100,reflection:60}[t]||0),0));save();renderHuaiheProgress();}
function renderHuaiheProgress(){const h=ensureHuaiheData();const xp=h.xp||0;document.querySelectorAll('#huaiheXpText').forEach(e=>e.textContent=xp+' / 400 XP');document.querySelectorAll('#huaiheXpBar').forEach(e=>e.style.width=(xp/4)+'%');const pct=Math.round(xp/4);const a=byId('huaiheCourseProgress');if(a)a.textContent=pct+'% 已完成';const b=byId('huaiheCourseProgressBar');if(b)b.style.width=pct+'%';}
function setLessonMode(lesson){
 currentLesson=lesson; const navs=[...document.querySelectorAll('[id^="nav-stage"]')]; const homeBtn=document.querySelector('.nav-btn[data-page="home"]');
 if(lesson===3){
   if(homeBtn){homeBtn.innerHTML='🏠 <span>治淮课时导览</span>';homeBtn.onclick=()=>showHuaihePage('huaihe-home',homeBtn)}
   const labels=['🌧️ <span>关卡1 · 追问水患</span>','🗺️ <span>关卡2 · 地势分析</span>','🧠 <span>关卡3 · 方案论证</span>','🏗️ <span>关卡4 · 工程复盘</span>'];navs.forEach((n,i)=>n.innerHTML=labels[i]);
   const ai=document.querySelector('.nav-btn[data-page="ai"] span');if(ai)ai.textContent='治淮案卷调查助手';
 }else{
   if(homeBtn){homeBtn.innerHTML='🏠 <span>学习总览</span>';homeBtn.onclick=()=>showPage('home',homeBtn)}
   const labels=['🔎 <span>关卡1 · 自由发问</span>','🧩 <span>关卡2 · 精准提问</span>','🧭 <span>关卡3 · 科研探究</span>','🧭 <span>关卡4 · 提问迁移</span>'];navs.forEach((n,i)=>n.innerHTML=labels[i]);
   const ai=document.querySelector('.nav-btn[data-page="ai"] span');if(ai)ai.textContent='案卷调查助手';
 }
}
const _enterCourseV60=enterCourse;enterCourse=function(n){
 if(n===1){setLessonMode(1);return _enterCourseV60(1)}
 if(n===3){byId('courseHub').classList.add('hidden');byId('courseReturnBtn')?.classList.remove('hidden');setLessonMode(3);showHuaihePage('huaihe-home');restoreHuaihe();renderHuaiheProgress();window.scrollTo(0,0);return}
};
const _openCourseHubV60=openCourseHub;openCourseHub=function(){setLessonMode(1);_openCourseHubV60();renderHuaiheProgress()};
const _openStageV60=openStage;openStage=function(n,btn){if(currentLesson===3)return openHuaiheStage(n,btn);return _openStageV60(n,btn)};

const HUAIHE_LOCAL_VIEW={center:[117.55,33.35],zoom:7};
function lonLatToTile(lon,lat,z){const n=2**z;const x=(lon+180)/360*n;const r=lat*Math.PI/180;const y=(1-Math.asinh(Math.tan(r))/Math.PI)/2*n;return{x,y}}

const HUAIHE_GEO_BOUNDS={west:116.0,east:121.2,south:31.7,north:35.4};
function tilePixel(lon,lat,z){const t=lonLatToTile(lon,lat,z);return{x:t.x*256,y:t.y*256}}
function projectToMap(lon,lat,box){const w=box.clientWidth||900,h=box.clientHeight||580,z=HUAIHE_LOCAL_VIEW.zoom,c=tilePixel(HUAIHE_LOCAL_VIEW.center[0],HUAIHE_LOCAL_VIEW.center[1],z),p=tilePixel(lon,lat,z);return{x:w/2+p.x-c.x,y:h/2+p.y-c.y}}
function svgPath(points,box){return points.map((p,i)=>{const q=projectToMap(p[0],p[1],box);return (i?'L':'M')+q.x.toFixed(1)+' '+q.y.toFixed(1)}).join(' ')}
function renderHuaiheGeoOverlay(svgId,mapId){const svg=byId(svgId),box=byId(mapId)?.querySelector('.tdt-map-shell');if(!svg||!box)return;const w=box.clientWidth||900,h=box.clientHeight||580;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
 const rivers=[
  {n:'淮河',c:'#166f9b',sw:6,p:[[116.05,32.72],[116.6,32.83],[117.1,32.9],[117.65,32.95],[118.15,33.05],[118.48,33.16],[118.67,33.30]]},
  {n:'废黄河故道',c:'#98724d',sw:7,d:'12 8',p:[[117.1,34.65],[117.8,34.55],[118.55,34.42],[119.3,34.35],[120.2,34.28],[120.95,34.2]]},
  {n:'京杭运河',c:'#497f98',sw:4,p:[[118.75,34.25],[119.05,33.75],[119.2,33.25],[119.35,32.75],[119.45,32.25]]},
  {n:'射阳河',c:'#2f91a9',sw:4,p:[[119.15,33.78],[119.55,33.72],[120.05,33.78],[120.55,33.85]]},
  {n:'新洋港',c:'#45a0b1',sw:3,p:[[119.25,33.45],[119.75,33.35],[120.35,33.42]]},
  {n:'里下河水网',c:'#54a3af',sw:3,p:[[119.15,33.25],[119.45,33.05],[119.8,32.9],[120.15,32.75]]},
  {n:'沂河',c:'#3488a3',sw:3,p:[[118.35,35.2],[118.55,34.8],[118.85,34.45]]},
  {n:'沭河',c:'#3488a3',sw:3,p:[[118.8,35.25],[119.05,34.85],[119.35,34.5]]},
  {n:'泗河',c:'#3488a3',sw:3,p:[[116.8,35.2],[117.3,34.8],[117.8,34.5]]}
 ];
 let s='';rivers.forEach(r=>{s+=`<path d="${svgPath(r.p,box)}" fill="none" stroke="${r.c}" stroke-width="${r.sw}" ${r.d?`stroke-dasharray="${r.d}"`:''} stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>`});
 const hz=projectToMap(118.72,33.32,box);s+=`<ellipse cx="${hz.x}" cy="${hz.y}" rx="42" ry="62" fill="rgba(68,151,184,.33)" stroke="#176f99" stroke-width="3"/>`;
 const labels=[['淮河',117.2,32.78],['洪泽湖',118.58,33.28],['废黄河故道',118.45,34.55],['京杭运河',119.05,33.35],['射阳河',120.0,33.72],['里下河水网',119.65,32.95],['黄海',120.9,33.3]];labels.forEach(a=>{const p=projectToMap(a[1],a[2],box);s+=`<text x="${p.x}" y="${p.y}" font-size="14" fill="#1d6078" font-weight="700">${a[0]}</text>`});svg.innerHTML=s}
function mountLocalMap(id){
 const node=byId(id);
 if(!node || node.querySelector('[data-local-map]'))return;
 const image=new Image();
 image.src='/assets/lesson5-r63/jiangsu-hd.jpg';
 image.alt='淮河下游地形原图';image.draggable=false;image.dataset.localMap='1';
 image.style.cssText='width:100%;height:100%;object-fit:contain;position:absolute;inset:0;pointer-events:none';
 node.replaceChildren(image);
}
let huaiheTdtMode='blank';
function setHuaiheTdtLayer(mode){huaiheTdtMode=mode;byId('tdtBlankBtn')?.classList.toggle('active',mode==='blank');byId('tdtTerrainBtn')?.classList.toggle('active',mode==='terrain');mountLocalMap('huaiheTdtTiles');const layer=byId('huaiheTdtTiles');if(layer)layer.style.filter=mode==='blank'?'grayscale(.82) brightness(1.2) contrast(.72)':'none';byId('huaiheTdtStatus').textContent=mode==='terrain'?'江苏高清地形原图 · 真实地势对照':'江苏高清地形原图 · 淡化研究模式';byId('huaiheTerrainCompare')?.classList.toggle('hidden',mode!=='terrain');setTimeout(()=>renderHuaiheGeoOverlay('huaiheGeoOverlay','huaiheContourBox'),80)}
function initHuaiheTdt(){setHuaiheTdtLayer(huaiheTdtMode);mountLocalMap('huaiheRouteTdtTiles');const r=byId('huaiheRouteTdtTiles');if(r)r.style.filter='grayscale(.82) brightness(1.2) contrast(.72)';setTimeout(()=>{renderHuaiheGeoOverlay('huaiheGeoOverlay','huaiheContourBox');renderHuaiheGeoOverlay('huaiheRouteGeoOverlay','huaiheRouteBox')},100)}
function showHuaihePage(id,btn){
 document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));const page=byId('page-'+id);if(page)page.classList.remove('hidden');
 document.querySelectorAll('.nav-btn').forEach(x=>x.classList.remove('active'));if(btn)btn.classList.add('active');
 const titles={'huaihe-home':'淮河治理 · 课时导览','huaihe-stage1':'关卡一 · 追问水患','huaihe-stage2':'关卡二 · 地势分析','huaihe-stage3':'关卡三 · 方案论证','huaihe-stage4':'关卡四 · 工程复盘'};byId('pageTitle').textContent=titles[id]||'淮河治理';window.scrollTo(0,0);
 if(id==='huaihe-stage2')setTimeout(()=>{initHuaiheTdt();initHuaiheContourCanvas()},100);if(id==='huaihe-stage3')setTimeout(()=>{initHuaiheTdt();initHuaiheRouteCanvas()},100);if(id==='huaihe-stage4')renderHuaiheResult();
}
function openHuaiheStage(n,btn){showHuaihePage('huaihe-stage'+n,btn);}
function restoreHuaihe(){const h=ensureHuaiheData();Object.entries(h.fields||{}).forEach(([k,v])=>{const el=byId(k);if(el)el.value=v});huaiheContourLines=h.contours||[];huaiheRoutePoints=h.route||[];huaiheRouteChoice=h.routeChoice||'';renderHuaiheResult();setTimeout(()=>{initHuaiheContourCanvas();initHuaiheRouteCanvas()},100)}

function submitHuaiheQuestion(){const o=(byId('huaiheObservation')?.value||'').trim(),q=(byId('huaiheQuestion')?.value||'').trim(),e=(byId('huaiheEvidenceNeed')?.value||'').trim();if(o.length<4||q.length<4)return toast('请先写下观察和追问');saveHuaiheField('huaiheObservation',o);saveHuaiheField('huaiheQuestion',q);saveHuaiheField('huaiheEvidenceNeed',e);markHuaihe('problem');byId('huaiheStage1Note').textContent='初步判断已提交';toast('已保存到学习记录')}
async function askHuaiheQuestionAI(){const o=(byId('huaiheObservation')?.value||'').trim(),q=(byId('huaiheQuestion')?.value||'').trim(),e=(byId('huaiheEvidenceNeed')?.value||'').trim();if(!o&&!q)return toast('先写下自己的观察或问题');const box=byId('huaiheQuestionAI');box.textContent='AI正在整理问题……';try{const ans=await callAI(`你是高中地理课堂中的研究助手。研究时点限定在1934年以前。学生观察：${o}
学生追问：${q}
学生认为需要的证据：${e}
请保留学生原意，用不超过220字完成三件事：概括主要异常；补充一个可验证的地理变量；整理成一个可通过古籍、地图或高程数据研究的问题。不要透露1950年以后的治理工程，不使用Markdown符号。`,[],'huaihe_question');box.textContent=ans;saveHuaiheField('huaiheQuestionAI',ans)}catch(err){box.textContent='AI调用失败：'+err.message}}
function submitHuaiheStage1(){const p=byId('huaiheProblem').value.trim(),q=byId('huaiheQuestion').value.trim();if(p.length<20||q.length<8)return toast('请先写出较完整的问题判断和追问');markHuaihe('problem');byId('huaiheStage1Note').textContent='已提交，教师后台可查看。';toast('问题判断已保存')}
async function askHuaiheProblemAI(){const p=byId('huaiheProblem').value.trim(),q=byId('huaiheQuestion').value.trim();if(!p&&!q)return toast('请先写下自己的判断');const box=byId('huaiheProblemAI');box.classList.remove('hidden');box.textContent='AI正在检查问题是否可研究……';try{box.textContent=await callAI(`你是高中地理研究教练。学生正在研究1930年代淮河水患。学生判断：${p}\n学生追问：${q}\n请用不超过220字完成：1.指出问题中已经包含的地理变量；2.补充一个关键时空范围或证据要求；3.把朴素问题改成一个可通过古籍高程、水系和地图验证的科学问题。不要直接给出治淮标准答案。`,[],'huaihe_problem');saveHuaiheField('huaiheProblemAI',box.textContent)}catch(e){box.textContent='AI调用失败：'+e.message}}
function canvasPoint(canvas,e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
function resizeCanvas(c){const r=c.getBoundingClientRect(),d=window.devicePixelRatio||1;c.width=Math.max(1,Math.round(r.width*d));c.height=Math.max(1,Math.round(r.height*d));return d}
const contourColors={2:'#7048b6',4:'#2c87b8',6:'#2c9b72',8:'#d29b2a',10:'#d56838',12:'#b33c3c'};
function initHuaiheContourCanvas(){const c=byId('huaiheContourCanvas');if(!c)return;resizeCanvas(c);c.onclick=e=>{const p=canvasPoint(c,e);huaiheCurrentContour.push(p);drawHuaiheContours()};c.ondblclick=e=>{e.preventDefault();finishHuaiheContour()};drawHuaiheContours()}
function drawHuaiheContours(){const c=byId('huaiheContourCanvas');if(!c)return;const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);const draw=(o)=>{if(!o.points.length)return;ctx.strokeStyle=contourColors[o.level]||'#c33';ctx.lineWidth=4*(window.devicePixelRatio||1);ctx.beginPath();o.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.font=(14*(window.devicePixelRatio||1))+'px sans-serif';ctx.fillText(o.level+'m',o.points[0].x+6,o.points[0].y-6)};huaiheContourLines.forEach(draw);draw({level:byId('huaiheContourLevel')?.value||4,points:huaiheCurrentContour})}
function finishHuaiheContour(){if(huaiheCurrentContour.length>1)huaiheContourLines.push({level:byId('huaiheContourLevel').value,points:[...huaiheCurrentContour]});huaiheCurrentContour=[];drawHuaiheContours()}
function undoHuaiheContour(){if(huaiheCurrentContour.length)huaiheCurrentContour.pop();else huaiheContourLines.pop();drawHuaiheContours()}
function resetHuaiheContours(){huaiheContourLines=[];huaiheCurrentContour=[];drawHuaiheContours()}
function saveHuaiheContours(){finishHuaiheContour();const h=ensureHuaiheData();h.contours=huaiheContourLines;markHuaihe('contours');toast('等高线草图已保存')}
function submitHuaiheTerrain(){const v=byId('huaiheTerrainFinding').value.trim();if(v.length<25)return toast('请先写出地势判断');saveHuaiheContours();markHuaihe('terrain');byId('huaiheStage2Note').textContent='地势判断已提交。';toast('地势分析成果已提交')}
function selectHuaiheRoute(el,key){document.querySelectorAll('.route-option').forEach(x=>x.classList.remove('selected'));el.classList.add('selected');huaiheRouteChoice=key;ensureHuaiheData().routeChoice=key;save()}
function initHuaiheRouteCanvas(){const c=byId('huaiheRouteCanvas');if(!c)return;resizeCanvas(c);c.onclick=e=>{huaiheRoutePoints.push(canvasPoint(c,e));drawHuaiheRoute()};drawHuaiheRoute()}
function drawHuaiheRoute(){const c=byId('huaiheRouteCanvas');if(!c)return;const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);if(!huaiheRoutePoints.length)return;ctx.strokeStyle='#e23d33';ctx.fillStyle='#e23d33';ctx.lineWidth=7*(window.devicePixelRatio||1);ctx.beginPath();huaiheRoutePoints.forEach((p,i)=>{if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);ctx.moveTo(p.x+4,p.y);ctx.arc(p.x,p.y,4*(window.devicePixelRatio||1),0,Math.PI*2)});ctx.stroke()}
function resetHuaiheRoute(){huaiheRoutePoints=[];drawHuaiheRoute()}
function saveHuaiheRoute(){if(huaiheRoutePoints.length<2)return toast('请至少点击两个点形成路线');const h=ensureHuaiheData();h.route=huaiheRoutePoints;h.routeChoice=huaiheRouteChoice;markHuaihe('route');toast('路线已保存')}
async function polishHuaihePlan(){const el=byId('huaihePlan');const p=(el?.value||'').trim();if(p.length<4)return toast('先写下几句核心想法');const box=byId('huaihePlanAI');box.textContent='AI正在帮助整理方案……';try{const route={river:'利用现有南向通道',old:'利用北侧旧有通道',new:'寻找新的东向通道'}[huaiheRouteChoice]||'尚未确定路线';const ans=await callAI(`你是高中地理课堂中的研究助手。学生正在提出淮河治理设想，当前方向：${route}。学生原话：${p}。请保留学生观点，用不超过260字帮助整理成三部分：路线设想、已有依据、仍需核实的问题。语气以启发和追问为主，不公布后来的真实工程名称，不替学生下最终结论，不使用Markdown符号。`,[],'huaihe_plan_polish');box.textContent=ans;saveHuaiheField('huaihePlanAI',ans)}catch(e){box.textContent='AI调用失败：'+e.message}}
function submitHuaihePlan(){const el=byId('huaihePlan');const p=(el?.value||'').trim();if(p.length<4)return toast('先写下几句方案设想');saveHuaiheField('huaihePlan',p);saveHuaiheField('huaihePlanSubmittedAt',new Date().toISOString());saveHuaiheRoute();markHuaihe('plan');byId('huaihePlanNote').textContent='方案已提交，可以进入工程复盘';renderHuaiheResult();toast('方案已提交');renderHuaiheProgress();}
async function askHuaihePlanAI(){return polishHuaihePlan()}
function resetHuaihePlanAI(){byId('huaihePlanAI').textContent='AI意见已重置。';saveHuaiheField('huaihePlanAI','')}

function renderHuaiheResult(){const ok=ensureHuaiheData().completed.includes('plan')||window.GeoMindLesson5?.completed?.()[2];byId('huaiheLockedResult')?.classList.toggle('hidden',ok);byId('huaiheRealResult')?.classList.toggle('hidden',!ok);/* Full readers remain available through their original buttons. */}
function submitHuaiheReflection(){const v=byId('huaiheReflection').value.trim();if(v.length<40)return toast('请先完成研究反思');markHuaihe('reflection');byId('huaiheStage4Note').textContent='本课反思已提交。';toast('专题三第一课时已完成')}
function blobUrlFromB64(b64,type='application/pdf'){if(String(b64||'').startsWith('/assets/'))return b64;const bin=atob(b64),arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([arr],{type}))}
let huaihePdfUrls={};function getHuaihePdfUrl(k){return huaihePdfUrls[k]||(huaihePdfUrls[k]=blobUrlFromB64(HUAIHE_PDFS[k]))}
function loadHuaihePdf(k){const f=byId('huaiheHistoryPdf');if(f)f.src=gmPaperReader(getHuaihePdfUrl(k))+'#page=1&view=FitH'}
function openHuaihePdf(k){window.open(getHuaihePdfUrl(k),'_blank')}
const _restoreFieldsV60=restoreFields;restoreFields=function(){_restoreFieldsV60();restoreHuaihe()};
window.addEventListener('resize',()=>{if(currentLesson===3){initHuaiheContourCanvas();initHuaiheRouteCanvas()}});
document.addEventListener('DOMContentLoaded',()=>renderHuaiheProgress());
