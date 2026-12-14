/* Existing lesson keys and records are retained. This layer owns the revised personal-to-group sequence. */
(function(){
'use strict';
const $=id=>document.getElementById(id), qs=(s,r=document)=>r.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
const WELCOME='你好，我是案卷调查助手。无论是课堂里的疑问，还是你突然想到的新问题，都可以尽情问我。我们可以一起读图、查证、比较想法，也可以聊聊你感兴趣的其他问题。';
const labels={'专题一·第一课时':'CASE001 · 内迁何处？四地抉择','专题一·第二课时':'CASE002 · 那条线，今天还在吗？','专题二·第一课时':'CASE003 · 田野为什么被分开？','专题二·第二课时':'CASE004 · 南稻北麦之外，边界在哪里？','专题三·第一课时':'CASE005 · 淮河的水为什么难以排出？','专题三·第二课时':'CASE006 · 总渠之后，为什么还要入海水道？','专题四·第一课时':'CASE007 · 一片海的重要性从何而来？','专题四·第二课时':'CASE008 · 一条海峡，何以牵动一片海？'};
const types={population:'人口分布图',transport:'交通图',terrain:'地形图',rainfall:'降水图'};
const dirs=['西北地区','西南地区','中部地区','两广地区'];
const state={mounted:false,request:0,pending:false,owner:null,groupBusy:false,server:location.protocol==='file:'?{mode:'local',session:'local-v44'}:{mode:'connecting'},room:null,roomOwner:'',polling:false,groupError:''};
const user=()=>String(typeof currentUser!=='undefined'?currentUser||'':'');
const teacher=()=>typeof currentRole!=='undefined'&&currentRole==='teacher';
const record=()=>typeof data!=='undefined'&&data?data:null;
const fields=()=>{const d=record();if(!d)return {};return d.fields??={}};
function parse(v,fallback={}){if(typeof v==='object'&&v)return v;try{return JSON.parse(v)||fallback}catch(_){return fallback}}
const classroom=()=>parse(fields().tsbLesson1V42);
const reviews=()=>parse(fields().tsbEvidenceReviews,[]).filter(r=>r.hasMap);
function persist(){if(!teacher()&&user()&&typeof save==='function')save()}
function setClass(p){fields().tsbLesson1V42=JSON.stringify({...classroom(),...p});persist()}
function setText(el,text){if(el&&el.textContent!==text)el.textContent=text}
function notice(t){if(typeof toast==='function')toast(t)}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function signature(){const f=fields(),c=classroom();return JSON.stringify([f.tsbMigrationDirection||'',String(f.tsbMigrationReason||'').trim(),record()?.funEvidence26?.selected||[],record()?.funEvidence26?.notes||{},record()?.funEvidence26?.relation||'',reviews().map(r=>[r.type,String(r.observation||'').trim()])])}
function personalError(){
 const f=fields(),g=record()?.funEvidence26;
 if(!g?.sealed||g.selected?.length!==2)return '请先选择两份证据，分析并封存。';
 if(!dirs.includes(f.tsbMigrationDirection))return '请提出读图后的第二次迁移建议。';
 if(String(f.tsbMigrationReason||'').trim().length<8)return '请说明两份证据怎样支持你的迁移建议（至少8字）。';
 return '';
}
function reviewError(){
 const e=personalError();if(e)return e;const c=classroom(),sig=signature();
 if(c.personalSignature!==sig)return '请先保存当前方案，确认读图后的迁移方向和理由。';
 const reviewed=(c.aiMode==='ai'&&Boolean(c.aiAnswer))||
   (c.aiMode==='local'&&Boolean(c.localHint)&&c.aiFailedSignature===sig);
 if(!reviewed||c.aiReviewSignature!==sig)return '请针对当前方案完成一次AI协查；修改方案后需要重新核验。';
 if(String(c.aiAction44||'').trim().length<4)return '请读完核验意见，写下还需要什么新证据。';
 return '';
}
function membership(){const m=parse(fields().tsbAutoGroup73,null);return m&&m.user===user()&&m.session===state.server.session?m:null}
function stage3Error(){return reviewError()||(!membership()?'请确认加入小组，带着读图结论和AI意见完成讨论。':'')}
function syncInputs(){if(teacher())return;['tsbMigrationReason','tsbLineReflection'].forEach(id=>{if($(id))fields()[id]=$(id).value});const c={};all('[data-tsb42-save]').forEach(el=>c[el.dataset.tsb42Save]=el.value);setClass(c)}
function saveProposal(){if(teacher())return;syncInputs();const e=personalError();if(e){notice(e);return false}setClass({personalSignature:signature(),personalConfirmedAt:new Date().toISOString()});sync();notice('已保存你读图后的方向与理由。现在请助手核验。');return true}
function readableObservations(){
 const rows=reviews().map(r=>`${types[r.type]||'地图'}：${String(r.observation||'').trim()}`).filter(x=>!/[：:]$/.test(x));
 return rows.length?rows.slice(0,4).join('；'):'尚未补充其他地图观察';
}
function studentQuestion(){
 const c=classroom(),f=fields(),map=types[c.referenceType]||'地图';
 return `请帮我检查下面的迁移方案：\n我建议迁往${f.tsbMigrationDirection||'尚未选择的地区'}。\n我的理由是：${String(f.tsbMigrationReason||'尚未填写').trim()}\n我引用的证据是：${(record()?.funEvidence26?.selected||[]).map(k=>(types[k]||'地图')+'：'+(record()?.funEvidence26?.notes?.[k]||'')).join('；')}\n我的其他观察：${readableObservations()}\n请告诉我：哪条证据最有说服力？还缺什么关键证据？下一步应该查什么？`;
}
function reviewPrompt(question=''){
 const visible=String(question||studentQuestion()).trim();
 return visible+'\n\n请用高中地理范围内的知识回答，控制在150字以内。直接分三点写“有力证据、关键缺口、下一步查证”，每点一至两句。语言简洁明确，不输出代码、JSON、字段名或数据格式，不使用Markdown。不要写“作为AI”“无法查看原图”“仅供参考”等技术性或防御性表述；材料不足时，直接说明还需补充哪一项证据。';
}
function migrateLegacyQuestion(){
 const c=classroom(),old=String(c.aiQuestion||'');
 if(!old||!(/^请帮助我查证并评议迁移建议/.test(old)||/("本人地图观察"|"recordedAt"|"hasMap"|"referenceType")/.test(old)))return false;
 const q=studentQuestion();setClass({aiQuestion:q,generatedQuestion44:q});if($('tsb42AIQuestion'))$('tsb42AIQuestion').value=q;return true;
}
function composeInquiry(){syncInputs();const e=personalError();if(e){notice(e);return false}const q=studentQuestion();setClass({aiQuestion:q,generatedQuestion44:q});$('tsb42AIQuestion').value=q;return true}
async function sendInquiry(){
 if(teacher()||state.pending)return;
 syncInputs();const e=personalError();if(e){notice(e);return}
 if(classroom().personalSignature!==signature()){notice('先点击“保存当前方案，准备核验”，再发送协查。');return}
 const owner=record(),id=user(),sig=signature(),ticket=++state.request;
 const draft=String($('tsb42AIQuestion')?.value||'').trim()||studentQuestion();const q=reviewPrompt(draft);
 const mine=()=>record()===owner&&user()===id&&ticket===state.request;
 state.pending=true;state.owner=owner;
 setClass({aiQuestion:q,aiMode:'',aiAnswer:'',aiResponse:'',aiAction44:'',aiError:'',aiFailedSignature:'',localHint:'',aiReviewSignature:''});sync();
 try{
  const answer=String(await window.callAI(q,[],'case001_classroom_inquiry')||'').trim();
  if(!mine())return;if(!answer)throw new Error('未收到正文');
  setClass({aiMode:'ai',aiAnswer:answer,aiReviewSignature:sig,aiReviewedAt:new Date().toISOString(),aiError:''});
 }catch(e){if(mine())setClass({aiError:String(e.message||e),aiFailedSignature:sig});}
 finally{if(mine()){state.pending=false;sync()}}
}
function openAssistant(){
 state.assistantReview={owner:record(),user:user(),signature:signature()};
 window.TimeSpaceBureau?.openDrawer('ai');
 setTimeout(()=>$('chatInput')?.focus(),80);
}
function acceptAssistantReview(question,answer){
 const pending=state.assistantReview,f=fields();
 if(!pending||pending.owner!==record()||pending.user!==user()||pending.signature!==signature())return;
 if(!question.includes(String(f.tsbMigrationReason||''))||!question.includes(String(f.tsbMigrationDirection||''))||!String(answer).trim())return;
 setClass({aiMode:'ai',aiQuestion:question,aiAnswer:String(answer),aiReviewSignature:pending.signature,aiReviewedAt:new Date().toISOString(),aiResponse:'',aiAction44:'',aiError:''});
 state.assistantReview=null;sync();notice('这次方案核验已带回案卷三。读完后记录处理意见，再确认入组。');
}
async function api(path,body){
 const action=path.split('?')[0],group=['status','join','room','message'].includes(action);if(!group&&body){body={...body};delete body.session;}
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);
 try{const r=await fetch((group?'/api/course-groups73/CASE001/':'/api/classroom/')+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(window.GeoMindStudentToken44?.()?{'X-GeoMind-Student-Token':window.GeoMindStudentToken44()}:{})},body:body?JSON.stringify(body):undefined,signal:ctrl.signal,cache:'no-store'});let out;try{out=await r.json()}catch(_){throw new Error('课堂服务未返回有效数据')}if(!r.ok)throw new Error(out.error||out.message||'课堂连接暂不可用');if(!group&&out.session)out.session=state.server.session;return out}finally{clearTimeout(timer)}
}
async function connect(){
 if(location.protocol==='file:'){state.server={mode:'local',session:'local-v44'};sync();return state.server}
 try{const s=await api('status');if(!s.session||s.groupSize!==4||s.mode!=='classroom')throw new Error('未检测到课堂服务');applyStatus(s);state.groupError=''}catch(e){state.server={mode:'unavailable'};state.groupError='尚未连上课堂分组服务，请确认使用教师提供的课堂地址后重试。'}
 sync();return state.server;
}
const rosterKey='geomindAutoRosterV44:local-v44';
const roomKey=code=>'geomindAutoRoomV44:local-v44:'+code;
const lock=async fn=>navigator.locks?.request?navigator.locks.request('geomind-auto-group-v44',fn):fn();
function localRoom(m){return parse(GeoMindLocal.getItem(roomKey(m.code)),{members:[],messages:[]})}
async function localJoin(id,nickname){return lock(()=>{
 let roster=parse(GeoMindLocal.getItem(rosterKey),[]),m=roster.find(x=>x.user===id);
 if(!m){const order=roster.length+1;m={user:id,nickname,order,code:String(Math.ceil(order/4)).padStart(2,'0'),session:'local-v44'};roster.push(m);GeoMindLocal.setItem(rosterKey,JSON.stringify(roster))}
 const room=localRoom(m);room.members=roster.filter(x=>x.code===m.code).map(x=>({user:x.user,name:x.nickname,order:x.order}));GeoMindLocal.setItem(roomKey(m.code),JSON.stringify(room));return {...m,...room};
})}
async function join(){
 if(teacher()||!user()||state.groupBusy)return;
 const e=reviewError();if(e){notice(e);return}
 if(membership()){await refreshRoom();sync();return}
 const owner=record(),id=user(),nickname=id;state.groupBusy=true;state.groupError='';sync();
 try{
  if(!['local','classroom'].includes(state.server.mode))await connect();
  if(!['local','classroom'].includes(state.server.mode))throw Error(state.groupError);
  const m=state.server.mode==='classroom'?await api('join',{user:id,nickname,session:state.server.session}):await localJoin(id,nickname);
  if(record()!==owner||user()!==id)return;
  if(!m.code||!m.session)throw Error('课堂分组结果不完整，请重试');
  fields().tsbAutoGroup73=JSON.stringify({user:id,nickname:m.nickname||nickname,code:m.code,order:m.order,session:m.session,token:m.token||'',mode:state.server.mode,joinedAt:new Date().toISOString()});
  fields().groupCode=m.code;fields().groupNickname=m.nickname||nickname;fields().groupRole='成员';persist();state.room=m;state.roomOwner=id;notice('已加入 '+m.code+' 组，昵称已自动记录。');
 }catch(e){if(record()===owner){state.groupError=e.message;notice(e.message)}}
 finally{state.groupBusy=false;sync()}
}
async function refreshRoom(){
 const m=membership();if(!m||state.polling)return;const owner=record(),id=user();state.polling=true;
 try{const room=state.server.mode==='classroom'?await api('room?token='+encodeURIComponent(m.token)):localRoom(m);if(record()===owner&&user()===id){state.room=room;state.roomOwner=id;state.groupError='';renderRoom()}}
 catch(e){if(record()===owner){state.groupError='小组连接暂不可用：'+e.message;sync()}}
 finally{state.polling=false}
}
async function sendMessage(){
 const m=membership(),input=$('groupInput'),text=input?.value.trim();if(!m){notice('请先确认加入小组。');return}if(!text||text.length<2){notice('请写出要交流的内容。');return}if(text.length>2000){notice('单次发言请控制在2000字以内。');return}
 const owner=record(),id=user();
 try{
  let room;
  if(state.server.mode==='classroom')room=await api('message',{token:m.token,text});
  else room=await lock(()=>{const r=localRoom(m);r.messages.push({user:id,name:m.nickname,text,time:new Date().toISOString()});r.messages=r.messages.slice(-150);GeoMindLocal.setItem(roomKey(m.code),JSON.stringify(r));return r});
  if(record()!==owner||user()!==id)return;state.room=room;state.roomOwner=id;const msg=room.messages?.filter(x=>x.user===id).at(-1)||{user:id,name:m.nickname,text,time:new Date().toISOString()};
  record().discussionMessages??=[];record().discussionMessages.push(msg);record().groupMessages=(record().groupMessages||0)+1;persist();if(input.value.trim()===text)input.value='';renderRoom();
 }catch(e){if(record()===owner)notice('发言未送达，内容已保留：'+e.message)}
}
function renderRoom(){
 const m=membership(),room=state.roomOwner===user()?state.room:null;
 if(!m){setText($('groupBadge'),'尚未加入');if($('memberList'))$('memberList').replaceChildren();if($('groupChat'))$('groupChat').innerHTML='<div class="msg ai"><div class="bubble">确认加入后，带着自己的方向、地图证据与AI意见交流。</div></div>';return}
 setText($('groupBadge'),'小组 '+m.code);if($('groupCode'))$('groupCode').value=m.code;if($('groupNickname'))$('groupNickname').value=m.nickname;
 if(!room)return;
 $('memberList').innerHTML=(room.members||[]).map(x=>'<span class="member">'+esc(x.name||x.nickname)+'</span>').join('');
 $('groupChat').innerHTML='<div class="msg ai"><div class="bubble">'+esc(m.code)+' 组 · '+(room.members||[]).length+' / 4 人。先讲自己的理由，再请同伴提出追问。</div></div>'+(room.messages||[]).map(x=>'<div class="msg '+(x.user===user()?'user':'ai')+'"><div class="bubble"><span class="chat-meta">'+esc(x.name||x.user)+' · '+esc(new Date(x.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}))+'</span>'+esc(x.text)+'</div></div>').join('');
}
function teacherLabels(){
 all('#teacherCourseFilter option,#teacherQuickCourseV11 option').forEach(o=>{if(labels[o.value])setText(o,labels[o.value])});
 const selected=$('teacherCourseFilter');if(selected)setText($('tsbTeacherCourseV41'),labels[selected.value]||selected.selectedOptions[0]?.textContent||'');
 const roots=[$('page-teacher'),$('teacherQuickbarV11'),$('case43TeacherPanel')].filter(Boolean);
 roots.forEach(root=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())){if(['SCRIPT','STYLE','TEXTAREA','OPTION'].includes(n.parentElement?.tagName))continue;let t=n.nodeValue;Object.entries(labels).forEach(([k,v])=>t=t.split(k).join(v));if(t!==n.nodeValue)n.nodeValue=t}});
 setText($('aiLessonTitleV11'),'案卷调查助手');setText($('aiLessonContextV11'),'自由提问 · 一起探索 · 查证与思考');
 all('.nav-btn[data-page="ai"] span').forEach(el=>setText(el,'案卷调查助手'));
 all('[data-tsb2-action="open-ai"],[data-case43-action="ai"]').forEach(el=>{el.setAttribute('aria-label','案卷调查助手');setText(el,'调查助手')});
 all('.tsb2-drawer h2').filter(el=>/AI|助手/.test(el.textContent)).forEach(el=>setText(el,'案卷调查助手'));
}
function sync(){
 if(!state.mounted)return;
 if(state.owner!==record()){state.request++;state.pending=false;state.owner=record();state.room=null;state.roomOwner='';state.groupError=''}
 migrateLegacyQuestion();
 const f=fields(),c=classroom(),m=membership(),e=reviewError(),preview=teacher();
 ['case44ComparisonSupport','case44AIAction'].forEach((id,i)=>{const el=$(id),val=i?c.aiAction44||'':f.tsbComparisonSupportV44||'';if(el&&document.activeElement!==el&&el.value!==val)el.value=val});
 setText($('case44InitialDirection'),'最初判断：'+(c.firstSnapshot?.choice||f.tsbInitialChoice||'尚未记录')+'。读图后可以坚持，也可以调整。');
 setText($('case44ProposalState'),c.personalSignature===signature()?'已保存当前方案 · '+(f.tsbMigrationDirection||''):'请在读图后重新确认方向，并保存当前方案。');
 const btn=$('tsb42AISend');if(btn){btn.disabled=state.pending||preview;btn.textContent=state.pending?'调查助手正在核验……':'请AI帮我分析我的理由是否充分'}
 const localAllowed=!preview&&!state.pending&&Boolean(c.aiError)&&c.aiFailedSignature===signature();
 const hint=qs('[data-tsb42-action="local-hint"]',$('tsb42AI'));
 if(hint)hint.hidden=!localAllowed||c.aiMode==='local';
 const status=$('tsb42AIStatus');status?.setAttribute('aria-busy',String(state.pending));
 setText(status,state.pending?'正在逐条核对证据与理由。等待时可以继续查看地图。':c.aiMode==='local'?'已选择教师线索卡。请写下你准备补查的证据。':c.aiError?'协查未完成：'+c.aiError+'。可重试或查看教师线索卡。':c.aiReviewSignature&&c.aiReviewSignature!==signature()?'当前方案有改动，请保存并重新核验。':c.aiAnswer?'请阅读意见，想一想还需要什么证据，并写下你的补证计划。':'让助手检查证据是否充分、还缺什么，以及可能的漏洞。');
 setText($('tsb42AIAnswer'),c.aiMode==='local'?'教师线索卡（本地预写提示）\n'+(c.localHint||''):c.aiAnswer||'');
 const ready=!e||preview;$('case44GroupSection').hidden=!ready;
 setText($('case44BeforeGroup'),ready?'已带齐个人方案与协查意见，接下来确认入组。':e);
 $('case44GroupGate').hidden=!!m;$('case44GroupDiscussion').hidden=!m&&!preview;
 setText($('case44GroupIdentity'),m?'已加入 '+m.code+' 组 · '+m.nickname+' · 入组顺序 '+m.order:'');
 const joinBtn=$('case44Join');joinBtn.disabled=state.groupBusy||preview||!ready;joinBtn.textContent=state.groupBusy?'正在确认入组……':'确认加入小组';
 setText($('case44GroupStatus'),state.groupError||(preview?'教师预览：学生完成个人核验后，点击确认加入。':state.server.mode==='local'?'当前为单机练习，同一浏览器中的账号按顺序分组。全班课堂请使用教师提供的课堂地址。':state.server.mode==='classroom'?'按确认顺序分组，每四人一组；重复进入会回到原组。':'正在确认课堂连接。'));
 renderRoom();teacherLabels();teacherClassroom();
}
let applyingGates=false,gateSave=Promise.resolve();
function applyStatus(status){
 window.GeoMindV45?.receiveStatus(status);
 const changed=state.server.session&&state.server.session!==status.session;
 state.server=status;if(changed){state.room=null;state.roomOwner=''}
 if(status.gates&&typeof status.gates==='object'){
  const raw=JSON.stringify(status.gates);
  if(GeoMindLocal.getItem('geomindLessonGatesV11')!==raw){applyingGates=true;GeoMindLocal.setItem('geomindLessonGatesV11',raw);window.dispatchEvent(new Event('geomind-gates-v11'));applyingGates=false;}
 }
}
function teacherClassroom(){
 const root=$('page-teacher');if(!root)return;
 let panel=$('case44ClassroomService');
 if(!panel){panel=document.createElement('section');panel.id='case44ClassroomService';panel.className='case44-group-gate';panel.innerHTML='<b>课堂分组服务</b><p id="case44TeacherServiceState"></p><div class="case44-actions"><button type="button" class="btn" id="case44NewSession">开始新一轮分组</button><button type="button" class="btn" id="case44RetryService">重新连接课堂</button></div>';root.append(panel);$('case44RetryService').addEventListener('click',connect);$('case44NewSession').addEventListener('click',async()=>{if(!teacher()||!state.server.canManage)return;if(!confirm('仅重新分配当前所选课时的小组？原讨论仍保留，其他课时与案卷开放状态不变。'))return;try{await gateSave;await window.GeoMindCourseGroups73.resetSelected()}catch(e){notice(e.message)}})}
 panel.hidden=!teacher();$('case44NewSession').disabled=state.server.mode!=='classroom'||!state.server.canManage;
 setText($('case44TeacherServiceState'),state.server.mode==='classroom'?(state.server.canManage?'课堂已连接。学生按确认顺序每四人分组；本机设置的案卷开放状态将同步到学生端。':'课堂已连接。请在教师电脑的本机网址管理分组轮次及同步案卷开放状态。'):state.server.mode==='local'?'当前为单机使用。全班自动分组时，请用同目录的课堂启动器，并让学生打开同一个课堂地址。':'尚未连接课堂服务。请使用课堂启动器提供的网址。');
}
window.addEventListener('geomind-gates-v11',()=>{
 if(applyingGates||!teacher()||state.server.mode!=='classroom'||!state.server.canManage)return;
 const raw=parse(GeoMindLocal.getItem('geomindLessonGatesV11')),gates={},session=state.server.session;Object.keys(labels).forEach(k=>{if(Array.isArray(raw[k]))gates[k]=raw[k]});
 gateSave=gateSave.catch(()=>{}).then(()=>api('gates',{gates,session})).then(s=>{if(state.server.session===session){state.server={...state.server,...s};teacherClassroom()}}).catch(e=>notice('案卷开放状态未同步：'+e.message));
});
function mount(){
 if(state.mounted)return;window.GeoMindClassroomV42?.mount();if(!$('tsb42AI')||!$('tsbGroupDirectionReason')){setTimeout(mount,180);return}state.mounted=true;
 const ref=$('tsbLineReflection'),box=ref.closest('.tsb-field');setText(qs('label',box),'两张图共同呈现出什么人口分布规律？');ref.placeholder='比较密集区、稀疏区及其大致分界的位置，写出共同的空间规律。';
 const grid=document.createElement('div');grid.className='case44-reflection-grid';box.before(grid);grid.append(box);grid.insertAdjacentHTML('beforeend','<div class="tsb-field"><label for="case44ComparisonSupport">这个共性规律是否支持你最初的迁移方向？为什么？</label><textarea id="case44ComparisonSupport" placeholder="联系最初选择的地区，说明支持、提出疑问，或还不能据此判断的理由。"></textarea></div>');
 setText(qs('#page-stage3 .tsb-hearing-header p'),'独立查看地图，修订自己的迁移建议，用人口以外的证据说明理由。请调查助手核验后，再带着自己的判断进入讨论。');
 qs('#page-stage3 .tsb-hearing-header').insertAdjacentHTML('beforeend','<ol class="case44-flow" aria-label="本案调查顺序"><li>01 独立读图</li><li>02 修订方案</li><li>03 AI核验</li><li>04 入组讨论</li></ol>');
 const board=qs('.tsb-direction-board');setText(qs('.tsb-kicker',board),'证据形成判断');setText(qs('h2',board),'第二次迁移建议');qs('.tsb-choice-grid',board).insertAdjacentHTML('beforebegin','<p class="case44-personal-note" id="case44InitialDirection"></p>');
 $('tsb42ReferenceType').innerHTML='<option value="">选择人口以外的证据</option><option value="transport">交通图</option><option value="terrain">地形图</option><option value="rainfall">降水图</option>';
 setText(qs('label[for="tsb42ReferenceType"]'),'引用人口以外的地图证据');setText(qs('label[for="tsb42ReferenceNote"]'),'新的地图证据是否支持你的建议？');$('tsb42ReferenceNote').placeholder='写明图名、位置和现象，例如哪条线路、怎样的地势或降水分布。请回到原图核对。';
 setText(qs('label[for="tsbMigrationReason"]'),'这个证据是怎么支持/反对你原来的方案的？');$('tsbMigrationReason').placeholder='我目前建议迁往……。从……图看到……，这可能有利于……，所以……。';
 board.insertAdjacentHTML('beforeend','<div class="case44-actions"><button type="button" class="tsb-btn" id="case44SaveProposal">保存当前方案，准备核验</button><span class="tsb-source" id="case44ProposalState" role="status"></span></div>');
 const ai=$('tsb42AI');setText(qs('.tsb-kicker',ai),'个人核验 · 把理由交给调查助手');setText(qs('h2',ai),'我的理由够充分吗？还缺什么证据？');setText(qs(':scope>p',ai),'先请AI逐条评议你的理由，寻找缺失条件与可能漏洞。也可以打开右侧调查助手，自己修改问题、连续追问，试着核验不同说法。');
 $('tsb42AIFocus').closest('select').hidden=true;qs('label[for="tsb42AIFocus"]').hidden=true;
 qs('[data-tsb42-action="local-hint"]',ai).hidden=true;
 setText(qs('[data-tsb42-action="compose-ai"]',ai),'导入我的证据和理由');$('tsb42AIQuestion').placeholder='可以补充你最担心的问题，例如：这条交通证据足以证明设备能运到吗？';
 $('tsb42AISend').insertAdjacentHTML('afterend','<button type="button" class="tsb-btn secondary" id="case44OpenAssistant" style="margin:8px">打开调查助手，自己试一试 ↗</button>');
 const tail=all(':scope>.tsb-source',ai).at(-1);if(tail&&tail.id!=='tsb42AIStatus')setText(tail,'AI意见是一条核验线索。保留自己的判断，并说明怎样回应建议。');
 ai.insertAdjacentHTML('beforeend','<div class="tsb-field"><label for="case44AIAction">读完核验意见，请你思考接下来还需要什么证据能够支持你的迁移方向</label><textarea id="case44AIAction" placeholder="我还需要……的证据，因为它能帮助判断……。"></textarea></div><p class="case44-status" id="case44BeforeGroup" role="status"></p>');
 const hall=qs('.tsb-hearing-hall');hall.id='case44GroupSection';setText(qs('h3',hall),'带着个人结论与核验记录，进入小组讨论');setText(qs(':scope>p',hall),'每人先说明读图后选择的方向，再分享一条证据和核验中留下的疑问。比较不同方案后，记录小组方向及理由。积极参与讨论的同学会获得更多加分。');
 const host=$('tsbGroupHost'),details=host.closest('details');if(details){details.before(host);details.remove()}
 const discussion=document.createElement('div');discussion.id='case44GroupDiscussion';[...hall.children].filter(el=>!['H3','P'].includes(el.tagName)).forEach(el=>discussion.append(el));hall.append(discussion);
 discussion.insertAdjacentHTML('beforebegin','<div id="case44GroupGate" class="case44-group-gate"><b>确认加入，自动落座</b><p>昵称沿用登录身份。按照确认加入的顺序，每四人组成一组：01组、02组、03组……</p><button type="button" class="tsb-btn" id="case44Join">确认加入小组</button></div><strong id="case44GroupIdentity"></strong><p id="case44GroupStatus" role="status"></p>');
 hideManualGroup();
 $('case44SaveProposal').addEventListener('click',saveProposal);$('case44OpenAssistant').addEventListener('click',openAssistant);$('case44Join').addEventListener('click',join);
 $('case44ComparisonSupport').addEventListener('input',e=>{fields().tsbComparisonSupportV44=e.target.value;persist()});$('case44AIAction').addEventListener('input',e=>{setClass({aiAction44:e.target.value,aiResponse:e.target.value});sync()});
 document.addEventListener('input',e=>{if(e.target.matches('#tsbMigrationReason,#tsb42ReferenceNote'))setTimeout(sync,0)});document.addEventListener('change',e=>{if(e.target.id==='tsb42ReferenceType')setTimeout(sync,0)});
 document.addEventListener('click',e=>{if(e.target.closest('[data-tsb-direction],[data-tsb42-chip],[data-tsb-action],[data-tsb2-action],.nav-btn'))setTimeout(()=>{hideManualGroup();sync()},80)});
 sync();connect();
}
function hideManualGroup(){const code=$('groupCode'),nick=$('groupNickname');[code,nick].forEach(el=>{if(!el)return;el.hidden=true;const label=el.closest('label')||qs('label[for="'+el.id+'"]');if(label)label.classList.add('case44-legacy-identity')});all('.stage3-group-room button[onclick]').filter(el=>/joinGroup/.test(el.getAttribute('onclick'))).forEach(el=>el.classList.add('case44-legacy-identity'));const parent=code?.parentElement;if(parent&&parent.contains(nick)&&!parent.contains($('groupChat')))parent.classList.add('case44-legacy-identity')}
window.GeoMindV44={mount,sync,courseLabel:k=>labels[k]||k,classroomMode:()=>state.server.mode,personalError,reviewError,stage3Error,signature,saveProposal,composeInquiry,sendInquiry,acceptAssistantReview,join,connect,refreshRoom,sendMessage,reviewPrompt,studentQuestion,migrateLegacyQuestion,teacherLabels,inquiryVersion:'2.7-readable-review'};
const oldAgricultureStage=window.openAgri2Stage;
if(typeof oldAgricultureStage==='function')window.openAgri2Stage=function(n,...args){const gates=parse(GeoMindLocal.getItem('geomindLessonGatesV11'))['专题二·第二课时'];const gateIndex=([4,5].includes(Number(n))?3:Number(n)-1);const isOpen=Array.isArray(gates)?gates[gateIndex]===true:Number(n)===1;if(!teacher()&&state.server.mode==='classroom'&&!isOpen){notice('这份案卷尚未由教师开放。');return}return oldAgricultureStage.call(this,n,...args)};
const oldJoin=window.joinUniversalGroupV12,oldSend=window.sendUniversalGroupV12,oldRender=window.renderGroupRoomV12;
window.joinUniversalGroupV12=function(kind){if(kind==='t1l1'){if(membership())refreshRoom();return}return oldJoin?.(kind)};
window.sendUniversalGroupV12=function(kind){return kind==='t1l1'?sendMessage():oldSend?.(kind)};
window.renderGroupRoomV12=function(kind){return kind==='t1l1'?renderRoom():oldRender?.(kind)};
window.joinGroup=()=>{if(membership())refreshRoom()};window.sendGroup=sendMessage;
for(const name of ['enterCourse','enterPlatform','renderTeacher','showPage','teacherCourseChangedV11','teacherEnterSelectedCourseV11']){const prev=window[name];if(typeof prev==='function')window[name]=function(...args){const out=prev.apply(this,args);setTimeout(()=>{hideManualGroup();sync()},260);return out}}
if(typeof collectStudentRowsV49==='function'){const before=collectStudentRowsV49;collectStudentRowsV49=function(d){const rows=before(d),f=d.fields||{},c=parse(f.tsbLesson1V42),m=parse(f.tsbAutoGroupV44);for(const [task,answer] of [['两图共性对最初方向的支持',f.tsbComparisonSupportV44],['读图后个人方案确认',c.personalConfirmedAt],['AI意见处理与补证计划',c.aiAction44],['自动入组信息',m.code?m.code+'组；昵称：'+m.nickname+'；顺序：'+m.order:'']])if(answer)rows.push({student:d.name||'',course:'专题一·第一课时',step:'案卷调查记录',task,answer,time:d.updatedAt||''});return rows}}
GeoMindLocal.onChange(e=>{if(e.key?.startsWith('geomindAuto'))refreshRoom()});
setInterval(()=>{if(document.visibilityState!=='hidden'){if(state.server.mode==='classroom'&&!teacher())api('status').then(s=>{applyStatus(s);sync()}).catch(()=>{});if(document.body.classList.contains('tsb-historical-mode')&&membership())refreshRoom()}},3000);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,1200),{once:true});else setTimeout(mount,1200);
})();
