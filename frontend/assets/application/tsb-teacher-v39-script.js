/* GeoMind · 总署调度台 CASE 001/002 同步层 v3.9.1
 * 只改教师端专题一前两课时；只读取新版 tsb* / t1l2* 案卷字段。
 */
(function(){
  'use strict';
  const C1='专题一·第一课时',C2='专题一·第二课时';
  const CASES={
    [C1]:{code:'CASE 001',title:'1934人口与产业内迁决策案',subtitle:'调阅加急电报、人口绘线、深度研究与最终复电。',steps:[['DOSSIER 01','加急电报'],['DOSSIER 02','胡先生委托'],['DOSSIER 03','深度研究'],['DOSSIER 04','发出复电']]},
    [C2]:{code:'CASE 002',title:'人口分布格局时空复核案',subtitle:'接续旧案，追踪十年变化、组织证据研究并签发复核意见。',steps:[['DOSSIER 01','重启旧档'],['DOSSIER 02','追踪变化'],['DOSSIER 03','证据研究'],['DOSSIER 04','签发复核']]}
  };
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const meaningful=v=>{if(v==null)return false;if(Array.isArray(v))return v.some(meaningful);if(typeof v==='object')return Object.values(v).some(meaningful);const t=String(v).trim();return !!t&&!['[]','{}','—'].includes(t)};
  const parse=(v,fallback)=>{if(v&&typeof v==='object')return v;try{const x=JSON.parse(v||'');return x??fallback}catch(_){return fallback}};
  const selected=()=>$('#teacherCourseFilter')?.value||'';
  const isCase=key=>key===C1||key===C2;
  const getStudents=()=>{try{return typeof getAllStudents==='function'?getAllStudents():[]}catch(_){return []}};
  const fmt=t=>{try{return typeof formatTime==='function'?formatTime(t):new Date(t).toLocaleString('zh-CN')}catch(_){return t||'—'}};
  const val=v=>window.GeoMindAnswerText32?window.GeoMindAnswerText32.format(v):String(v??'');
  const item=(label,value)=>meaningful(value)?{label,value:val(value)}:null;
  const dossier=(code,title,items,done)=>({code,title,items:items.filter(Boolean),done:!!done});

  function caseOne(student){
    const f=student.fields||{},reviews=parse(f.tsbEvidenceReviews,[]),verdicts=parse(f.tsbAIVerdicts,[]),report=parse(f.tsbFinalReport,null),map=parse(f.tsbMapDrawing,[]),finalMap=parse(f.tsbFinalMap,[]),completed=Array.isArray(student.completed)?student.completed:[];
    const classroom=parse(f.tsbLesson1V42,{});
    const ds=[
      dossier('DOSSIER 01','加急电报',[item('第一判断',f.tsbInitialChoice),item('判断理由',f.tsbInitialReason),item('还缺少的证据',f.tsbInitialMissingEvidence),item('首份封存记录',classroom.firstSnapshot)],completed.includes(1)),
      dossier('DOSSIER 02','胡先生委托',[item('人口概况',f.tsbPopulationObservation),item('证词判断',classroom.boundaryVerdict),item('下一步核查',classroom.boundaryClues),item('人口密集地区',f.tsbPopulationDenseArea),item('人口稀疏地区',f.tsbPopulationSparseArea),item('人口界线依据',f.tsbPopulationBoundaryReason),item('两张人口图的共性规律',f.tsbLineReflection),item('共性规律是否支持最初方向',f.tsbComparisonSupportV44),item('界线对迁移判断的支持与疑问',f.tsbPopulationLimitation),item('绘线记录',map.length?`已保存 ${map.length} 个绘线点或笔画`:'')],completed.includes(2)),
      dossier('DOSSIER 03','深度研究',[item('小组统一方向',f.tsbGroupDirection||f.tsbGroupPosition),item('小组选择理由',f.tsbGroupDirectionReason),item('个人迁移方向',f.tsbMigrationDirection),item('个人建议理由',f.tsbMigrationReason),item('证据审查',reviews),item('AI意见取舍',verdicts),item('引用材料',classroom.referenceType),item('引用说明',classroom.referenceNote),item('本次协查方式',classroom.aiMode==='ai'?'AI协查':classroom.aiMode==='local'?'教师线索卡':''),item('本次协查问题',classroom.aiQuestion),item('本次协查内容',classroom.aiMode==='local'?classroom.localHint:classroom.aiAnswer),item('下一步行动',classroom.aiResponse),item('AI意见处理与补证计划',classroom.aiAction44),item('自动分组',f.groupCode),item('已记录昵称',f.groupNickname)],completed.includes(3)),
      dossier('DOSSIER 04','发出复电',[item('最终选择',f.tsbFinalChoice),item('迁移建议',f.tsbFinalRecommendation||report?.recommendation),item('最终图上标注',finalMap.length?`已保存 ${finalMap.length} 个绘线点或笔画`:''),item('签发结局',window.TimeSpaceFinale.getEnding(report?.choice)?.title||f.tsbEndingTitle)],completed.includes(4)||!!report)
    ];
    const history=Array.isArray(student.aiHistory)?student.aiHistory:[];
    return{student,course:C1,info:CASES[C1],dossiers:ds,records:ds.reduce((n,d)=>n+d.items.length,0),done:ds.filter(d=>d.done).length,ai:history.filter(x=>x?.role==='assistant').length+verdicts.length,last:report?.confirmedAt||report?.createdAt||student.updatedAt||''};
  }

  function caseTwo(student){
    const d=student.topic1Lesson2||{},f=d.fields||{},cards=d.evidenceCards||{},completed=Array.isArray(d.completed)?d.completed:[];
    const comparisons=[2000,2010,2020].map(year=>item(`${year-10}—${year}年变化`,f['t1l2Change'+year])).filter(Boolean);
    const cardItems=Object.entries(cards).flatMap(([group,card])=>[
      item(`${group}组·图中发现`,card?.t1l2See),
      item(`${group}组·判断与理由`,card?.t1l2Judgment),
      item(`${group}组·例外或疑问`,card?.t1l2Exception),
      item(`${group}组·引用材料`,Array.isArray(card?.cited)&&card.cited.length?card.cited.map(id=>'材料'+String(id).padStart(2,'0')).join('、'):'')
    ]).filter(Boolean);
    const ds=[
      dossier('DOSSIER 01','重启旧档',[item('人口分布变化观察',f.t1l2InitialReason)],completed.includes('intro')||meaningful(f.t1l2InitialReason)),
      dossier('DOSSIER 02','追踪变化',comparisons,completed.includes('fourq')||comparisons.length===3),
      dossier('DOSSIER 03','证据研究',[...cardItems,item('AI校对取舍',d.aiDecision)],completed.includes('evidence')||Object.keys(cards).length>0),
      dossier('DOSSIER 04','签发复核',[item('全国大格局',f.t1l2NationalView),item('界线两侧内部变化',f.t1l2InternalView),item('变化原因',f.t1l2FactorsView),item('下一步证据',f.t1l2NextEvidence),item('调查经验',f.t1l2MethodChange),item('正式复核意见',d.reviewReport)],d.archiveCompleted||completed.includes('conclusion')&&!!d.reviewReport)
    ];
    const history=Array.isArray(d.aiHistory)?d.aiHistory:[];
    return{student,course:C2,info:CASES[C2],dossiers:ds,records:ds.reduce((n,x)=>n+x.items.length,0),done:ds.filter(x=>x.done).length,ai:history.length,last:d.archivedAt||d.reviewReport?.createdAt||student.updatedAt||''};
  }
  const recordFor=(student,key)=>key===C1?caseOne(student):caseTwo(student);
  const allRecords=key=>getStudents().map(student=>recordFor(student,key));
  function setText(el,value){if(el)el.textContent=value}

  function configureHero(key){
    const page=$('#page-teacher'),info=CASES[key],active=!!info;if(!page)return;page.classList.toggle('tsb39-dispatch',active);
    const hero=$('.teacher-v11-hero',page),badge=$('.teacher-v11-hero .badge',page),heading=$('.teacher-v11-hero h2',page),intro=$('.teacher-v11-hero p',page),actions=$$('.teacher-v11-actions .btn',page);
    if(active){hero?.setAttribute('data-case-code',info.code);setText(badge,'地理时空调查局 · 总署');setText(heading,'总署调度台');setText(intro,`${info.code} · ${info.title}。${info.subtitle}`);setText(actions[0],'进入案卷现场');setText(actions[1],'刷新调查记录')}
    else{hero?.removeAttribute('data-case-code');setText(badge,'教师后台');setText(heading,'课堂驾驶舱');setText(intro,'选择具体课时，推进课堂关卡，或进入课时直接操作；学生提交后可在当前课时视图中刷新查看。');setText(actions[0],'进入所选课时');setText(actions[1],'刷新实时数据')}
    setText($('#teacherCourseFilter option[value="'+C1+'"]'),'CASE001 · 内迁何处？四地抉择');
    setText($('#teacherCourseFilter option[value="'+C2+'"]'),'CASE002 · 那条线，今天还在吗？');
  }

  function configureLabels(key,records){
    const active=isCase(key),page=$('#page-teacher');if(!page)return;
    const stats=$$('.teacher-v11-stats .stat .muted',page),titles=$$('.teacher-v11-grid .card h3',page),allButton=$('.teacher-v11-grid .card .btn',page),source=$('.teacher-v11-grid .source',page),answerTitle=$('.teacher-answers-v11 h3',page),answerNote=$('.teacher-answers-v11 .muted',page);
    const use=(a,b)=>active?a:b;
    setText(stats[0],use('已建档调查员','已注册学生'));setText(stats[1],use('已收线索记录','本课已提交回答'));setText(stats[2],use('已完成案卷任务','本课已完成环节'));
    setText(titles[0],use('案卷签发控制','课堂关卡控制'));setText(titles[1],use('全局调查进度','本课实时汇总'));setText(allButton,use('签发全部案卷','全部开放'));setText(source,use('总署人员进入案卷不受限制；这里控制调查员收到四份案卷的节奏。','教师进入课时不受关卡限制；这里控制学生端课堂推进节奏。'));setText(answerTitle,use('调查员案卷与线索','学生真实进度与回答'));setText(answerNote,use('仅显示当前案件侦探版网页中形成的调查记录。','当前仅显示所选课时的数据。'));
    const heads=$$('.teacher-answers-v11 thead th',page),labels=active?['调查员','建档时间','案卷进度','线索记录','AI协查','最后活动','调阅']:['账号','注册时间','本课进度','已提交回答','AI交互','最近操作','回答详情'];heads.forEach((h,i)=>setText(h,labels[i]));
    if(!active)return;const info=CASES[key];
    $$('#gateControls .checkpoint',page).forEach((row,i)=>{setText($('span b',row),`${info.steps[i]?.[0]} · ${info.steps[i]?.[1]}`);const button=$('button',row);if(button)setText(button,row.classList.contains('done')?'暂停签发':'签发给调查员')});
    $$('#realSummary .checkpoint',page).forEach((row,i)=>setText(row,i<4?`${info.steps[i][1]}：${records.filter(r=>r.dossiers[i].done).length} 人完成`:`本案已有线索：${records.filter(r=>r.records).length} 人`));
  }

  function renderPanel(key,records){
    const page=$('#page-teacher');if(!page)return;let panel=$('#tsbDispatchPanelV39');if(!panel){panel=document.createElement('section');panel.id='tsbDispatchPanelV39';panel.className='tsb39-dispatch-panel';$('.teacher-answers-v11',page)?.before(panel)}
    if(!isCase(key)){panel.hidden=true;return}panel.hidden=false;const info=CASES[key];
    panel.innerHTML=`<div class="tsb39-case-head"><div><small>${info.code} · GENERAL DISPATCH</small><h3>${esc(info.title)}</h3><p>${esc(info.subtitle)} 调查员提交后，本页将按四份案卷归集。</p></div></div><div class="tsb39-dossier-grid">${info.steps.map((step,i)=>{const count=records.filter(r=>r.dossiers[i].done).length;return`<article class="tsb39-dossier ${count?'done':''}"><span>${step[0]}</span><b>${esc(step[1])}</b><em>${count} / ${records.length} 人完成</em></article>`}).join('')}</div>`;
  }

  function renderTable(records){
    const tb=$('#teacherTable');if(!tb)return;if(!records.length){tb.innerHTML='<tr><td colspan="7"><div class="teacher-v11-empty">尚无调查员建档</div></td></tr>';return}
    tb.innerHTML=records.sort((a,b)=>String(b.last).localeCompare(String(a.last))).map(r=>{const pct=Math.round(r.done/4*100);return`<tr><td><b>${esc(r.student.name||'')}</b></td><td>${esc(fmt(r.student.createdAt))}</td><td><div class="teacher-progress-v11"><b>${pct}% · ${r.done}/4份</b><div class="teacher-mini-progress-v11"><i style="width:${pct}%"></i></div></div></td><td>${r.records}</td><td>${r.ai}</td><td>${esc(fmt(r.last))}</td><td><button class="btn light tsb39-open-record" data-student="${esc(r.student.name||'')}">调阅完整案卷</button></td></tr>`}).join('');
    $$('.tsb39-open-record',tb).forEach(button=>button.addEventListener('click',()=>viewRecord(button.dataset.student)));
  }

  function renderDashboard(){
    if(typeof currentRole!=='undefined'&&currentRole!=='teacher')return;const key=selected();configureHero(key);
    if(!isCase(key)){configureLabels(key,[]);renderPanel(key,[]);return}
    const records=allRecords(key);configureLabels(key,records);renderPanel(key,records);renderTable(records);setText($('#registeredCount'),records.length);setText($('#teacherChats'),records.reduce((n,r)=>n+r.records,0));setText($('#teacherStages'),records.reduce((n,r)=>n+r.done,0));
  }

  function answerCard(d){return`<article class="tsb39-answer-file ${d.done?'complete':''}"><header><span>${esc(d.code)}</span><b>${esc(d.title)}</b></header>${d.items.length?d.items.map(x=>`<div class="tsb39-answer-item"><strong>${esc(x.label)}</strong><p>${esc(x.value)}</p></div>`).join(''):'<div class="tsb39-empty">尚未留下新版调查记录</div>'}</article>`}
  function viewRecord(name){
    const key=selected(),student=getStudents().find(s=>String(s.name||'')===String(name));if(!student||!isCase(key))return;const r=recordFor(student,key),modal=$('#studentAnswerModal');if(!modal)return;modal.classList.add('tsb39-dispatch-modal');setText($('#studentAnswerTitle'),`${student.name||'调查员'} · ${r.info.code} 完整案卷`);setText($('#studentAnswerMeta'),`已完成 ${r.done}/4 份案卷 · 留下 ${r.records} 项线索 · AI协查 ${r.ai} 次 · 最后活动 ${fmt(r.last)}`);$('#studentAnswerContent').innerHTML=`<div class="tsb39-answer-grid">${r.dossiers.map(answerCard).join('')}</div>`;modal.classList.remove('hidden');
  }
  const exportRows=key=>allRecords(key).flatMap(r=>r.dossiers.flatMap(d=>d.items.map(x=>({student:r.student.name||'',course:key,step:`${d.code} · ${d.title}`,task:x.label,answer:x.value,time:r.last||r.student.updatedAt||''}))));

  const oldRender=window.renderTeacher,oldView=window.viewStudentAnswersV49,oldExport=window.exportRowsV49,oldToggle=window.teacherToggleGateV11,oldOpenAll=window.teacherOpenAllGatesV11;
  if(typeof oldRender==='function')window.renderTeacher=function(){const out=oldRender.apply(this,arguments);setTimeout(renderDashboard,30);return out};
  window.viewStudentAnswersV49=function(name){if(isCase(selected()))return viewRecord(name);$('#studentAnswerModal')?.classList.remove('tsb39-dispatch-modal');return oldView?.apply(this,arguments)};
  window.exportRowsV49=function(){const key=selected();return isCase(key)?exportRows(key):(oldExport?.apply(this,arguments)||[])};
  window.teacherToggleGateV11=function(index){
    const key=selected();if(!isCase(key))return oldToggle?.apply(this,arguments);let all={};try{all=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}')}catch(_){ }all[key]=Array.isArray(all[key])&&all[key].length===4?all[key]:[true,false,false,false];all[key][index]=!all[key][index];GeoMindLocal.setItem('geomindLessonGatesV11',JSON.stringify(all));window.dispatchEvent(new Event('geomind-gates-v11'));window.renderGates?.();window.renderTeacher?.();window.toast?.(`${CASES[key].steps[index][1]}已${all[key][index]?'签发':'暂停签发'}`);
  };
  window.teacherOpenAllGatesV11=function(){
    const key=selected();if(!isCase(key))return oldOpenAll?.apply(this,arguments);let all={};try{all=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}')}catch(_){ }all[key]=[true,true,true,true];GeoMindLocal.setItem('geomindLessonGatesV11',JSON.stringify(all));window.dispatchEvent(new Event('geomind-gates-v11'));window.renderGates?.();window.renderTeacher?.();window.toast?.('四份案卷已全部签发给调查员');
  };
  window.GeoMindTeacherDispatchV39={render:renderDashboard,recordFor,version:'3.9.1'};
  const init=()=>{setTimeout(renderDashboard,80)};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
