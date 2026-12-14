(function(){
'use strict';
const $=id=>document.getElementById(id),q=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const a=()=>ensureAgriData(),owner=()=>String(typeof currentUser!=='undefined'?currentUser||'':'');
const activeKeys=Object.keys(AGRI_XP).filter(k=>!['methods','anhuiBlueprint'].includes(k));
const questions=['在之前的省域尺度观察中，江宁县被概括为什么农业区域？现在把地图放大到县域，出现了哪些新的空间差异？',...AGRI_SCALE_Q.slice(2)];
let snapshotKey='',mounted=false,canvasOwner='',scaleOwner='';
function renderProgress(){const d=a(),total=activeKeys.reduce((n,k)=>n+AGRI_XP[k],0),done=activeKeys.filter(k=>d.completed.includes(k)),xp=done.reduce((n,k)=>n+AGRI_XP[k],0),pct=Math.round(xp/total*100);d.xp=xp;const text={agriXpText:xp+' / '+total+' XP',agriCourseProgress:pct+'% 已完成',agriProgressText:done.length+' / '+activeKeys.length,agriAiCount:d.logs.filter(x=>String(x.type).includes('ai')).length+' 次'};Object.entries(text).forEach(([k,v])=>{if($(k))$(k).textContent=v});['agriXpBar','agriCourseProgressBar'].forEach(id=>{if($(id))$(id).style.width=pct+'%'});if($('agriTaskList'))$('agriTaskList').innerHTML=activeKeys.map(k=>'<div class="agri-task '+(done.includes(k)?'done':'')+'">'+(done.includes(k)?'✓':'○')+' '+AGRI_TASK_LABELS[k]+' <span style="float:right">'+AGRI_XP[k]+' XP</span></div>').join('')}
function submitAnhui(){if(!agriTextOk('agriBoundaryDefense','边界理由'))return;const regions=collectAgriRegions();if(regions.length<3||regions.length>5)return toast('请划分并说明3—5个农业区域');if(regions.some(r=>r.values.slice(1,6).filter(x=>String(x).trim()).length<2))return toast('请为每个区域补充共同的自然条件与农业生产特点');if(!saveAgriDrawing('agriAnhuiCanvas','anhuiInitial'))return toast('请在地图上绘制区域或边界');saveAgriField('agriBoundaryDefense',$('agriBoundaryDefense').value.trim());saveAgriField('agriRegions',regions);markAgri('anhuiInitial');unlockAgriReveals();$('agriAnhuiSubmitNote').textContent='自主方案已提交，历史方案已解锁';toast('安徽自主方案已保存')}
async function askEvidence(kind){const regions=collectAgriRegions();if(regions.length<2)return toast('先填写至少两个区域的名称与特点');const task={evidence:'选一处最关键的区域判断，说明学生的材料如何支持它，并提醒缺少的证据。',gap:'指出最可能影响区划判断的一处遗漏，并提出一个可读图核对的问题。',expression:'保留学生的分区意图，将各区共同特点说明得更清楚，每区不超过50字。'}[kind]||'帮助检查分区依据';const box=$('agriStage3AI'),record=a(),user=owner();box.textContent='案卷调查助手正在核对区域线索……';try{const answer=await window.callAI('请根据学生的安徽农业区划记录提供简短意见。农业区划关注共同的自然条件与生产特点，以及区内相似、区间差异。学生尚未提交方案，请保留其自主探究，不直接给历史分区答案。学生已读地形、稻米、高粱和茶叶图，以下只有文字记录，未提供图像。区域说明：'+JSON.stringify(regions)+'；边界理由：'+($('agriBoundaryDefense')?.value||'')+'。任务：'+task+'用高中生能理解的语言，150—220字，不用Markdown。',[],'agri_stage3_'+kind+'_v45');if(a()!==record||owner()!==user)return;box.textContent=window.GeoMindV45.cleanAI(answer);saveAgriField('agriStage3AI_'+kind,box.textContent);record.logs.push({time:new Date().toISOString(),type:'agri_ai_'+kind+'_v45'});save();renderProgress()}catch(e){if(a()===record&&owner()===user)box.textContent='暂未收到回答：'+e.message}}
function initScale(){const host=$('agriScaleQuestions');if(!host)return;const f=a().fields;let saved=f.agriScaleAnswersDraftV45||f.agriScaleAnswers||[];if(saved.length===7){if(!f.agriScaleAnswersLegacyV44)f.agriScaleAnswersLegacyV44=[...saved];saved=['省域判断：'+(saved[0]||'')+'\n县域新发现：'+(saved[1]||''),...saved.slice(2)];f.agriScaleAnswersDraftV45=saved;if((f.agriScaleAnswers||[]).length===7)f.agriScaleAnswers=[...saved];f.agriScaleSchemaV45=1;save()}if(saved.length===6){if(!f.agriScaleAnswersLegacyV46)f.agriScaleAnswersLegacyV46=[...saved];saved=[...saved.slice(0,3),...saved.slice(4)];f.agriScaleAnswersDraftV45=saved;if((f.agriScaleAnswers||[]).length===6)f.agriScaleAnswers=[...saved];save()}scaleOwner=owner();host.innerHTML=questions.map((text,i)=>'<div class="agri-question"><b>'+(i+1)+'. '+text+'</b><textarea id="case45Scale'+i+'" data-index="'+i+'" placeholder="写下你的观察">'+esc(saved[i]||'')+'</textarea></div>').join('');const thisRecord=a(),thisOwner=owner();all('textarea',host).forEach(el=>el.addEventListener('input',()=>{if(a()!==thisRecord||owner()!==thisOwner)return;thisRecord.fields.agriScaleAnswersDraftV45=all('textarea',host).map(x=>x.value);thisRecord.fields.agriScaleSchemaV45=1;save()}));attachAgriCounters()}
const PDF_BASE='pdf-20260927-v46';
const copy=v=>JSON.parse(JSON.stringify(v));
function prepareBasemap(){
 if(!window.GeoMindV45.assets.jiangsuBlank)return;
 const d=a(),f=d.fields;if(f.jiangsuBasemapMigrationV46===1)return;
 if(f.jiangsuBasemapMigrationV45===1){
  const old=Object.fromEntries(Object.entries(d.drawings).filter(([k,v])=>k.startsWith('jiangsu')&&Array.isArray(v)&&v.length));
  if(Object.keys(old).length){d.previousJiangsuV46??={drawings:copy(old),versions:copy(f.jiangsuDrawingBasemapsV45||{}),savedAt:new Date().toISOString()};d.drawings.jiangsuCurrent=[];d.drawings.jiangsuRevisionWork=[];
   f.jiangsuDrawingBasemapsV45??={};for(const k of ['jiangsuInitial','jiangsuRevised'])if(old[k]&&f.jiangsuDrawingBasemapsV45[k]!=='legacy-wheat')f.jiangsuDrawingBasemapsV45[k]='previous-v45';
   for(const id of ['agriJiangsuCanvas','agriJiangsuRevCanvas']){const s=AGRI_CANVASES[id];if(s){s.actions=[];s.redo=[];s.img=null}}}
  f.jiangsuDrawingBasemapsV45??={};f.jiangsuDrawingBasemapsV45.jiangsuCurrent=PDF_BASE;f.jiangsuDrawingBasemapsV45.jiangsuRevisionWork=PDF_BASE;
  f.jiangsuBasemapMigrationV46=1;f.jiangsuBasemapVersionV45=PDF_BASE;if(owner()&&currentRole==='student')save();return;
 }
 const drawings=Object.fromEntries(Object.entries(d.drawings).filter(([k,v])=>k.startsWith('jiangsu')&&Array.isArray(v)&&v.length));
 const legacy=Object.keys(drawings).length>0&&!['blank-v45',PDF_BASE].includes(f.jiangsuBasemapVersionV45);
 f.jiangsuDrawingBasemapsV45??={};
 if(legacy){
  d.legacyJiangsuV44??={drawings:copy(drawings),fields:copy(Object.fromEntries(Object.entries(f).filter(([k])=>/^agriJiangsu/.test(k)))),savedAt:new Date().toISOString()};
  Object.keys(drawings).forEach(k=>f.jiangsuDrawingBasemapsV45[k]='legacy-wheat');
  d.drawings.jiangsuCurrent=[];d.drawings.jiangsuRevisionWork=[];
  for(const id of ['agriJiangsuCanvas','agriJiangsuRevCanvas']){const s=AGRI_CANVASES[id];if(s){s.actions=[];s.redo=[];s.temp=null;s.img=null}}
 }else Object.keys(drawings).forEach(k=>f.jiangsuDrawingBasemapsV45[k]=PDF_BASE);
 f.jiangsuDrawingBasemapsV45.jiangsuCurrent=PDF_BASE;f.jiangsuDrawingBasemapsV45.jiangsuRevisionWork=PDF_BASE;
 f.jiangsuBasemapMigrationV45=1;f.jiangsuBasemapMigrationV46=1;f.jiangsuBasemapVersionV45=PDF_BASE;
 if(owner()&&currentRole==='student')save();
}
function basemapFor(s){if(!/Jiangsu/.test(s.id))return null;const image=window.GeoMindV45.assets.jiangsuBlank;if(!image)return null;if(s.legacy||s.id==='case45JiangsuSnapshot'&&a().fields.jiangsuDrawingBasemapsV45?.jiangsuInitial==='legacy-wheat')return AGRI_IMAGES[1];if(s.id==='case45JiangsuSnapshot'&&a().fields.jiangsuDrawingBasemapsV45?.jiangsuInitial==='previous-v45')return '/assets/f700a4b4206888e49078.png';return image}
function legacyPreview(){
 const card=$('agriJiangsuCanvas')?.closest('.agri-card');if(!card)return;let box=$('case45LegacyJiangsu');const old=a().legacyJiangsuV44;
 if(!old){box?.remove();return}
 if(!box){box=document.createElement('details');box.id='case45LegacyJiangsu';box.className='case45-concept';box.innerHTML='<summary>旧底图绘线记录 · 已保留</summary><p>底图已更新为指定 PDF 的第一张。请在新底图上重新标注，旧图记录可以在这里查看。</p><label for="case45LegacyJiangsuSelect">查看旧记录</label><select id="case45LegacyJiangsuSelect"></select><canvas id="case45LegacyJiangsuMap" width="1200" height="900" aria-label="旧底图上的历史绘线，只读" style="display:block;width:100%;height:auto;margin-top:12px"></canvas>';card.append(box);$('case45LegacyJiangsuSelect').addEventListener('change',()=>drawLegacy());box.addEventListener('toggle',()=>{if(box.open)drawLegacy()})}
 const identity=JSON.stringify([owner(),old.savedAt]);if(box.dataset.owner!==identity){box.dataset.owner=identity;const names={jiangsuInitial:'已保存初划图',jiangsuRevised:'已保存修订图',jiangsuCurrent:'初划工作记录',jiangsuRevisionWork:'修订工作记录'};$('case45LegacyJiangsuSelect').innerHTML=Object.keys(old.drawings).map(k=>'<option value="'+esc(k)+'">'+esc(names[k]||k)+'</option>').join('');drawLegacy()}
}
function drawLegacy(){const d=a(),old=d.legacyJiangsuV44,key=$('case45LegacyJiangsuSelect')?.value;if(!old||!key)return;const s={id:'case45LegacyJiangsuMap',page:1,key,legacy:true,actions:copy(old.drawings[key]||[]),temp:null,img:null};drawAgriCanvas(s);const im=new Image();im.onload=()=>{if(a()!==d||$('case45LegacyJiangsuSelect')?.value!==key)return;s.img=im;drawAgriCanvas(s)};im.src=AGRI_IMAGES[1]}
function snapshot(){const reveal=$('agriJiangsuReveal');if(!reveal)return;let grid=q('.case45-compare-grid',reveal);if(!grid){const historic=q('.agri-image-stage',reveal);if(!historic)return;grid=document.createElement('div');grid.className='case45-compare-grid';historic.before(grid);grid.innerHTML='<figure class="case45-student-map"><figcaption>我的初划图 · 已保存版本</figcaption><canvas id="case45JiangsuSnapshot" width="1200" height="900" aria-label="已保存的江苏初划地图，只读"></canvas><p id="case45SnapshotNote"></p></figure>';const figure=document.createElement('figure');figure.innerHTML='<figcaption>江苏历史区划图 · 比较共同点与差异</figcaption>';figure.append(historic);grid.append(figure)}const drawing=a().drawings.jiangsuInitial||[],key=JSON.stringify([owner(),drawing,a().fields.jiangsuDrawingBasemapsV45?.jiangsuInitial]);if(key===snapshotKey)return;snapshotKey=key;const s={id:'case45JiangsuSnapshot',page:1,key:'jiangsuInitial',actions:JSON.parse(JSON.stringify(drawing)),temp:null,img:null};drawAgriCanvas(s);$('case45SnapshotNote').textContent=drawing.length?'对照你亲手画下的边界，找出与史料相同和不同的地方。':'保存第一次区划后，你的图会显示在这里。';const im=new Image();im.onload=()=>{if(snapshotKey!==key)return;s.img=im;drawAgriCanvas(s)};im.src=basemapFor(s)||AGRI_IMAGES[1]}
function sourceDesk(){
 const stage=$('agriMethodStage');
 if(!stage||$('case45SourceHelper'))return;
 const helper=document.createElement('aside');
 helper.id='case45SourceHelper';helper.className='case45-ai-translation';
 helper.innerHTML='<div><b>读史料时遇到看不懂的地方？</b><p>打开调查助手，问问这句话是什么意思。</p></div><button class="btn primary" type="button" id="case45ExplainSource">打开案卷调查助手</button>';
 stage.after(helper);
 $('case45ExplainSource').addEventListener('click',()=>window.GeoMindFloatingAIV45.open());
}
function removeOld(){for(const id of ['agriMethodSummary','agriPurpose'])$(id)?.closest('.agri-card')?.remove();$('agriJiangsuPopulationSourceV17')?.remove();$('tsb42Emergency')?.remove();$('tsbFinalUncertainty')?.closest('.tsb-field')?.remove()}
function concepts(){const page=$('page-agri-stage1');if(!page)return;const note=q('.theory-note-v74',page);if(note&&!note.dataset.case45){note.dataset.case45='1';note.innerHTML='<b>这次区划，要找什么？</b><p>农产图告诉我们“哪里种什么”。农业区划还要比较自然条件和生产特点，看看“哪里的农业整体上比较像”。把有共同特点的地方归为一区，并用材料说明它与其他区域的差异。</p>'}const basis=$('agriJiangsuBasis');if(basis&&!$('case45BasisHint'))basis.insertAdjacentHTML('beforebegin','<p class="case45-concept" id="case45BasisHint">说明你划出的每个区域内部有哪些共同特点，例如相近的地形、水分条件，以及相似的作物组合或耕作方式。再比较不同区域的差异。</p>')}
function prepareAnhuiBasemap(){const d=a(),f=d.fields;if(f.anhuiBasemapMigrationV46===1)return;const old=Object.fromEntries(Object.entries(d.drawings).filter(([k,v])=>k.startsWith('anhui')&&Array.isArray(v)&&v.length));if(Object.keys(old).length){d.previousAnhuiV46??={drawings:copy(old),savedAt:new Date().toISOString()};d.drawings.anhuiCurrent=[];f.anhuiDrawingBasemapsV46??={};for(const k of ['anhuiInitial','anhuiRevised'])if(old[k])f.anhuiDrawingBasemapsV46[k]='legacy-terrain';const s=AGRI_CANVASES.agriAnhuiCanvas;if(s){s.actions=[];s.redo=[];s.img=null}}f.anhuiBasemapMigrationV46=1;if(owner()&&currentRole==='student')save()}
function oldMapPreview(type){const key=type==='jiangsu'?'previousJiangsuV46':'previousAnhuiV46',prior=a()[key],target=$(type==='jiangsu'?'agriJiangsuCanvas':'agriAnhuiCanvas')?.closest('.agri-card');if(!prior||!target)return;const boxId='agri45Old-'+type;let box=$(boxId);if(!box){box=document.createElement('details');box.id=boxId;box.className='case45-concept';box.innerHTML='<summary>换底图前的绘线记录 · 点击查看</summary><p>旧图已保留；新底图上的线条请重新绘制。</p><select aria-label="选择旧图版本"></select><canvas style="display:block;width:100%;height:auto;max-height:60vh;object-fit:contain;margin-top:10px" aria-label="旧图绘线预览"></canvas>';target.append(box);box.addEventListener('toggle',()=>{if(box.open)drawOld()});box.querySelector('select').addEventListener('change',drawOld)}const keys=Object.keys(prior.drawings);if(box.dataset.owner!==owner()){box.dataset.owner=owner();box.querySelector('select').innerHTML=keys.map(k=>'<option>'+esc(k)+'</option>').join('')}function drawOld(){const k=box.querySelector('select').value,canvas=box.querySelector('canvas'),old=prior.drawings[k];if(!old)return;canvas.width=type==='jiangsu'?1200:900;canvas.height=type==='jiangsu'?900:1200;const id=canvas.id||('agri45OldCanvas-'+type);canvas.id=id;const s={id,page:type==='jiangsu'?1:12,actions:copy(old),img:null};const im=new Image();im.onload=()=>{if(a()[key]!==prior)return;s.img=im;drawAgriCanvas(s)};im.src=type==='jiangsu'?(prior.versions?.[k]==='legacy-wheat'?AGRI_IMAGES[1]:'/assets/f700a4b4206888e49078.png'):AGRI_IMAGES[12];drawAgriCanvas(s)}}
function sync(){if(Number(currentLesson)!==2)return;prepareBasemap();prepareAnhuiBasemap();oldMapPreview('jiangsu');oldMapPreview('anhui');removeOld();concepts();snapshot();legacyPreview();sourceDesk();if(scaleOwner&&scaleOwner!==owner())initScale();if(canvasOwner!==owner()){canvasOwner=owner();for(const s of Object.values(AGRI_CANVASES)){s.actions=JSON.parse(JSON.stringify(a().drawings[s.key]||[]));s.redo=[];s.temp=null;loadAgriCanvasImage(s)}}}
function mount(){
 if(mounted)return;mounted=true;
 for(const name of ['showAgriPage','submitAgriJiangsuInitial','showAgriImage','restoreAgri','submitAgriScaleTest']){const old=window[name];if(typeof old==='function')window[name]=function(...args){const r=old.apply(this,args);setTimeout(sync,140);return r}}
 const oldInit=window.initAgriCanvas;
 if(oldInit)window.initAgriCanvas=function(id,page,key,w,h){
  prepareBasemap();const d=a();
  if(id==='agriJiangsuRevCanvas'&&!(d.drawings[key]?.length)){
   const initial=d.fields.jiangsuDrawingBasemapsV45?.jiangsuInitial===PDF_BASE?d.drawings.jiangsuInitial||[]:[];
   d.drawings[key]=copy(initial);if(AGRI_CANVASES[id]&&!AGRI_CANVASES[id].actions.length)AGRI_CANVASES[id].actions=copy(initial);
  }
  return oldInit.call(this,id,page,key,w,h);
 };
 const oldSave=window.saveAgriDrawing;
 window.saveAgriDrawing=function(id,key){if(!/Jiangsu/.test(id)){if(id==='agriAnhuiCanvas'){prepareAnhuiBasemap();a().fields.anhuiDrawingBasemapsV46??={};a().fields.anhuiDrawingBasemapsV46[key]='new'}return oldSave.apply(this,arguments)}prepareBasemap();const s=AGRI_CANVASES[id];if(!s?.actions.length)return false;const f=a().fields;f.jiangsuDrawingBasemapsV45??={};f.jiangsuDrawingBasemapsV45[key]=PDF_BASE;if(s.key){a().drawings[s.key]=copy(s.actions);f.jiangsuDrawingBasemapsV45[s.key]=PDF_BASE}return oldSave.apply(this,arguments)};
 const oldReset=window.resetAgriCanvas;
 window.resetAgriCanvas=function(id){if(!/Jiangsu/.test(id))return oldReset.apply(this,arguments);prepareBasemap();const s=AGRI_CANVASES[id];if(!s)return;const d=a();s.actions=id==='agriJiangsuRevCanvas'&&d.fields.jiangsuDrawingBasemapsV45?.jiangsuInitial===PDF_BASE?copy(d.drawings.jiangsuInitial||[]):[];s.redo=[];s.temp=null;drawAgriCanvas(s)};
 for(const [name,fields] of [['submitAgriJiangsuInitial',[]],['submitAgriJiangsuRevision',[]]]){const before=window[name];window[name]=function(...args){if(fields.some(([id,label])=>!agriTextOk(id,label)))return;return before.apply(this,args)}}
 sync();renderProgress();
}
window.GeoMindAgricultureV45={sync,mount,renderProgress,submitAnhui,askEvidence,initScale,basemapFor,prepareBasemap};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,1650),{once:true});else setTimeout(mount,1650);
})();
