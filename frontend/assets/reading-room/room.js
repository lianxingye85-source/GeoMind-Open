const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const embedded=params.get('embed');
const free=params.get('browse')!=='0';
const stages=params.get('stages')?.split(',')||[];
const scope=(params.get('scope')||'1,2,3,4,5,6,7,8').split(',').map(Number);
const typeNames={all:'全部',image:'原图',pdf:'PDF 文献与导读',html:'HTML 图文'};
const local=path=>new URL('/assets/'+path,location.href).href+'?v=1.0-public';
const norm=s=>s.toLowerCase().replace(/[\s，。、：·“”《》]/g,'');
const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
let catalog,courses,byId,course=Number(params.get('course'))||0,kind='all';
let current=null,lastFocus,scale=1,num=1,pdf,load,render,session=0,drawing=0,historyFile=[],visibleIds=[];
const stage=$('stage');
const btn=(s,f)=>{const b=document.createElement('button');b.type='button';b.textContent=s;b.onclick=f;return b};
function notice(s){$('state').textContent=s;$('state').hidden=!s}
async function get(path){
 const r=await fetch(path+'?v=1.0-public');
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
// Keep discovery and solution materials in step with the classroom. Original assignment controls stay in the lesson.
function permitted(n,id){
 if(!scope.includes(n))return false;
 if(free)return true;
 const active=stages[scope.indexOf(n)]||'1000';
 const late={
  1:[50,30,36,288,289],2:[290,291],3:[55,58,59,65,107,91,292],
  4:[91,158,55,58,59,65,107,293],5:[146,61,128,84,90,106,171,244,245,246,295],
  6:[296,297,298],7:[299],8:[300,301,302]
 };
 const unlock=[0,2,2,4,3,4,2,2,2][n];
 return !(late[n]||[]).includes(id) || active[unlock-1]==='1';
}
function change(n){
 course=n;kind='all';$('query').value='';filter();$('shelf').querySelector('main').scrollTop=0;
 $('courses').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function filter(){
 const def=courses.get(course),extra=course===-1;
 for (const b of $('courses').children)b.setAttribute('aria-pressed',+b.dataset.course===course);
 for (const b of $('types').children)b.setAttribute('aria-pressed',b.dataset.type===kind);
 $('mark').textContent=def?'CASE　'+('00'+course).slice(-3)+'　 /　 '+def.name:'GEOMIND　 /　 ARCHIVE';
 $('name').textContent=def?.title || (extra?'界面与沙盘素材':'教学原图与文献');
 const query=norm($('query').value);
 const ids=def?def.items:catalog.order;
 const rows=ids.map(i=>byId.get(i)).filter(it=>{
   if(extra)return free && it.supplement;
   if(it.supplement)return false;
   return def?permitted(course,it.id):it.courses.some(n=>permitted(n,it.id));
 }).filter(it=>(kind==='all'||kind===it.kind)&&(!query||norm([it.title,it.file,it.citation||'',...it.courses.map(n=>courses.get(n)?.name||'')].join(' ')).includes(query)));
 visibleIds=rows.map(it=>it.id);
 $('count').textContent=rows.length+' 份';
 $('cards').replaceChildren();
 const fragment=document.createDocumentFragment();
 for (const it of rows){
   const b=$('tile').content.firstElementChild.cloneNode(true);
   b.dataset.id=it.id;b.dataset.kind=it.kind;
   b.querySelector('b').textContent=it.kind==='image'?it.file.split('.').pop().toUpperCase():it.kind.toUpperCase();
   b.querySelector('.label').textContent=it.title;
   const img=b.querySelector('img');
   img.onerror=()=>{img.hidden=true;b.querySelector('b').textContent='点击重新读取'};
   img.src=local(it.poster||it.file);
   const label=it.pages?it.pages+' 页':it.pixels?it.pixels.join(' × '):it.kind==='html'?'独立页面':'矢量图';
   b.querySelector('.meta').textContent=(course===0?'第 '+it.courses.join('、')+' 课　·　':'')+label+'　·　'+size(it.size);
   b.onclick=()=>{lastFocus=b;openFile(it)};
   fragment.append(b);
 }
 $('cards').append(fragment);
 $('hint').textContent=!rows.length?'没有匹配的资料，请更换关键词或类别。':(!free?'资料随老师开放的课时与环节显示。':'');
}
function clean(){
 ++session;++drawing;
 render?.cancel();render=null;pdf=null;
 load?.destroy()?.catch(()=>{});load=null;
 stage.replaceChildren();
 notice('');
}
function back(){
 if(historyFile.length){const [it,n]=historyFile.pop();openFile(it,n);return}
 clean();current=null;$('viewer').hidden=true;$('shelf').hidden=false;
 lastFocus?.focus({preventScroll:true});
}
function linkReader(e){
 const link=e.target.closest('a[href]');
 if(!link || e.ctrlKey || e.metaKey || e.shiftKey)return;
 const url=new URL(link.href);
 if(url.origin!==location.origin)return;
 const file=catalog.items.find(it=>'/assets/'+it.file===url.pathname);
 if(!file)return;
 e.preventDefault();
 if(!free && !file.courses.some(n=>permitted(n,file.id)))return notice('请等老师开放这一环节。');
 historyFile.push([current,num]);
 openFile(file,Number(new URLSearchParams(url.hash.slice(1)).get('page'))||1);
}
function pageControls(){
 $('page').value=num;$('page').max=current.pages||1;$('pages').textContent='/ '+(current.pages||1);
 $('prev').disabled=num===1;$('next').disabled=num===current.pages;
 $('less').disabled=scale<=.5;$('more').disabled=scale>=5;
 $('fit').textContent=scale===1?'适应窗口':Math.round(scale*100)+'% · 复位';
 $('original').href=local(current.file)+(current.kind==='pdf'?'#page='+num:'');
}
async function openFile(it,n=1){
 clean();const turn=session;
 current=it;scale=1;num=Math.max(1,Math.min(it.pages||1,Math.round(n)||1));
 $('shelf').hidden=true;$('viewer').hidden=false;
 const external=$('researchSource');
 external.hidden=!it.sourceUrl;
 external.removeAttribute('href');
 if(it.sourceUrl){external.href=it.sourceUrl;external.textContent=it.sourceType+' ↗';external.title=it.citation}
 $('fileTitle').textContent=it.title;$('fileTitle').title=it.title;
 $('download').href=local(it.file);$('download').download=it.title.replace(/[\\/:*?"<>|]/g,'_')+'.'+it.file.split('.').pop();
 $('download').hidden=it.kind==='html';
 $('paging').hidden=it.kind!=='pdf';$('paperTools').hidden=it.kind==='html';
 $('back').textContent=historyFile.length?'← 返回图文':'← 返回资料';
 $('back').focus({preventScroll:true});pageControls();
 notice('正在调阅…');
 try{
  if(it.kind==='html'){
   const f=document.createElement('iframe');f.title=it.title;f.allow='fullscreen';
   f.onload=()=>{if(turn!==session)return;notice('');if(it.file.startsWith('reading-room/pages/'))f.contentDocument.addEventListener('click',linkReader)};
   f.src=local(it.file);stage.append(f);return;
  }
  if(it.kind==='image'){
   const img=new Image();img.alt=it.title;img.src=local(it.file);img.draggable=false;await img.decode();
   if(turn!==session)return;
   img.onclick=()=>zoom(scale>1?1:2);stage.append(img);notice('');paint();return;
  }
  await import('./pdf-compat.js');
  const lib=await import('./pdfjs/pdf.min.mjs');
  if(turn!==session)return;
  const path=p=>new URL('./pdfjs/'+p,import.meta.url).href;
  lib.GlobalWorkerOptions.workerSrc=new URL('./pdf-worker.js',import.meta.url).href;
  load=lib.getDocument({url:local(it.file),cMapUrl:path('cmaps/'),cMapPacked:true,standardFontDataUrl:path('standard_fonts/'),wasmUrl:path('wasm/'),iccUrl:path('iccs/'),isEvalSupported:false,disableAutoFetch:true,disableStream:true,rangeChunkSize:262144});
  const doc=await load.promise;
  if(turn!==session)return;
  pdf=doc;it.pages=doc.numPages;await paint();
 }catch(err){
  if(turn!==session)return;
  console.warn('本地阅读器',err.message);
  notice('预览加载失败，请点上方「查看原件」或「下载」。');
 }
}
async function paint(){
 const id=++drawing;
 if(!current || current.kind==='html')return;
 pageControls();
 const w=Math.max(100,stage.clientWidth-20),h=Math.max(100,stage.clientHeight-20);
 if(current.kind==='image'){
  const img=stage.querySelector('img');if(!img)return;
  const r=img.naturalWidth/Math.max(img.naturalHeight,1);
  img.style.width=Math.round(Math.min(w,h*r)*scale)+'px';
  return;
 }
 if(!pdf)return;
 render?.cancel();notice('正在读取第 '+num+' 页…');
 try{
   const page=await pdf.getPage(num);if(id!==drawing)return;
   const unit=page.getViewport({scale:1});
   const css=Math.min(w,Math.max(h*unit.width/unit.height,Math.min(810,w)))*scale;
   const ratio=Math.min(css/unit.width*Math.min(window.devicePixelRatio||1,2),Math.sqrt(11500000/(unit.width*unit.height)),4900/Math.max(unit.width,unit.height));
   const view=page.getViewport({scale:ratio});
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);canvas.style.width=css+'px';
   canvas.setAttribute('aria-label',current.title+' 第 '+num+' 页');
   render=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:view});
   await render.promise;if(id!==drawing)return;
   canvas.dataset.page=num;stage.replaceChildren(canvas);notice('');render=null;
   page.cleanup();
   if(embedded&&parent!==window)parent.postMessage({channel:'gm-page',page:num},location.origin);
 }catch(err){
   if(id!==drawing||err.name==='RenderingCancelledException')return;
   console.warn('文献渲染',err.message);stage.replaceChildren();notice('本页读取失败，可点「查看原件」继续。');
 }
}
function jump(n){
 if(!current||current.kind!=='pdf')return;
 num=Math.min(current.pages,Math.max(1,Math.round(n)||1));
 stage.scrollTo(0,0);paint();
}
function zoom(s){scale=Math.max(.5,Math.min(5,s));paint()}
$('prev').onclick=()=>jump(num-1);$('next').onclick=()=>jump(num+1);
$('page').onchange=()=>jump(+$('page').value);
$('page').onkeydown=e=>{if(e.key==='Enter')jump(+e.target.value)};
$('more').onclick=()=>zoom(scale+.5);$('less').onclick=()=>zoom(scale-.5);$('fit').onclick=()=>zoom(1);
$('back').onclick=back;
$('query').oninput=filter;
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!embedded){e.preventDefault();if(current)back();else if(window.parent!==window)window.parent.postMessage('gm:close',location.origin)}
 if(e.target.tagName==='INPUT')return;
 if(e.key==='ArrowLeft')jump(num-1);if(e.key==='ArrowRight')jump(num+1);
});
let timer;
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(paint,175)});
try{
 catalog=await get('catalog.json');
 byId=new Map(catalog.items.map(v=>[v.id,v]));
 courses=new Map(catalog.courses.map(v=>[v.id,v]));
 function tab(n,t){
  const b=btn('',()=>change(n));b.dataset.course=n;
  const s=document.createElement('span');s.textContent=n>0?String(n).padStart(2,'0'):n<0?'+':'▤';
  b.append(s,document.createTextNode(t));$('courses').append(b);
 }
 tab(0,'全部教学资料');
 for(const it of courses.values())if(scope.includes(it.id))tab(it.id,it.name);
 if(free)tab(-1,'界面与纹理');
 for (const [k,t] of Object.entries(typeNames)){
  const b=btn(t,()=>{kind=k;filter()});b.dataset.type=k;$('types').append(b);
 }
 if(!scope.includes(course))course=0;
 if(embedded){
   const item=catalog.items.find(it=>it.kind==='pdf' && '/assets/'+it.file===embedded);
   if(!item)throw Error('资料不在当前目录内');
   const hashPage=()=>Number(new URLSearchParams(location.hash.slice(1)).get('page'))||1;
   document.body.classList.add('embedded');
   $('back').hidden=true;
   window.addEventListener('hashchange',()=>jump(hashPage()));
   window.addEventListener('message',event=>{
     if(event.origin===location.origin && event.source===parent && event.data?.channel==='gm-jump' && Number.isInteger(event.data.page)){
       if(num!==event.data.page)jump(event.data.page);
     }
   });
   openFile(item,hashPage());
 }else{
   change(course);
   if(params.has('id')&&visibleIds.includes(+params.get('id')))openFile(byId.get(+params.get('id')),+params.get('page'));
 }
}catch(err){
 $('count').textContent='载入失败';
 $('hint').textContent='请检查教学资料包是否上传完整。';$('hint').append(btn('重新载入',()=>location.reload()));
 console.warn('教学资料目录',err.message);
}
