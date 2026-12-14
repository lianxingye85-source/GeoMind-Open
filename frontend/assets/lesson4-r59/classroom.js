/* R54: one canonical stroke per boundary; classroom flow and vector discussion. */
(()=>{'use strict';
const $=id=>document.getElementById(id),KEY='专题二·第二课时',BASE='/assets/1bd047f4297f71fba5b0.jpg',colors={A:'#b83234',B:'#136cc0',C:'#8750a5',D:'#187848'};
const clone=x=>JSON.parse(JSON.stringify(x)),own=()=>typeof data==='undefined'?null:data,usr=()=>typeof currentUser==='undefined'?'':currentUser;
const lesson=()=>{const d=own().agricultureLesson2;d.fields??={};return d},flow=()=>lesson().fields.flow54??={phase:'discussion'},req=(p,o)=>GeoMindLesson4Sync53.request(p,o);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const active=()=>GeoMindLesson4Sync53.active(),isTeacher=()=>typeof currentRole!=='undefined'&&currentRole==='teacher';
let room=null,roomUser='',roomOwner=null,pollBusy=false,sendBusy=false,roomSequence=0,poll=0,waiting=null,editor=null,lastTeacherCourse='';
function normalize(root){const d=root?.agricultureLesson2;if(!d)return;d.fields??={};d.mapSchema54=1;d.mapBases54??={};for(const key of Object.keys(d.drawings||{}))d.mapBases54[key]??={src:'/assets/f13999ec115a11d881d7.jpg',width:2048,height:1519,coordinates:'normalized'};d.mapBases54.stage2Marks={src:BASE,width:2048,height:1637,coordinates:'normalized'};
 const groups=d.fields.stage2Marks||{};for(const g of 'ABCD'){if(Array.isArray(groups[g])&&groups[g].length>1){d.fields.previousExtraLines54??={};d.fields.previousExtraLines54[g]??=clone(groups[g]);groups[g]=groups[g].slice(0,1)}if(d.groupEvidence?.[g]?.marks?.length>1)d.groupEvidence[g].marks=d.groupEvidence[g].marks.slice(0,1)}
}
function gate(n){if(isTeacher())return true;let g;try{g=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}')[KEY]}catch{}const i=n===5||n===4?3:n-1;return Array.isArray(g)?g[i]===true:n===1}
function gotoOrWait(n){if(gate(n)){waiting=null;$('l4Wait54').hidden=true;window.openAgri2Stage(n);return}waiting={n,owner:own()};$('l4Wait54').hidden=false;$('l4WaitText54').textContent='本步已保存到服务器，等待教师开放下一部分。';toast('已保存，教师开放下一部分后可继续')}
function gateRefresh(){if(waiting&&waiting.owner===own()&&active()&&gate(waiting.n)){const n=waiting.n;waiting=null;$('l4Wait54').hidden=true;window.openAgri2Stage(n)}for(const [i,n] of [1,2,3,5].entries()){const b=$('nav-'+(n===5?'agri2-stage5':'stage'+n));if(active()&&b){b.classList.toggle('locked',!gate(n));b.title=gate(n)?'进入本部分':'等待教师开放'}}}
function snapshot(marks){return{format:'GeoMind-lines-54',base:BASE,width:2048,height:1637,marks:clone(Object.fromEntries([...'ABCD'].map(g=>[g,(marks?.[g]||[]).slice(0,1)]))),savedAt:new Date().toISOString()}}
function full(m){return [...'ABCD'].every(g=>m?.[g]?.length)}
function prepare(){normalize(own());const f=lesson().fields;f.lineVersions54??={};if(!f.lineVersions54.original&&full(f.stage2Marks)){f.lineVersions54.original=snapshot(f.stage2Marks);GeoMindLesson4Sync53.stage()}renderFlow()}
function startRedraw58(){const f=lesson().fields;f.lineVersions54??={};if(!f.lineVersions54.original&&full(f.stage2Marks))f.lineVersions54.original=snapshot(f.stage2Marks);
 if(!f.redrawStarted58){if(Object.values(f.revisionDraft54||{}).some(v=>v?.length)){f.lineVersions54.history??=[];f.lineVersions54.history.push({...snapshot(f.revisionDraft54),reason:'升级前保留的修订草稿'})}f.revisionDraft54={};f.redrawStarted58=true;GeoMindLesson4Sync53.stage()}
 return f.revisionDraft54;
}
function fitEditor58(){if(!editor)return;const vp=$('l4RevisionViewport54'),tr=$('l4RevisionTransform54');if(!vp.clientWidth||!vp.clientHeight)return;tr.style.width=Math.max(20,Math.min(vp.clientWidth-16,(vp.clientHeight-16)*2048/1637))+'px';transformEditor()}
function renderFlow(){const f=flow();if(f.phase==='ai')f.phase='discussion';const phase=f.phase||'discussion';$('l4Compare54').hidden=phase!=='compare';for(const name of ['discussion','ai','revise'])$('l4Phase-'+name).hidden=phase!==name;document.querySelectorAll('[data-l4-phase]').forEach(b=>{b.classList.toggle('active',b.dataset.l4Phase===phase)});$('l4FlowTip54').textContent=({discussion:'先展示各自的四条线，比较位置和依据。',ai:'带着小组讨论中的疑问，向地理助手提问。',revise:'综合讨论与 AI 的解释，重新审视四条分界线。',compare:'用修订后的四条线，与胡焕庸农业区域图对照。'})[phase];
 if(phase==='revise'){startRedraw58();requestAnimationFrame(initEditor)}if(phase==='compare'){GeoMindLesson4Maps53.overlay();window.refreshVisibleAgriMaps?.($('l4Compare54'))}if(phase==='discussion')refreshRoom();else clearTimeout(poll);
 $('l4RevisionNote54').value=f.revisionNote||'';
}
function scrollCompare(){requestAnimationFrame(()=>{$('ag2-stage3-map').scrollIntoView({block:'start',behavior:'instant'})})}
async function phase(name){if(name==='ai'){askAI();return}const f=flow();if(name==='compare'){
 const fields=lesson().fields;const marks=startRedraw58();
 if(!full(marks)){f.phase='revise';renderFlow();$('l4RevisionStatus55').textContent='请先画好 AA、BB、CC、DD 四条线。';return}
 fields.lineVersions54??={};fields.lineVersions54.original??=snapshot(fields.stage2Marks||marks);
 const previous=fields.lineVersions54.revised;if(previous&&JSON.stringify(previous.marks)!==JSON.stringify(marks)){fields.lineVersions54.history??=[];fields.lineVersions54.history.push(clone(previous))}
 if(!previous||JSON.stringify(previous.marks)!==JSON.stringify(marks))fields.lineVersions54.revised={...snapshot(marks),reason:f.revisionNote||''};
 }
 f.phase=name;renderFlow();GeoMindLesson4Sync53.stage();if(name==='compare')scrollCompare();
}

function currentRoom(){return roomOwner===own()&&roomUser===usr()?room:null}
function acceptRoom(out){const previous=currentRoom();if(out.room&&previous?.room===out.room){const msgs=new Map(previous.messages.map(x=>[x.id,x]));out.messages.forEach(x=>msgs.set(x.id,x));out.messages=[...msgs.values()].sort((a,b)=>a.id-b.id).slice(-100);out.cursor=Math.max(out.cursor||0,previous.cursor||0)}room=out;roomUser=usr();roomOwner=own();renderRoom()}
function renderRoom(){const r=currentRoom();$('l4Join54').hidden=!!r?.room;$('l4Leave56').hidden=!r?.room;$('l4RoomTools54').hidden=!r?.room;$('l4Members54').innerHTML=r?.room?'<span>小组成员 '+r.members.length+'/4</span> '+r.members.map(n=>'<span class="l4-member55">'+esc(n)+'</span>').join(''):'点击加入，系统随机组成四人小组。';
 const host=$('l4Messages54');if(host.dataset.room!==(r?.room||'')){host.replaceChildren();host.dataset.room=r?.room||''}
 const ids=new Set([...host.querySelectorAll('[data-message-id]')].map(el=>Number(el.dataset.messageId)));let added=false;const nearBottom=host.scrollHeight-host.scrollTop-host.clientHeight<90;
 for(const m of r?.messages||[]){if(m.operation_id)host.querySelectorAll('[data-pending-op]').forEach(el=>{if(el.dataset.pendingOp===m.operation_id)el.remove()});if(ids.has(m.id))continue;
 const el=document.createElement('article');el.dataset.messageId=m.id;el.className='l4-message54'+(m.username===usr()?' own':'');const title=document.createElement('b');title.textContent=m.username;el.append(title);if(m.text){const p=document.createElement('p');p.textContent=m.text;el.append(p)}if(m.vector){const b=document.createElement('button');b.className='l4-map-thumb54';b.innerHTML=vectorSVG(m.vector);b.title='点击放大地图';b.onclick=()=>zoomVector(m.vector,m.username+' 的四线图');el.append(b)}host.append(el);added=true}
 if(added&&nearBottom)host.scrollTop=host.scrollHeight;
}
function showPending56(op,text,vector){const host=$('l4Messages54');host.querySelectorAll('[data-pending-op]').forEach(el=>el.remove());const el=document.createElement('article');el.className='l4-message54 own pending56';el.dataset.pendingOp=op;const t=document.createElement('p');t.textContent=text||'我的四线图';el.append(t);if(vector){const b=document.createElement('button');b.className='l4-map-thumb54';b.innerHTML=vectorSVG(vector);b.onclick=()=>zoomVector(vector,'我的四线图');el.append(b)}const status=document.createElement('small');status.textContent='发送中…';el.append(status);host.append(el);host.scrollTop=host.scrollHeight}
async function leaveRoom(){if(sendBusy)return;sendBusy=true;roomSequence++;roomButtons(true,'leave');$('l4RoomStatus54').textContent='正在退出…';try{await req('/api/lesson4/room',{method:'POST',body:JSON.stringify({action:'leave',room:currentRoom()?.room})});room=null;roomUser='';roomOwner=null;pendingMessage=null;$('l4MessageInput54').value='';delete flow().room;renderRoom();$('l4RoomStatus54').textContent='已退出小组';GeoMindLesson4Sync53.stage()}catch(e){$('l4RoomStatus54').textContent='退出未完成：'+e.message}finally{sendBusy=false;roomButtons(false,'leave')}}

async function refreshRoom(){clearTimeout(poll);if(!active()||$('agri2-stage3').classList.contains('hidden')||flow().phase!=='discussion'||document.visibilityState==='hidden')return;if(pollBusy){poll=setTimeout(refreshRoom,1500);return}const root=own(),user=usr(),sequence=roomSequence;pollBusy=true;try{const out=await req('/api/lesson4/room?after='+(currentRoom()?.cursor||0));if(root===own()&&user===usr()&&sequence===roomSequence){acceptRoom(out);if(!sendBusy)$('l4RoomStatus54').textContent=''}}catch(e){if(root===own()&&!sendBusy)$('l4RoomStatus54').textContent='讨论室暂未连接：'+e.message}finally{pollBusy=false;poll=setTimeout(refreshRoom,1500)}}
let pendingMessage=null;
function roomButtons(busy,action){for(const id of ['l4Join54','l4Share54','l4Send54','l4Leave56'])$(id).disabled=busy;$('l4Send54').textContent=busy&&action==='text'?'发送中…':'发送'}
async function sendRoom(action){if(sendBusy)return;const root=own(),user=usr(),text=action==='text'?$('l4MessageInput54').value.trim():'';
 if(action==='text'&&!text){$('l4RoomStatus54').textContent='写下想讨论的内容后发送。';$('l4MessageInput54').focus();return}
 const marks=action==='share'?lesson().fields.stage2Marks:null;if(action==='share'&&!full(marks)){$('l4RoomStatus54').textContent='请先画好 AA、BB、CC、DD 四条线。';return}
 sendBusy=true;roomSequence++;roomButtons(true,action);$('l4RoomStatus54').textContent=action==='join'?'正在加入小组…':'正在发送…';
 try{const vector=marks?snapshot(marks):null,signature=JSON.stringify({text,vector:vector?.marks});if(!pendingMessage||pendingMessage.root!==root||pendingMessage.action!==action||pendingMessage.signature!==signature)pendingMessage={root,action,text,signature,operation_id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
 const {operation_id}=pendingMessage;if(action!=='join')showPending56(operation_id,text,vector);const out=await req('/api/lesson4/room?after='+(currentRoom()?.cursor||0),{method:'POST',body:JSON.stringify({action,text,operation_id,room:currentRoom()?.room,...(vector?{marks:vector.marks}:{})})});if(root!==own()||user!==usr())return;pendingMessage=null;acceptRoom(out);$('l4RoomStatus54').textContent=action==='join'?'已加入小组':'已发送';if(action==='text'&&$('l4MessageInput54').value.trim()===text)$('l4MessageInput54').value='';flow().room=out.room;GeoMindLesson4Sync53.stage();
 }catch(e){if(root===own()){$('l4RoomStatus54').textContent='尚未送达，内容已保留，请再次发送：'+e.message;$('l4Messages54').querySelectorAll('[data-pending-op] small').forEach(el=>el.textContent='尚未送达 · 请再次发送')}}finally{sendBusy=false;roomButtons(false,action);clearTimeout(poll);poll=setTimeout(refreshRoom,1500)}}

function vectorSVG(v){const lines=[...'ABCD'].map(g=>(v.marks?.[g]||[]).slice(0,1).map(line=>{const ps=(line.points||[line]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));if(!ps.length)return '';const points=ps.map(p=>[p.x*2048,p.y*1637]);return '<polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+colors[g]+'" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"'+(line.dashed?' stroke-dasharray="18 12"':'')+'/>'+(ps.length===1?'<circle cx="'+points[0][0]+'" cy="'+points[0][1]+'" r="12" fill="'+colors[g]+'"/>':'')+'<text x="'+(points[0][0]+16)+'" y="'+(points[0][1]-18)+'" fill="'+colors[g]+'" stroke="white" stroke-width="4" paint-order="stroke" font-size="40" font-weight="bold">'+g+g+'</text>'}).join('')).join('');return '<svg viewBox="0 0 2048 1637" aria-label="四条分界线图"><image href="'+BASE+'" width="2048" height="1637"/>'+lines+'</svg>'}
function zoomVector(v,title){$('l4ZoomTitle54').textContent=title;$('l4ZoomContent54').innerHTML=vectorSVG(v);$('l4Zoom54').hidden=false;$('l4ZoomContent54').style.width='100%'}
function aiCount(){return (own()?.lessonAI?.[KEY]?.history||[]).filter(m=>m.role==='assistant'&&m.content&&!m.error).length}
function finishDiscussion(){askAI()}
function askAI(){GeoMindAgriAI51.open()}
function finishAI(){GeoMindAgriAI51.close();phase('revise')}

function revisionControls(){
 if(!editor)return;
 const drawing=editor.mode==='draw';
 const group=editor.group;
 $('l4RevisionClear54').disabled=!lesson().fields.revisionDraft54?.[group]?.length;
 $('l4RevisionUndo58').disabled=!editor.undo58.length;
 $('l4RevisionRedo54').disabled=!editor.redo58.length;
 $('l4RevisionDraw54').setAttribute('aria-pressed',String(drawing));
 $('l4RevisionPan54').setAttribute('aria-pressed',String(!drawing));
 $('l4RevisionCurrent54').textContent=drawing?'当前修订 '+group+group+' 线':'平移模式';
 editor.canvas.style.cursor=drawing?'crosshair':'grab';
}
function drawEditor(){if(!editor)return;revisionControls();const {canvas,ctx}=editor,w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const marks=lesson().fields.revisionDraft54||{};for(const g of 'ABCD'){const line=editor.pending&&g===editor.group?editor.pending:marks[g]?.[0];if(!line)continue;GeoMindLesson4Maps53.drawAction(ctx,{...line,type:'line',color:colors[g]},w,h);const p=line.points?.[0]||line;if(Number.isFinite(p.x)){ctx.fillStyle=colors[g];ctx.font='bold 28px sans-serif';ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.strokeText(g+g,p.x*w+10,p.y*h-10);ctx.fillText(g+g,p.x*w+10,p.y*h-10)}}}
function initEditor(){const f=lesson().fields;startRedraw58();const c=$('l4RevisionCanvas54');if(editor?.owner===own()){fitEditor58();drawEditor();return}editor={owner:own(),canvas:c,ctx:c.getContext('2d'),group:'A',pending:null,frame:0,redo:{},undo58:[],redo58:[],mode:'draw',scale:1,x:0,y:0};c.width=2048;c.height=1637;
 const point=e=>{const r=c.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}};
 c.onpointerdown=e=>{if(e.isPrimary===false||e.button>0)return;e.preventDefault();const s=editor;s.pointer=e.pointerId;c.setPointerCapture(e.pointerId);if(s.mode==='pan'){s.pan={cx:e.clientX,cy:e.clientY,x:s.x,y:s.y};return}if(f.revisionDraft54[s.group]?.length){s.pointer=null;return toast('请先清除当前线，再重新绘制')}s.pending={type:'line',points:[point(e)],dashed:$('l4RevisionDash54').checked};drawEditor()};
 c.onpointermove=e=>{const s=editor;if(s.pointer!==e.pointerId)return;e.preventDefault();if(s.pan){s.x=s.pan.x+e.clientX-s.pan.cx;s.y=s.pan.y+e.clientY-s.pan.cy;transformEditor();return}if(!s.pending)return;const p=point(e),last=s.pending.points.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>.0015)s.pending.points.push(p);if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;drawEditor()})};
 c.onpointerup=e=>{const s=editor;if(s.pointer!==e.pointerId)return;if(s.pending){s.undo58.push({g:s.group,before:clone(f.revisionDraft54[s.group]||[]),after:clone([s.pending])});s.redo58=[];f.revisionDraft54[s.group]=[s.pending];s.pending=null;s.redo[s.group]=[];GeoMindLesson4Sync53.stage()}s.pointer=null;s.pan=null;drawEditor()};c.onpointercancel=()=>{editor.pending=null;editor.pointer=null;editor.pan=null;drawEditor()};chooseGroup('A');fitEditor58();drawEditor()}
function transformEditor(){if(editor)$('l4RevisionTransform54').style.transform=`translate(-50%,-50%) translate(${editor.x}px,${editor.y}px) scale(${editor.scale})`}
function chooseGroup(g){if(!editor)return;editor.group=g;editor.mode='draw';document.querySelectorAll('[data-revision-group54]').forEach(b=>b.classList.toggle('active',b.dataset.revisionGroup54===g));revisionControls()}
function clearLine(){if(!editor)return;const f=lesson().fields,g=editor.group,before=clone(f.revisionDraft54[g]||[]);if(!before.length)return;editor.undo58.push({g,before,after:[]});editor.redo58=[];f.revisionDraft54[g]=[];GeoMindLesson4Sync53.stage();drawEditor()}
function undoEditor58(redo=false){if(!editor)return;const from=redo?editor.redo58:editor.undo58,to=redo?editor.undo58:editor.redo58,item=from.pop();if(!item)return;to.push(item);lesson().fields.revisionDraft54[item.g]=clone(redo?item.after:item.before);chooseGroup(item.g);GeoMindLesson4Sync53.stage();drawEditor()}

async function finishRevision(){const f=lesson().fields,status=$('l4RevisionStatus55');if(!full(f.revisionDraft54)){status.textContent='请保留 AA、BB、CC、DD 四条线。';return}if(document.fullscreenElement===$('l4Phase-revise')){
  try{await document.exitFullscreen()}catch{status.textContent='请先退出全屏，再保存绘图。';return}
 }
 const note=$('l4RevisionNote54').value.trim();f.lineVersions54??={};const previous=f.lineVersions54.revised;if(previous&&JSON.stringify(previous.marks)!==JSON.stringify(f.revisionDraft54)){f.lineVersions54.history??=[];f.lineVersions54.history.push(clone(previous))}f.lineVersions54.revised={...snapshot(f.revisionDraft54),reason:note};flow().revisionNote=note;flow().phase='compare';await GeoMindLesson4Sync53.stage();renderFlow();GeoMindLesson4Maps53.restore();scrollCompare();GeoMindLesson4Sync53.flush();}

function teacherChanged(){if(!isTeacher())return;const course=$('teacherCourseFilter')?.value;document.body.classList.toggle('l4-teacher54',course===KEY);if($('l4TeacherOpen53'))$('l4TeacherOpen53').hidden=course!==KEY;if(course!==lastTeacherCourse){lastTeacherCourse=course;if($('l4Teacher53'))$('l4Teacher53').hidden=true;window.GeoMindRefreshCourse54?.()}}
function mount(){const stage=$('agri2-stage3');if(!stage)return;const compare=document.createElement('div');compare.id='l4Compare54';compare.hidden=true;[...stage.children].filter(e=>e.tagName!=='HEADER').forEach(e=>compare.append(e));stage.append(compare);
 const box=document.createElement('section');box.id='l4Flow54';box.innerHTML=`<nav class="l4-flow-nav54"><button data-l4-phase="discussion">① 小组讨论</button><span class="l4-flow-arrow56" aria-hidden="true">→</span><button data-l4-phase="ai">② 向 AI 提问</button><span class="l4-flow-arrow56" aria-hidden="true">→</span><button data-l4-phase="revise">③ 确认／修订四线</button><span class="l4-flow-arrow56" aria-hidden="true">→</span><button data-l4-phase="compare" class="l4-compare-cta56">④ 滑块叠图分析</button></nav><p id="l4FlowTip54"></p>
 <section id="l4Phase-discussion"><div class="l4-chat-head55"><button id="l4Leave56" type="button" hidden>退出小组</button><h3>小组讨论室</h3><p id="l4Members54"></p><button id="l4Join54" class="ag2-btn primary">随机加入四人小组</button></div><div id="l4RoomTools54" hidden><div id="l4Messages54" role="log" aria-live="polite" aria-label="小组聊天"></div><div class="l4-chat-actions55"><button id="l4Share54">发送我的四线图</button><button id="l4DiscussionDone54">向 AI 提问</button></div><form id="l4Compose55"><textarea id="l4MessageInput54" rows="2" maxlength="2000" aria-label="小组消息" placeholder="说说你画线的依据，或向同伴提问…"></textarea><button id="l4Send54" type="submit">发送</button></form></div><div class="l4-next56"><button id="l4QuickCompare56" class="l4-compare-cta56">重画四线，再开始叠图 →</button></div><p id="l4RoomStatus54" role="status" aria-live="polite"></p></section>
 <section id="l4Phase-ai" hidden><h3>向地理助手求证</h3><p>把小组的疑问或自己的解释发给 AI，想一想哪些意见有史料和地图支持。</p><button id="l4Ask54">打开 AI 助手</button><button id="l4AIDone54" class="ag2-btn primary">完成交流，修订四线</button></section>
 <section id="l4Phase-revise" hidden><h3>重新审视四条分界线</h3><p>在空白作图底图上，重新画出 AA、BB、CC、DD 四条线。</p><div class="l4-editor-tools54">${[...'ABCD'].map(g=>'<button data-revision-group54="'+g+'">'+g+g+'</button>').join('')}<b id="l4RevisionCurrent54"></b><button id="l4RevisionClear54" data-map-action="erase">清除当前线</button><button id="l4RevisionUndo58" data-map-action="history" title="撤销上一步操作" aria-label="撤销上一步操作">↶</button><button id="l4RevisionRedo54" data-map-action="history" title="恢复上一步操作" aria-label="恢复上一步操作">↷</button><label><input id="l4RevisionDash54" type="checkbox">虚线</label><button id="l4RevisionPan54" data-map-action="view">平移</button><span class="l4-wheel-tip57">滚轮缩放</span><button id="l4RevisionDraw54" data-map-action="draw">画线</button><button id="l4RevisionZoomIn54" data-map-action="view">＋ 放大</button><button id="l4RevisionZoomOut54" data-map-action="view">－ 缩小</button><button id="l4RevisionReset54" data-map-action="view">显示全图</button><button id="l4RevisionFullscreen58" data-map-action="view">全屏</button></div><div id="l4RevisionViewport54"><div id="l4RevisionTransform54"><img src="${BASE}" alt="中国地形气候重要分界图"><canvas id="l4RevisionCanvas54" aria-label="修订四条分界线"></canvas></div></div><label>第二次画线时，你的判断有哪些变化？为什么？<textarea id="l4RevisionNote54"></textarea></label><p id="l4RevisionStatus55" role="status"></p><button id="l4RevisionDone54" class="ag2-btn primary" data-map-action="save">保存第二次绘图，开始叠图比较</button></section>`;stage.insertBefore(box,compare);
 document.body.insertAdjacentHTML('beforeend','<aside id="l4Wait54" hidden><span id="l4WaitText54"></span><button id="l4WaitContinue54">继续</button></aside><section id="l4Zoom54" hidden role="dialog" aria-label="放大四线图"><header><b id="l4ZoomTitle54"></b><button id="l4ZoomIn54">＋ 放大</button><button id="l4ZoomOut54">－ 缩小</button><button id="l4ZoomClose54">关闭</button></header><div id="l4ZoomScroll54"><div id="l4ZoomContent54"></div></div></section>');
 const comparison=$('ag2-stage3-map'),vp=comparison.querySelector('.ag2-viewer-vp'),controls=comparison.querySelector('.ag2-layer-controls52'),work=document.createElement('div');work.className='l4-overlay-work58';comparison.insertBefore(work,controls);work.append(vp,controls);comparison.closest('.ag2-grid-map').classList.add('l4-comparison-grid58');controls.querySelector('b').textContent='叠图对比';controls.querySelector('.l4-overlay-tip56').textContent='调节透明度，对比界线位置。';controls.querySelectorAll('label')[0].firstChild.textContent='我的第二次绘线 ';controls.querySelectorAll('label')[1].firstChild.textContent='自然界线参考 ';const fitButton58=comparison.querySelector('[onclick*="ag2ViewerReset"]');if(fitButton58)fitButton58.textContent='显示全图';
 document.querySelectorAll('[data-l4-phase]').forEach(b=>b.onclick=()=>phase(b.dataset.l4Phase));document.querySelectorAll('[data-revision-group54]').forEach(b=>b.onclick=()=>chooseGroup(b.dataset.revisionGroup54));
 $('l4Leave56').onclick=leaveRoom;$('l4QuickCompare56').onclick=()=>phase('compare');$('l4Join54').onclick=()=>sendRoom('join');$('l4Share54').onclick=()=>sendRoom('share');$('l4Compose55').onsubmit=e=>{e.preventDefault();sendRoom('text')};$('l4MessageInput54').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendRoom('text')}};$('l4DiscussionDone54').onclick=finishDiscussion;$('l4Ask54').onclick=askAI;$('l4AIDone54').onclick=finishAI;$('l4RevisionDone54').onclick=finishRevision;$('l4RevisionClear54').onclick=clearLine;$('l4RevisionRedo54').onclick=()=>undoEditor58(true);
 $('l4RevisionPan54').onclick=()=>{editor.mode='pan';revisionControls()};$('l4RevisionDraw54').onclick=()=>{editor.mode='draw';chooseGroup(editor.group)};$('l4RevisionZoomIn54').onclick=()=>{editor.scale=Math.min(5,editor.scale*1.25);transformEditor()};$('l4RevisionZoomOut54').onclick=()=>{editor.scale=Math.max(.25,editor.scale/1.25);transformEditor()};$('l4RevisionReset54').onclick=()=>{editor.scale=1;editor.x=editor.y=0;transformEditor()};
 // Wheel zoom stays anchored at the pointer. Coordinates remain in the original map frame.
 $('l4RevisionViewport54').addEventListener('wheel',e=>{if(!editor)return;e.preventDefault();if(editor.pointer!=null)return;const tr=$('l4RevisionTransform54'),r=tr.getBoundingClientRect(),old=editor.scale,unit=e.deltaMode===1?16:e.deltaMode===2?500:1,next=Math.max(.25,Math.min(5,old*Math.exp(-Math.max(-240,Math.min(240,e.deltaY*unit))*.002)));
 const cx=r.left+r.width/2,cy=r.top+r.height/2;editor.x+=(1-next/old)*(e.clientX-cx);editor.y+=(1-next/old)*(e.clientY-cy);editor.scale=next;if(next<=1)editor.x=editor.y=0;transformEditor();},{passive:false});
 $('l4RevisionUndo58').onclick=()=>undoEditor58();
 const revision=$('l4Phase-revise'),fullscreen=$('l4RevisionFullscreen58');
 fullscreen.onclick=async()=>{
   if(!revision.requestFullscreen){toast('请使用浏览器全屏功能');return}
   try{
     if(document.fullscreenElement===revision)await document.exitFullscreen();
     else await revision.requestFullscreen();
   }catch{toast('请使用浏览器全屏功能')}
 };
 document.addEventListener('fullscreenchange',()=>{
   fullscreen.textContent=document.fullscreenElement===revision?'退出全屏':'全屏';
   fitEditor58();
 });
 new ResizeObserver(fitEditor58).observe($('l4RevisionViewport54'));
 $('l4RevisionNote54').oninput=()=>{flow().revisionNote=$('l4RevisionNote54').value;GeoMindLesson4Sync53.stage()};
 $('l4WaitContinue54').onclick=()=>{if(waiting)gotoOrWait(waiting.n)};$('l4ZoomClose54').onclick=()=>{$('l4Zoom54').hidden=true};let zoom=1;$('l4ZoomIn54').onclick=()=>{zoom=Math.min(4,zoom+.5);$('l4ZoomContent54').style.width=zoom*100+'%'};$('l4ZoomOut54').onclick=()=>{zoom=Math.max(1,zoom-.5);$('l4ZoomContent54').style.width=zoom*100+'%'};
 const prev=window.openAgri2Stage;window.openAgri2Stage=function(n,...args){n=Number(n)===4?5:Number(n);if(!gate(n)){toast('教师尚未开放本部分');return}prev(n,...args);if(n===3)prepare();else clearTimeout(poll);gateRefresh()};
 const oldRender=window.renderTeacher;window.renderTeacher=function(...args){const r=oldRender?.(...args);teacherChanged();return r};
 document.addEventListener('change',e=>{if(['teacherCourseFilter','teacherQuickCourseV11'].includes(e.target.id))queueMicrotask(teacherChanged)});window.addEventListener('geomind-gates-v11',gateRefresh);GeoMindLocal.onChange(e=>{if(e.key==='geomindLessonGatesV11')gateRefresh()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){gateRefresh();if(active())refreshRoom()}else clearTimeout(poll)});
 const restore=GeoMindLesson4Maps53.restore;GeoMindLesson4Maps53.restore=function(){restore();if(active()&&!$('agri2-stage3').classList.contains('hidden'))prepare()};
 // Remove assignment-revealing and administrative microcopy, scoped to this lesson.
 document.querySelectorAll('.ag2-page .ag2-time,.ag2-page .ag2-map-load-state').forEach(e=>e.hidden=true);
 const next=document.createElement('button');next.id='l4AICompare56';next.type='button';next.textContent='继续：确认四线并叠图 →';next.onclick=()=>{GeoMindAgriAI51.close();window.openAgri2Stage(3);phase('compare')};$('ag2AIForm51')?.append(next);
 teacherChanged();renderRoom();
}
window.GeoMindLesson4Flow54={normalize,gotoOrWait,gateRefresh,vectorSVG,zoomVector,snapshot,prepare,phase};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
