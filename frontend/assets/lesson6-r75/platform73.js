/* Upgrade32: explicit navigation, readable records and a complete post-case desk. */
(() => {
 'use strict';
 const $=(s,r=document)=>r.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
 const D=()=>typeof data!=='undefined'&&data?data:{}, role=()=>typeof currentRole!=='undefined'?currentRole:'', mode=()=>typeof currentLesson!=='undefined'?Number(currentLesson):1;
 const modes=[1,4,2,8,3,5,6,7], courses=['一','二','三','四'].flatMap(n=>['一','二'].map(k=>`专题${n}·第${k}课时`));
 const titles=['内迁何处？四地抉择','那条线，今天还在吗？','田野为什么被分开？','南稻北麦之外，边界在哪里？','淮河失去的出海口','总渠建成，为什么再建入海水道？','一片海的重要性从何而来？','一条海峡，何以牵动一片海？'];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const parse=(v,f={})=>{if(typeof v==='object'&&v)return v;try{return JSON.parse(v)||f}catch{return f}};
 const fields=()=>D().fields??={}, classroom=()=>parse(fields().tsbLesson1V42), tell=t=>window.toast?.(t), persist=()=>{if(role()==='student')window.save?.()};
 const visible=el=>{
  if(!el||!el.isConnected||el.closest('.hidden,[hidden],[inert],dialog:not([open]),.tsb-drawer:not(.open),.tsb2-drawer:not(.open)')||!el.getClientRects().length)return false;
  const style=getComputedStyle(el);return style.display!=='none'&&style.visibility!=='hidden'&&style.visibility!=='collapse';
 };
 const put=(el,text)=>{if(el&&el.textContent!==text)el.textContent=text};
 function node(tag,cls,html){const n=document.createElement(tag);n.className=cls;if(html)n.innerHTML=html;return n}
 async function api(path,body){const r=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});let out;try{out=await r.json()}catch{throw Error('服务暂未响应，请稍后重试。')}if(!r.ok)throw Error(out.error||'操作未完成，请重试。');return out}
 const course=()=>courses[modes.indexOf(mode())]||courses[0];
 function isClosed(d,c){const i=courses.indexOf(c);if(i===3&&d===D()&&role()==='student'&&window.GeoMindLesson4Finale57)return !!window.GeoMindLesson4Finale57.confirmedReport();if(i===0)return (d.completed||[]).includes(4)&&!!d.fields?.tsbFinalReport;if(i===1)return !!(d.topic1Lesson2?.archiveCompleted&&(d.topic1Lesson2.signedReviewReport||d.topic1Lesson2.reviewReport));return !!d.investigationCasesV43?.[String(i+1).padStart(3,'0')]?.report}
 function clueAllowed(kind,key){if(role()==='teacher')return true;const n=(kind==='historical'?['telegram','map','evidence']:['archive','globe','evidence']).indexOf(key)+1;if(n<1)return false;
  const c=kind==='historical'?courses[0]:courses[1],g=parse(GeoMindLocal.getItem('geomindLessonGatesV11'))[c];
  if(!(Array.isArray(g)?g[n-1]===true:n===1))return false;
  return n===1||(kind==='historical'?(D().completed||[]).includes(n-1):(D().topic1Lesson2?.completed||[]).includes(n===2?'intro':'fourq'));
 }
 function canWorkspace(key,notify=false){
  if(role()==='teacher'||key==='map')return true;
  const f=fields(),r=parse(f.tsbEvidenceReviews,[]);
  let error='';
  if(!String(f.researchNeeds32||'').trim())error='先写下你想核查的要素，再调阅地图。';
  else if(!['population','transport','rainfall','terrain'].every(k=>r.some(x=>x.type===k&&x.hasMap&&String(x.observation||'').trim().length>=4)))error='请逐一保存四张地图的观察。';
  else if(String(f.researchSummary32||'').trim().length<8)error='请用一句话总结四张地图带来的发现（至少8字）。';
  else if(key==='review')error=window.GeoMindV44?.personalError()||'';
  if(!error&&key==='review'&&classroom().personalSignature!==window.GeoMindV44?.signature())error='请先保存第二次迁移建议。';
  if(error&&notify)tell(error);return !error;
 }
 function workspace(key){if(!canWorkspace(key,true))return;const root=$('.cine30-hearing');if(!root)return;root.dataset.cineWorkspace=key;all('[data-cine-worktab]',root).forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.cineWorktab===key));b.tabIndex=b.dataset.cineWorktab===key?0:-1});refreshLesson();root.scrollIntoView({block:'start',behavior:'instant'});sampleRoute();}
 let lessonMounted=false, lessonOwner=null;
 function refreshLesson(){if(mode()!==1)return;
  const root=$('.cine30-hearing'),limit=$('#tsbEvidenceLimit26'),board=$('.tsb-direction-board');
  if(root&&limit&&board&&$('#case44SaveProposal')&&!lessonMounted){
   lessonMounted=true;root.classList.add('u32-research');
   const prompt=node('section','u32-paper u32-needs','<h2>下一步最想核查什么？</h2><p>人口图还没有回答你的全部问题。请先提出自己需要的要素，再打开资料袋。</p><label for="researchNeeds32">为了判断迁移方向，我还需要了解……</label><textarea id="researchNeeds32" rows="3" placeholder="用自己的话写出要调查的条件，以及你为什么需要它们。"></textarea><button type="button" data-u32="unlock-maps">保存需求，调阅地图 →</button><p id="researchNeedsStatus32" role="status"></p>');
   root.prepend(prompt);
   const sum=node('section','u32-paper u32-summary','<h2>把四张地图的线索连起来</h2><label for="researchSummary32">这些地图共同说明了什么？还有哪些不同的提示？</label><textarea id="researchSummary32" rows="3" placeholder="先概括发现，下一页再挑选两份最有力的证据。"></textarea>');
   $('.tsb-evidence-workspace',root).after(sum);
   // Move the existing direction and reason controls into the evidence decision desk.
   // Their IDs, input listeners, signatures and saved values are retained.
   const proposal=node('section','u32-proposal','<h2>第二次迁移建议</h2><p>两份证据已经摆在一起。你准备坚持原来的方向，还是作出调整？</p>');
   for(const s of ['.tsb-choice-grid','#tsbMigrationReason','.case44-actions']){const n=$(s,board);if(n)proposal.append(s==='#tsbMigrationReason'?n.closest('.tsb-field'):n)}
   limit.append(proposal);board.hidden=true;
   $('.cine30-after-decision',board)?.remove();
   const forward=node('div','u32-forward','<button type="button" data-u32="review-next">下一步：AI与同伴 →</button>');limit.append(forward);
   put($('label[for="tsbMigrationReason"]'),'两份证据怎样支持你的迁移方向？');
   // Removed controls stay hidden only where legacy hydration still references their IDs.
   $('#tsb42ReferenceType')?.closest('.tsb-field')?.setAttribute('hidden','');
   put($('#case44OpenAssistant'),'打开AI助手，自己试一试');
   $('#case44GroupSection')?.classList.add('u32-discussion');
   root.addEventListener('input',e=>{if(['researchNeeds32','researchSummary32'].includes(e.target.id)){fields()[e.target.id]=e.target.value;if(e.target.id==='researchNeeds32')fields().researchNeedsConfirmed32=false;persist();if(e.target.id==='researchNeeds32')refreshLesson()}});
  }
  if(lessonMounted){
   if(lessonOwner!==D()){lessonOwner=D();$('#researchNeeds32').value=fields().researchNeeds32||'';$('#researchSummary32').value=fields().researchSummary32||'';if(role()!=='teacher')root.dataset.cineWorkspace='map'}
   const ready=role()==='teacher'||(!!fields().researchNeedsConfirmed32&&String(fields().researchNeeds32||'').trim().length>=2);
   root.classList.toggle('u32-maps-locked',!ready);
   put($('#researchNeedsStatus32'),ready?'资料已打开；需要时可以回来修改调查需求。':'填写需求后，四份地图资料将在下方出现。');
   if(!ready)root.dataset.cineWorkspace='map';
   all('.cine30-worktabs button',root).forEach(b=>{const allowed=canWorkspace(b.dataset.cineWorktab);b.setAttribute('aria-disabled',String(!allowed))});
  }
  all('.cine30-hero').forEach(hero=>{all('[data-cine-clue]',hero).forEach(b=>{const on=clueAllowed(hero.dataset.scene,b.dataset.cineClue);b.disabled=!on;b.title=on?'打开这条线索':'先完成前一案卷，并等待教师开放';b.setAttribute('aria-disabled',String(!on))});const b=$('[data-cine-enter]',hero);if(b)b.disabled=!clueAllowed(hero.dataset.scene,hero.dataset.selected)});
 }
 function installRows(){const old=window.collectStudentRowsV49;if(typeof old!=='function'||old.__u32)return;function clean(d){const rows=old(d)||[];for(const [task,key] of [['自主提出的调查要素','researchNeeds32'],['四图线索总结','researchSummary32']])if(d.fields?.[key])rows.push({student:d.name,course:courses[0],step:'案卷三·读图找线索',task,answer:d.fields[key],time:d.updatedAt});return rows.map(r=>({...r,answer:GeoMindAnswerText32.format(r.answer),task:/[\u3400-\u9fff]/.test(r.task||'')?r.task:'补充调查记录',step:/[\u3400-\u9fff]/.test(r.step||'')?r.step:'调查记录'}))}clean.__u32=true;window.collectStudentRowsV49=clean;}
 let dialog=null,opener=null,sessionOwner='';
 function closeDialog(){if(!dialog)return;dialog.close();dialog.remove();dialog=null;opener?.focus?.();}
 function openDialog(title,html){closeDialog();opener=document.activeElement;dialog=node('dialog','u32-dialog',`<header><h2>${esc(title)}</h2><button type="button" data-u32="close">返回上一页</button></header>${html}`);document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});dialog.showModal();return dialog;}
 function passwordDialog(teacher=false){
  const users=teacher?(window.getAllStudents?.()||[]):[];
  const html=`<form id="u32PasswordForm"><p>${teacher?'帮助忘记密码的学生重新进入调查。无需原密码。':'请输入当前账号与原密码，设置新的登录密码。'}</p><label for="u32Username">学生账号</label>${teacher?`<select id="u32Username" required><option value="">选择学生</option>${users.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('')}</select>`:'<input id="u32Username" autocomplete="username" required>'}${teacher?'':'<label for="u32Old">原密码</label><input id="u32Old" type="password" autocomplete="current-password" required>'}<label for="u32New">新密码（6至128个字符）</label><input id="u32New" type="password" minlength="6" maxlength="128" autocomplete="new-password" required><label for="u32Repeat">再次输入新密码</label><input id="u32Repeat" type="password" minlength="6" maxlength="128" autocomplete="new-password" required><p role="status" id="u32PasswordStatus"></p><button type="submit">${teacher?'确认重置该学生密码':'确认修改密码'}</button></form>`;
  const host=openDialog(teacher?'协助学生重置密码':'自主修改密码',html);
  if(!teacher)$('#u32Username',host).value=D().name||'';
  $('#u32PasswordForm',host).onsubmit=async e=>{e.preventDefault();const button=$('[type="submit"]',host),status=$('#u32PasswordStatus',host),newPass=$('#u32New',host).value;
   if(newPass!==$('#u32Repeat',host).value){status.textContent='两次新密码不一致，请重新输入。';return}
   button.disabled=true;try{const result=await api(teacher?'/api/teacher/reset-password':'/api/auth/change-password',{username:$('#u32Username',host).value,old_password:$('#u32Old',host)?.value,new_password:newPass});host.querySelector('form').reset();status.textContent=result.message;}
   catch(err){status.textContent=err.message}finally{button.disabled=false}
  };
 }
 // View/export use the same cleaned rows; raw records remain available to lesson logic.
 function answerRows(d,c){return (window.collectStudentRowsV49?.(d)||[]).filter(r=>(r.course==='第1节课'?courses[0]:r.course)===c&&String(r.answer||'').trim())}
 async function deleteAccountDialog(){
  const host=openDialog('删除学生账号','<p role="status">正在读取账号列表……</p>');
  try{
   const result=await api('/api/teacher/accounts33');if(dialog!==host)return;
   const accounts=result.accounts||[];
   const section=node('section','',`<p>所选账号、通用档案和平台留言将被删除，原登录立即失效。专题独立保存的判读、讨论和导出归档仍可由教师调阅。同名账号重新注册后使用新的账号版本。</p><p><strong>此操作不能通过界面回退恢复。需要留存的回答，请先导出。</strong></p><form id="u33DeleteForm"><label for="u33Account">选择学生账号</label><select id="u33Account" required><option value="">请选择</option>${accounts.map(a=>`<option value="${esc(a.username)}">${esc(a.username)}${a.disabled?'（已停用）':''}</option>`).join('')}</select><label for="u33Confirm">再次输入完整账号，确认删除</label><input id="u33Confirm" autocomplete="off" required><p role="status" id="u33DeleteStatus"></p><button type="submit" id="u33DeleteSubmit" disabled>确认删除该学生账号</button></form>`);
   host.lastElementChild.replaceWith(section);
   const select=$('#u33Account',host),confirm=$('#u33Confirm',host),button=$('#u33DeleteSubmit',host),status=$('#u33DeleteStatus',host);
   let pending=false;
   const update=()=>button.disabled=pending||!select.value||confirm.value!==select.value;
   select.addEventListener('change',()=>{confirm.value='';update()});confirm.addEventListener('input',update);
   $('#u33DeleteForm',host).onsubmit=async e=>{
    e.preventDefault();if(pending||!select.value||confirm.value!==select.value)return;
    const account=accounts.find(a=>a.username===select.value);if(!account)return;
    pending=true;select.disabled=true;confirm.disabled=true;update();status.textContent='正在删除所选账号……';
    try{
     const r=await api('/api/teacher/delete-account33',{username:account.username,confirm_username:confirm.value,account_epoch33:account.account_epoch33});
     status.textContent=r.message;const option=[...select.options].find(x=>x.value===account.username);option?.remove();select.value='';confirm.value='';
     try{await window.GeoMindServerBridge?.fetchTeacherStudents?.(true)}catch{tell('账号已删除，稍后刷新教师列表。')}
    }catch(err){status.textContent=err.message}
    finally{pending=false;select.disabled=false;confirm.disabled=false;update()}
   };
  }catch(err){if(dialog===host)host.lastElementChild.textContent=err.message}
 }
 function teacherDesk(){
  const root=$('#page-teacher');if(!root)return;
  if(!$('#u32TeacherDesk'))root.prepend(node('section','u32-paper','<div id="u32TeacherDesk"><h2>学生服务与课堂回声</h2><p>按当前所选课时调阅学生回答、结案文书和教学相长留言。</p><div class="u32-actions"><button type="button" data-u32="teacher-password">协助学生重置密码</button><button type="button" data-u32="teacher-delete">删除学生账号</button><button type="button" data-u32="teacher-feedback">查看本课留言</button><button type="button" data-u32="teacher-answers">按学生查看本课回答</button></div></div>'));
 }
 function teacherAnswers(){const c=$('#teacherCourseFilter')?.value||courses[0],list=window.getAllStudents?.()||[];const host=openDialog(c+' · 学生回答','<label for="u32AnswerStudent">选择学生</label><select id="u32AnswerStudent"><option value="">请选择</option>'+list.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('')+'</select><div id="u32AnswerRead"></div>');
  $('#u32AnswerStudent',host).onchange=e=>{const d=list.find(x=>x.name===e.target.value);if(!d)return;const rows=answerRows(d,c);$('#u32AnswerRead',host).innerHTML=(isClosed(d,c)?'<button type="button" id="u32TeacherPrint">查看结案纪念页</button>':'')+(rows.length?rows.map(r=>`<article class="u32-answer"><h3>${esc(r.step)} · ${esc(r.task)}</h3><p>${esc(r.answer)}</p></article>`).join(''):'<p>本课暂无已提交回答。</p>');const b=$('#u32TeacherPrint',host);if(b)b.onclick=()=>archive(d,c)};
 }
 async function teacherFeedback(page=0){const c=$('#teacherCourseFilter')?.value||courses[0],host=openDialog(c+' · 教学相长','<p role="status">正在读取留言……</p>');try{const r=await api('/api/teacher/lesson-feedback?course='+encodeURIComponent(c)+'&page='+page);if(dialog!==host)return;const section=node('section','',`<p>共 ${r.total} 份留言 · 第 ${page+1} 页</p>${r.feedback.map(x=>`<article class="u32-answer"><h3>${esc(x.username)} <small>${esc(GeoMindAnswerText32.format(x.updated_at.replace(' ','T')+'Z','updatedAt'))}</small></h3><p>${esc(x.message)}</p></article>`).join('')||'<p>本课尚未收到留言。</p>'}<div class="u32-actions">${page?'<button data-u32="feedback-prev">上一页留言</button>':''}${(page+1)*100<r.total?'<button data-u32="feedback-next">下一页留言</button>':''}</div>`);host.lastElementChild.replaceWith(section);$('[data-u32="feedback-prev"]',host)?.addEventListener('click',()=>teacherFeedback(page-1));$('[data-u32="feedback-next"]',host)?.addEventListener('click',()=>teacherFeedback(page+1))}catch(e){host.lastElementChild.textContent=e.message}}
 let closureKey='',feedbackRead=0;
 function lessonEnd(){if(mode()===5)return; // R73 owns the final submission and celebration.
  const c=course(),i=courses.indexOf(c),root=endRoot(i);if(!root||!visible(root))return;
  let panel=$('.u32-aftercase',root);if(!panel){panel=node('section','u32-paper u32-aftercase',`<div class="u32-end-label">调查之后 · 教学相长</div><h2>把这次发现，留给下一次调查</h2><p class="u32-end-state"></p><div class="u32-end-content"><button type="button" data-u32="archive">查看结案纪念页 · 导出图片</button><form class="u32-feedback"><label>这次哪里让你想继续探索？哪里不清楚、操作不方便，或希望怎样改进？<textarea minlength="2" maxlength="2000" rows="4" required placeholder="写下真实想法。留言仅你和教师可见，不影响本课完成。"></textarea></label><button type="submit">提交给教师</button><p role="status" class="u32-feedback-status"></p></form></div>`);root.append(panel);
   $('form',panel).onsubmit=async e=>{e.preventDefault();if(role()!=='student')return;const text=$('textarea',panel),b=$('[type="submit"]',panel),status=$('.u32-feedback-status',panel),owner=D();b.disabled=true;try{const result=await api('/api/lesson-feedback',{course:c,message:text.value});if(owner!==D())return;status.textContent=result.message}catch(err){status.textContent=err.message}finally{b.disabled=false}};
  }
  const done=isClosed(D(),c);$('.u32-end-content',panel).hidden=!done;put($('.u32-end-state',panel),done?'本课文书已签发。下载你的调查纪念页，也欢迎给下一次课堂留句话。':'签发本课结案文书后，可下载纪念页并提交留言。');
  $('form',panel).hidden=role()!=='student';
  const k=(D().name||'')+'|'+c+'|'+done;if(k!==closureKey){closureKey=k;const token=++feedbackRead;$('textarea',panel).value='';put($('.u32-feedback-status',panel),'');if(done&&role()==='student')api('/api/lesson-feedback?course='+encodeURIComponent(c)).then(r=>{if(token!==feedbackRead)return;$('textarea',panel).value=r.feedback?.message||'';put($('.u32-feedback-status',panel),r.feedback?'已载入你上次提交的留言，可修改后重新提交。':'')}).catch(e=>{if(token===feedbackRead)put($('.u32-feedback-status',panel),e.message)})}
 }
 function endRoot(i){return $(['#page-stage4','#page-t1l2-stage4','#page-agri-stage4','#agri2-stage5','#page-huaihe-stage4','#page-huaihe2-stage4','#def-l1-step4','#def-l2-step4'][i])}
 function reportParts(d,c){const i=courses.indexOf(c);if(i===0){const r=parse(d.fields?.tsbFinalReport);return [['最初判断',r.initialChoice||d.fields?.tsbInitialChoice],['最终迁移建议',r.recommendation||d.fields?.tsbFinalRecommendation],['关键证据',d.fields?.tsbEvidenceLimitNotes||GeoMindAnswerText32.format(r.evidenceSnapshot)],['判断如何改变',r.revision||d.fields?.tsbRevisionReason],['仍待调查',r.uncertainty||d.fields?.tsbFinalUncertainty]]}if(i===1){const r=d.topic1Lesson2?.signedReviewReport||d.topic1Lesson2?.reviewReport||{};return [['全国尺度',r.national],['两侧内部',r.internal],['原因解释',r.factors],['仍待调查',r.nextEvidence],['调查经验',r.methodChange]]}const r=d.investigationCasesV43?.[String(i+1).padStart(3,'0')]?.report||{};if(i===3)return [['我对农业区划的想法与疑问',r.reflection||r.conclusion]];return [['调查结论',r.conclusion],['证据与观察',r.evidence],['判断修订',r.revision],['仍待核验',r.uncertainty]]}
 function archive(d=D(),c=course()){
  if(c===courses[3]&&window.GeoMindLesson4Finale57)return window.GeoMindLesson4Finale57.archive(d);
  if(!isClosed(d,c)){tell('请先签发本课结案文书。');return}
  const parts=reportParts(d,c).filter(x=>x[1]);const i=courses.indexOf(c);const host=openDialog('结案纪念页','<p>采用 A4 竖版比例。长文自动分页，文字完整保留；每页可单独下载为高清图片。</p><div class="u32-actions"><button type="button" id="u32Print">打印全部页面</button></div><div id="u32Sheets"></div>');
  const canvases=drawArchive(d,c,parts);
  canvases.forEach((canvas,n)=>{const section=node('section','u32-sheet-preview');section.append(canvas);const b=node('button','',`下载第 ${n+1} 页图片`);b.onclick=()=>canvas.toBlob(blob=>{if(!blob)return tell('图片生成失败，请重试。');const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=window.GeoMindExportName(`CASE${String(i+1).padStart(3,'0')}_${d.name||'调查员'}_${n+1}.png`);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)},'image/png');section.append(b);$('#u32Sheets',host).append(section)});
  $('#u32Print',host).onclick=()=>{const win=window.open('','_blank');if(!win)return tell('请允许本站弹出打印窗口，或下载图片后打印。');win.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>调查结案纪念页</title><style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:210mm;height:297mm;break-after:page}img:last-child{break-after:auto}</style></head><body>'+canvases.map(c=>'<img alt="调查结案纪念页" src="'+c.toDataURL('image/png')+'">').join('')+'</body></html>');win.document.close();Promise.all([...win.document.images].map(x=>x.decode().catch(()=>{}))).then(()=>{win.focus();win.print()})};
 }
 function drawArchive(d,c,parts){
  const pages=[],i=courses.indexOf(c),width=2480,height=3508,margin=190,bottom=height-520;let canvas,ctx,y;
  function page(){canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;ctx=canvas.getContext('2d');ctx.fillStyle='#f7f3e8';ctx.fillRect(0,0,width,height);ctx.strokeStyle='#ad8d50';ctx.lineWidth=3;ctx.strokeRect(90,90,width-180,height-180);ctx.fillStyle='#193e35';ctx.fillRect(90,90,width-180,30);ctx.font='30px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';ctx.fillText('地理时空调查局  /  调查档案',margin,200);ctx.fillText('案号 '+String(i+1).padStart(3,'0'),width-410,200);ctx.font='bold 76px "Noto Sans CJK SC", "SimSun", serif';ctx.fillText(titles[i],margin,320);ctx.font='32px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';ctx.fillText(c+'   ·   调查员：'+String(d.name||'未署名'),margin,410);ctx.strokeStyle='#bca16e';ctx.beginPath();ctx.moveTo(margin,465);ctx.lineTo(width-margin,465);ctx.stroke();y=560;pages.push(canvas)}
  function lines(text,max){const result=[];for(const para of String(text).split('\n')){let line='';for(const char of para){if(ctx.measureText(line+char).width>max&&line){result.push(line);line=char}else line+=char}result.push(line)}return result}
  page();parts.forEach(([title,text])=>{if(y>bottom-190)page();ctx.fillStyle='#875137';ctx.font='bold 46px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';ctx.fillText(title,margin,y);y+=88;ctx.fillStyle='#243b32';ctx.font='44px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';for(const line of lines(GeoMindAnswerText32.format(text),width-2*margin)){if(y>bottom){page();ctx.font='44px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';ctx.fillStyle='#243b32'}ctx.fillText(line,margin,y);y+=76}y+=76});
  pages.forEach((p,n)=>{const x=p.getContext('2d');x.fillStyle='#506259';x.font='28px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';x.fillText('把判断交给证据，把好奇留给下一次调查。',margin,height-150);x.fillText(`${n+1} / ${pages.length}`,width-300,height-150);x.save();x.translate(width-360,height-350);x.rotate(-.12);x.strokeStyle='#9b4838';x.lineWidth=5;x.strokeRect(-115,-65,230,120);x.fillStyle='#9b4838';x.font='bold 42px "Noto Sans CJK SC", "SimSun", serif';x.fillText('调查归档',-84,10);x.restore()});return pages;
 }
 let history=[],lastRoute='',nextAction=null,nextObserver=null,marker=null,restoring=false;
 function route(){if(visible($('#courseHub')))return {m:mode(),p:'hub'};const p=all('#platform .page').find(visible);if(!p)return null;const sub=all('.ag2-stage,.def-pane',p).find(visible);return {m:mode(),p:p.id.replace(/^page-/,''),sub:sub?.id||'',work:p.id==='page-stage3'?$('.cine30-hearing')?.dataset.cineWorkspace:''}}
 function sampleRoute(){if(restoring)return;const r=route();if(!r)return;const key=JSON.stringify(r);if(key!==lastRoute){if(lastRoute)history.push(JSON.parse(lastRoute));history=history.slice(-50);lastRoute=key;nextAtBottom()}}
 function restore(r){if(r.p==='hub')return window.openCourseHub?.();if(r.p==='teacher')return window.teacherReturnDashboardV11?.();if(role()==='student'&&window.GeoMindV45&&!window.GeoMindV45.allowed(r.m)){tell('该课时暂未开放。');return}if(mode()!==r.m)window.enterCourse?.(r.m);
  const stage=r.p.match(/(?:^|-)stage([1-5])$/);
  if(role()==='student'&&stage&&[1,4,2,3,5].includes(r.m)){const names={1:'openStage',4:'openT1L2Stage',2:'openAgriStage',3:'openHuaiheStage',5:'openHuaihe2Stage'};window[names[r.m]]?.(Number(stage[1]));if(r.m===1&&stage[1]==='3')workspace(r.work||'map');return}
  if(r.m===1){window.showPage?.(r.p);if(r.p==='stage3')workspace(r.work||'map')}
  else if(r.m===4)window.showT1L2Page?.(r.p);
  else if(r.m===2)window.showAgriPage?.(r.p);
  else if(r.m===3)window.showHuaihePage?.(r.p);
  else if(r.m===5)window.showHuaihe2Page?.(r.p);
  else if(r.m===8){if(r.sub)window.openAgri2Stage?.(Number(r.sub.match(/\d+$/)?.[0]));else window.showAgri2Page?.(r.p)}
  else if([6,7].includes(r.m)){window.showDefensePage?.(r.p);if(r.sub)window.openDefStep?.(r.m===6?1:2,Number(r.sub.match(/\d+$/)?.[0]))}
 }
 function closeActivePanel(){
  const selector='[data-tsb-action="close-drawer"],[data-tsb2-action="close-drawer"],[data-case43-action="close-notes"],[data-finale="cancel"],[data-finale="close"],.modal .modal-close,.modal [onclick*="close"],.modal-mask [onclick*="close"],.ag2-modal [onclick*="close"],.def-pdf-modal [onclick*="close"],.huaihe2-pdf-modal [onclick*="close"],.h2v81-modal [onclick*="close"],.tsb2-viewer-close,#case45CloseAI';
  const candidates=all(selector).filter(visible).map(b=>({b,p:b.closest('dialog,.tsb-drawer,.tsb2-drawer,#case45FloatingAI,.modal,.modal-mask,.ag2-modal,.def-pdf-modal,.huaihe2-pdf-modal,.h2v81-modal,.tsb2-viewer')})).filter(x=>x.p&&visible(x.p));
  candidates.sort((a,b)=>(parseInt(getComputedStyle(a.p).zIndex)||0)-(parseInt(getComputedStyle(b.p).zIndex)||0));
  const top=candidates.at(-1);if(top){top.b.click();return true}return false;
 }
 function back(){
  if(dialog)return closeDialog();
  if(closeActivePanel())return;
  sampleRoute();const before=JSON.stringify(route());let r;
  while(history.length){const candidate=history.pop();if(JSON.stringify(candidate)!==before){r=candidate;break}}
  if(!r){if(visible($('#courseHub')))return;window.openCourseHub?.();lastRoute=JSON.stringify(route());return}
  restoring=true;
  try{restore(r)}finally{restoring=false;lastRoute=JSON.stringify(route());nextAtBottom()}
  if(lastRoute===before){history.push(r);tell('上一页当前无法打开，请检查课时开放状态。');return}
  const page=$('#page-'+r.p),heading=page?.querySelector('h1,h2');
  if(heading&&visible(heading)){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 }
 function nextAtBottom(){
  const button=$('#u32Next');if(!button)return;nextObserver?.disconnect();marker?.remove();button.hidden=true;nextAction=null;
  const r=route();if(!r||r.p==='hub'||r.p==='teacher')return;const page=$('#page-'+r.p),sub=r.sub?$('#'+r.sub):page;if(!page)return;
  let target=null,text='下一步 →';
  if(r.m===1&&r.p==='stage3'){if(r.work!=='review'){nextAction=()=>workspace(r.work==='decision'?'review':'decision');text='下一步：'+(r.work==='decision'?'AI与同伴':'整理判断')+' →'}else target=$('[data-tsb-action="finish-stage3"]')}
  else if(r.m===1&&/^stage[12]$/.test(r.p))target=$(`[data-tsb-action="finish-${r.p}"]`);
  else if(r.m===4&&/^t1l2-stage[12]$/.test(r.p))target=$(`[data-tsb2-action="finish-stage${r.p.slice(-1)}"]`);
  else if(r.m===4&&r.p==='t1l2-stage3')target=all('button',page).find(x=>/提交.*证据卡/.test(x.textContent)&&visible(x));
  else if(/home/.test(r.p))target=all('[data-cine-enter],[data-case43-action="accept"],[data-tsb-action="start"]',page).find(visible);
  else target=all('.case43-return-row [data-case43-go]',sub).find(visible);
  if(!target&&!nextAction&&isClosed(D(),course())){nextAction=()=>{const e=$('.u32-aftercase',endRoot(courses.indexOf(course())));if(e)e.scrollIntoView({block:'start',behavior:'smooth'})};text='结案纪念页与留言 →'}
  if(!target&&!nextAction){target=all('[data-tsb-action="archive"],[data-tsb2-action="archive"],[data-tsb2-action="submit-review"],[data-case43-action="sign"]',sub).find(visible);if(target)text='下一步：签发结案文书 →'}
  if(!target&&!nextAction){nextAction=back;text='下一步：返回调查 →'}
  if(target){nextAction=()=>target.click();button.disabled=target.disabled;button.title=target.disabled?'请先完成本页要求':''}else button.disabled=false;
  if(!nextAction)return;put(button,text);marker=node('div','u32-bottom-sentinel');sub.append(marker);nextObserver=new IntersectionObserver(entries=>{button.hidden=!entries.some(x=>x.isIntersecting)},{threshold:0,rootMargin:'0px 0px 100px 0px'});nextObserver.observe(marker);
 }
 function nav(){if($('#u32Nav'))return;const bar=node('nav','u32-nav','<button type="button" data-u32="back">← 返回上一页</button><button type="button" data-u32="hub">回到案卷目录</button><button type="button" data-gm-library="current">调阅资料</button><button type="button" data-u32="password">修改密码</button><button type="button" data-u32="logout">退出登录</button>');bar.id='u32Nav';bar.setAttribute('aria-label','页面导航');document.body.append(bar);const next=node('button','u32-next','下一步 →');next.id='u32Next';next.hidden=true;next.onclick=()=>nextAction?.();document.body.append(next)}
 function textButtons(){
  all('[data-tsb-action="hub"],[data-tsb2-action="hub"],[data-case43-action="hub"],#courseReturnBtn').forEach(b=>{put(b,'回到案卷目录');b.classList.add('u32-text-button')});
  all('[data-tsb-action="logout"],[data-tsb2-action="logout"],[onclick="logout()"],[onclick="logout();"]').forEach(b=>{put(b,'退出登录');b.classList.add('u32-text-button')});
  all('.tsb-drawer-close,.tsb2-drawer-close,.tsb2-viewer-close,#case45CloseAI,[data-case43-action="close-notes"]').forEach(b=>put(b,'返回上一页'));
  all('button[onclick*="close"],[data-tsb-action^="close"],[data-tsb2-action^="close"],[data-finale="close"],[data-finale="cancel"]').filter(b=>b.closest('dialog,.modal,.modal-mask,.ag2-modal,.def-pdf-modal,.huaihe2-pdf-modal,.h2v81-modal,.tsb-drawer,.tsb2-drawer,[role="dialog"]')).forEach(b=>{put(b,'返回上一页');b.classList.add('u32-text-button')});
 }
 function tick(){nav();const logged=['student','teacher'].includes(role())&&!!D().name;$('#u32Nav').hidden=!logged||visible($('#courseHub'));$('[data-u32="password"]',$('#u32Nav')).hidden=role()!=='student'||document.documentElement.classList.contains('demo-session');const identity=role()+'|'+D().name;if(identity!==sessionOwner){sessionOwner=identity;history=[];lastRoute='';closureKey='';closeDialog();feedbackRead++}installRows();if(role()==='teacher'&&visible($('#page-teacher')))teacherDesk();if(mode()===1)refreshLesson();lessonEnd();textButtons();sampleRoute();if(!logged)$('#u32Next').hidden=true;}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-u32]');if(!b)return;switch(b.dataset.u32){case 'back':back();break;case 'hub':window.openCourseHub?.();break;case 'logout':window.logout?.();break;case 'password':passwordDialog();break;case 'teacher-password':passwordDialog(true);break;case 'teacher-delete':deleteAccountDialog();break;case 'teacher-feedback':teacherFeedback();break;case 'teacher-answers':teacherAnswers();break;case 'close':closeDialog();break;case 'archive':archive();break;case 'review-next':workspace('review');break;case 'unlock-maps':{const v=$('#researchNeeds32').value.trim();if(v.length<2){tell('请先写下你需要调查的要素。');return}fields().researchNeeds32=v;fields().researchNeedsConfirmed32=true;const c=classroom();fields().tsbLesson1V42=JSON.stringify({...c,boundaryClues:[v]});persist();refreshLesson();$('.tsb-evidence-workspace')?.scrollIntoView({block:'start',behavior:'smooth'});break;}}});
 document.addEventListener('click',e=>{if(e.target.closest('[data-cine-worktab]')){const key=e.target.closest('[data-cine-worktab]').dataset.cineWorktab;if(!canWorkspace(key,true)){e.preventDefault();e.stopImmediatePropagation()}}},true);
 document.addEventListener('click',e=>{if(e.target.closest('button,a,select'))scheduleTick52()});
 window.addEventListener('geomind-gates-v11',refreshLesson);
 window.GeoMindUpgrade32={version:'32.0.0',clueAllowed,canWorkspace,refreshLesson,isClosed,reportParts,drawArchive,workspace};
 // Observe actual page changes, including automatic transitions between clicks.
 document.addEventListener('click',()=>sampleRoute(),true);
 new MutationObserver(records=>{if(records.some(r=>r.target.matches?.('.page,.ag2-stage,.def-pane,#courseHub,.cine30-hearing')))scheduleTick52()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','hidden','data-cine-workspace']});
 document.documentElement.classList.add('u32-ready');
 window.GeoMindFix33={version:'33.0.0'};
 let tickTimer52=0;function scheduleTick52(){clearTimeout(tickTimer52);tickTimer52=setTimeout(()=>{tickTimer52=0;if(document.visibilityState!=='hidden'){tick();nextAtBottom()}},100)}
 window.addEventListener('geomind-state-changed52',scheduleTick52);window.addEventListener('geomind-cloud-students',scheduleTick52);window.addEventListener('geomind-gates-v11',scheduleTick52);document.addEventListener('visibilitychange',scheduleTick52);document.addEventListener('change',scheduleTick52);setTimeout(scheduleTick52,1600);
})();
