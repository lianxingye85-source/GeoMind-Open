/* Local PNG reconstruction and ZIP export; no PNG upload. */
(()=>{'use strict';const $=id=>document.getElementById(id),KEY='专题二·第二课时';
const req=(p,o={})=>GeoMindLesson4Sync53.request(p,{...o,teacher:true});
const parse=v=>{if(typeof v==='string'){try{return JSON.parse(v)}catch{return null}}return v};
function download(b,name){const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=window.GeoMindExportName(name);a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}
function img(src){return new Promise((resolve,reject)=>{if(!src)return reject(Error('底图路径缺失'));const im=new Image(),t=setTimeout(()=>reject(Error('底图加载超时')),12000);im.onload=()=>{clearTimeout(t);resolve(im)};im.onerror=()=>{clearTimeout(t);reject(Error('底图加载失败：'+src))};im.src=src})}
const blob=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG生成失败')),'image/png'));
async function base(src,w,h,contain=false){const im=await img(src),c=document.createElement('canvas');c.width=w||1280;c.height=h||Math.round(c.width*im.naturalHeight/im.naturalWidth);const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);if(contain){const sc=Math.min(c.width/im.width,c.height/im.height),dw=im.width*sc,dh=im.height*sc;x.drawImage(im,(c.width-dw)/2,(c.height-dh)/2,dw,dh)}else x.drawImage(im,0,0,c.width,c.height);return c}
function firstShape(ctx,s,w,h){const pts=s.pts||[];if(!pts.length)return;ctx.beginPath();ctx.strokeStyle='#bd2f28';ctx.fillStyle='#822b26';ctx.lineWidth=Math.max(3,w/260);ctx.lineCap='round';ctx.lineJoin='round';if(s.tool==='text'){ctx.font=`bold ${Math.max(15,w/35)}px sans-serif`;ctx.fillText(s.text||'标注',pts[0].x*w,pts[0].y*h);return}if(s.tool==='circle'&&pts[1]){const a=pts[0],b=pts[1];ctx.ellipse((a.x+b.x)*w/2,(a.y+b.y)*h/2,Math.abs(b.x-a.x)*w/2,Math.abs(b.y-a.y)*h/2,0,0,Math.PI*2)}else{ctx.moveTo(pts[0].x*w,pts[0].y*h);pts.slice(1).forEach(p=>ctx.lineTo(p.x*w,p.y*h))}ctx.stroke();if(s.tool==='arrow'&&pts.length>1){const a=pts.at(-2),b=pts.at(-1),ang=Math.atan2((b.y-a.y)*h,(b.x-a.x)*w),len=Math.max(15,w/35);ctx.beginPath();ctx.moveTo(b.x*w,b.y*h);ctx.lineTo(b.x*w-len*Math.cos(ang-.5),b.y*h-len*Math.sin(ang-.5));ctx.lineTo(b.x*w-len*Math.cos(ang+.5),b.y*h-len*Math.sin(ang+.5));ctx.closePath();ctx.fill()}}
  function drawOriginFrame(ctx,w,h){
    // 课堂迁出区域示意框；坐标随原人口底图等比例缩放，非行政边界。
    ctx.save();ctx.strokeStyle='#07576b';ctx.lineWidth=Math.max(2,w/320);ctx.setLineDash([w/110,w/160]);ctx.strokeRect(w*.728,h*.535,w*.108,h*.14);ctx.setLineDash([]);ctx.font=`bold ${Math.max(11,w/58)}px Microsoft YaHei`;const label='长三角 · 迁出区示意',x=w*.57,y=h*.705,pad=w*.007;const width=ctx.measureText(label).width;ctx.fillStyle='rgba(249,243,218,.96)';ctx.fillRect(x-pad,y-h*.026,width+pad*2,h*.04);ctx.fillStyle='#07576b';ctx.fillText(label,x,y);ctx.restore();
  }

function descriptors(d,course){const out=[];if(course===KEY){const a=d.agricultureLesson2||{};for(const [key,actions] of Object.entries(a.drawings||{})){if(!Array.isArray(actions)||!actions.length)continue;out.push({name:key,render:async()=>{const c=await base(a.mapBases54?.[key]?.src||'/assets/f13999ec115a11d881d7.jpg');actions.forEach(v=>GeoMindLesson4Maps53.drawAction(c.getContext('2d'),v,c.width,c.height));return blob(c)}})}
 if(d.case004?.report?.firstMap58?.marks)out.push({name:'签发第一次分界线图',render:()=>renderVector(d.case004.report.firstMap58)});
 if(d.case004?.report?.finalMap57?.marks)out.push({name:'签发最终分界线图',render:()=>renderVector(d.case004.report.finalMap57)});
 for(const [name,marks] of [['第一次画线',a.fields?.lineVersions54?.original?.marks||a.fields?.stage2Marks],['第二次画线',a.fields?.lineVersions54?.revised?.marks]])if(Object.values(marks||{}).some(v=>v?.length))out.push({name,render:()=>renderVector({marks})});
 for(const [i,v] of (a.fields?.lineVersions54?.history||[]).entries())out.push({name:'四线修订历史-'+(i+1),render:()=>renderVector(v)});
 }else if(course==='专题一·第一课时'){
 for(const key of ['tsbMapDrawing','tsbFinalMap']){const shapes=parse(d.fields?.[key]);if(!Array.isArray(shapes)||!shapes.length)continue;const meta=parse(d.fields?.[key+'Meta54']);out.push({name:key,warning:meta?'':'旧记录未存画布宽高，合成图按参考比例还原；另附透明笔画层，便于核对位置。',render:async()=>{const c=await base(meta?.src||'/assets/e6146e7d1c1d0bd2a564.png',1280,meta?.width&&meta?.height?Math.round(1280*meta.height/meta.width):800,true);if(key==='tsbFinalMap')drawOriginFrame(c.getContext('2d'),c.width,c.height);shapes.forEach(s=>firstShape(c.getContext('2d'),s,c.width,c.height));return blob(c)}});if(!meta)out.push({name:key+'-透明笔画层',render:async()=>{const c=document.createElement('canvas');c.width=1280;c.height=800;shapes.forEach(s=>firstShape(c.getContext('2d'),s,c.width,c.height));return blob(c)}})}
 }else if(course==='专题二·第一课时'){
   const tools=window.GeoMindLesson3Maps65;
   return tools.descriptors(d).map(item=>({
     ...item, render:()=>tools.render(item),
     transparent:item.actions?()=>tools.render(item,true):null
   }));
 }else if(course==='专题四·第一课时'){
   out.push(...window.L7.mapExports(d.defense?.l1?.maps?.l1OpenMarks||[]));
 }
 function scan(v,path,depth=0){if(depth>10)return;if(typeof v==='string'&&/^data:image\/(png|jpeg);base64,/.test(v))out.push({name:'旧图片-'+path.replace(/[^\w\u4e00-\u9fff-]/g,'_'),render:async()=>blob(await base(v))});else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))scan(x,path+'-'+k,depth+1)}
 if(course!==KEY)scan(d,'record');return out;
}
async function renderVector(v){return GeoMindLesson4Maps53.renderImage({agricultureLesson2:{fields:{stage2Marks:v.marks}}},'lines')}
let previewURLs=[],previewObserver59=null,previewGeneration59=0;function clearPreviews(){previewGeneration59++;previewObserver59?.disconnect();previewObserver59=null;for(const u of previewURLs)URL.revokeObjectURL(u);previewURLs=[]}
async function showLesson4(out,host){clearPreviews();const generation=previewGeneration59;host.replaceChildren();
 const render=async(section,item,image,b)=>{try{const png=await item.render();if(generation!==previewGeneration59||!host.isConnected)return;const url=URL.createObjectURL(png);previewURLs.push(url);image.src=url;image.style.minHeight='';b.textContent='下载 PNG';b.disabled=false;b.onclick=()=>download(png,out.username+'-'+item.name+'.png');image.onclick=()=>{const dialog=document.createElement('dialog');dialog.style.cssText='width:92vw;max-width:1400px;max-height:92vh';const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();const big=document.createElement('img');big.src=url;big.style.width='100%';dialog.append(close,big);document.body.append(dialog);dialog.showModal()}}catch(e){if(generation!==previewGeneration59)return;section.append(document.createTextNode('还原失败：'+e.message));b.textContent='重试还原';b.disabled=false;b.onclick=()=>{b.disabled=true;render(section,item,image,b)}}};
 previewObserver59=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){previewObserver59?.unobserve(entry.target);entry.target.render59?.()}},{root:document.getElementById('l4Teacher53'),rootMargin:'180px'});
 for(const item of descriptors(out.payload,KEY)){const section=document.createElement('section'),title=document.createElement('h4'),image=document.createElement('img'),b=document.createElement('button');title.textContent=({chinaInitial:'第一版农业相似区图',chinaEvidenceRevision:'历史证据修订图',chinaStudentInitial:'历史自主划区初稿',chinaStudentFinal:'历史自主划区终稿'})[item.name]||item.name;image.alt=item.name;image.style.minHeight='250px';b.textContent='下载PNG';b.disabled=true;section.append(title,image,b);host.append(section);section.render59=()=>render(section,item,image,b);previewObserver59.observe(section)}

 const extra=document.createElement('details');extra.innerHTML='<summary>小组讨论与 AI 记录</summary>';host.append(extra);extra.addEventListener('toggle',async()=>{if(!extra.open||extra.dataset.loaded)return;extra.dataset.loaded='1';try{const result=await req('/api/lesson4/teacher/discussion/'+encodeURIComponent(out.username));for(const r of result.rooms)for(const m of r.messages){const p=document.createElement('p');p.textContent=m.username+'：'+(m.text||'分享四线图');extra.append(p);if(m.vector){const b=document.createElement('button');b.textContent='查看分享图';b.onclick=()=>GeoMindLesson4Flow54.zoomVector(m.vector,m.username);extra.append(b)}}for(const m of out.payload.lessonAI?.history||[]){const p=document.createElement('p');p.textContent=(m.role==='user'?'学生：':'AI：')+m.content;extra.append(p)}}catch(e){extra.append(document.createTextNode(e.message));delete extra.dataset.loaded}});
}
// Keep the historic API used by the per-student drawing viewer.
function zip(){return window.GeoMindCourseExport77.zip()}
function exportCourse(){
  return window.GeoMindCourseExport77.download(false, 4);
}
window.GeoMindMapExport54={clearPreviews,exportCourse,showLesson4,descriptors,renderVector,zip};
})();
