(function(){
const COURSE_V11=[
 {key:'专题一·第一课时',label:'CASE001 · 内迁何处？四地抉择',mode:1,total:4,steps:['关卡一','关卡二','关卡三','关卡四']},
 {key:'专题一·第二课时',label:'CASE002 · 那条线，今天还在吗？',mode:4,total:4,steps:['环节一','环节二','环节三','环节四']},
 {key:'专题二·第一课时',label:'CASE003 · 田野为什么被分开？',mode:2,total:4,steps:['关卡一','关卡二','关卡三','关卡四']},
 {key:'专题二·第二课时',label:'CASE004 · 南稻北麦之外，边界在哪里？',mode:8,total:4,steps:['作物寻踪','四线取证','叠图追因','跨图复核']},
 {key:'专题三·第一课时',label:'CASE005 · 淮河的水为什么难以排出？',mode:3,total:4,steps:['关卡一','关卡二','关卡三','关卡四']},
 {key:'专题三·第二课时',label:'CASE006 · 总渠之后，为什么还要入海水道？',mode:5,total:4,steps:["先答与建渠", "画线与论证", "讨论与再答", "淮河的未来"]},
 {key:'专题四·第一课时',label:'CASE007 · 一片海的重要性从何而来？',mode:6,total:4,steps:['关卡一','关卡二','关卡三','关卡四']},
 {key:'专题四·第二课时',label:'CASE008 · 一条海峡，何以牵动一片海？',mode:7,total:4,steps:['关卡一','关卡二','关卡三','关卡四']}
];
const MODE_TO_COURSE_V11=Object.fromEntries(COURSE_V11.map(x=>[x.mode,x.key]));
const LESSON_GATES_KEY_V11='geomindLessonGatesV11';
const $v11=id=>document.getElementById(id);
function selectedCourseV11(){return $v11('teacherCourseFilter')?.value||GeoMindLocal.getItem('geomindTeacherCourseV11')||'专题一·第一课时'}
function courseConfigV11(key=selectedCourseV11()){return COURSE_V11.find(x=>x.key===key)||COURSE_V11[0]}
function readLessonGatesV11(){let g={};try{g=JSON.parse(GeoMindLocal.getItem(LESSON_GATES_KEY_V11)||'{}')}catch{}for(const c of COURSE_V11)if(!Array.isArray(g[c.key])||g[c.key].length!==c.total)g[c.key]=Array.from({length:c.total},(_,i)=>i===0);return g}
function writeLessonGatesV11(g){GeoMindLocal.setItem(LESSON_GATES_KEY_V11,JSON.stringify(g));window.dispatchEvent(new Event('geomind-gates-v11'))}
function lessonGateV11(key,n){if(key==='专题二·第二课时')return true;if(currentRole==='teacher')return true;return !!readLessonGatesV11()[key]?.[n-1]}
function denyGateV11(){toast('该关卡尚未由教师开放')}

function normalizeCourseV11(v){return v==='第1节课'||v==='专题一·胡焕庸线'?'专题一·第一课时':v}
function meaningfulV11(v){if(v==null)return false;if(typeof v!=='string')return true;const t=v.trim();if(!t||t==='[]'||t==='{}'||/^[,\s]+$/.test(t))return false;try{const x=JSON.parse(t);if(Array.isArray(x))return x.some(meaningfulV11);if(x&&typeof x==='object')return Object.values(x).some(meaningfulV11)}catch{}return true}
const teacherRowsCache49=new WeakMap();
function rowsForStudentV11(d,key){const collector=window.collectStudentRowsV49,stamp=d.updatedAt;let cached=teacherRowsCache49.get(d);if(!cached||cached.collector!==collector||cached.stamp!==stamp){let rows=[];try{rows=typeof collector==='function'?collector(d):[]}catch(e){console.warn('collect rows',e)}cached={collector,stamp,byCourse:new Map()};for(const r of rows){const row={...r,course:normalizeCourseV11(r.course),answer:typeof r.answer==='string'?r.answer:JSON.stringify(r.answer,null,2)};if(meaningfulV11(row.answer)){if(!cached.byCourse.has(row.course))cached.byCourse.set(row.course,[]);cached.byCourse.get(row.course).push(row)}}teacherRowsCache49.set(d,cached)}return cached.byCourse.get(key)||[]}

function doneFlagsV11(d,key){
 const has=(arr,x)=>Array.isArray(arr)&&arr.includes(x);
 if(key==='专题一·第一课时')return [1,2,3,4].map(n=>has(d.completed,n));
 if(key==='专题一·第二课时'){const a=d.topic1Lesson2?.completed||[];return ['intro','fourq','evidence','conclusion'].map(x=>has(a,x))}
 if(key==='专题二·第一课时'){const a=d.agriculture?.completed||[];return [has(a,'jiangsuInitial'),has(a,'methods')||(has(a,'evidence')&&has(a,'jiangsuRevision')),has(a,'anhuiInitial'),has(a,'scale')]}
 if(key==='专题二·第二课时'){const a=d.agricultureLesson2?.completed||[];return [1,2,3,5].map(n=>has(a,'stage'+n))}
 if(key==='专题三·第一课时'){const a=d.huaihe?.completed||[];return [has(a,'problem'),has(a,'terrain')||has(a,'detailedTerrain')||has(a,'profile'),has(a,'plan')||has(a,'schemeExecution'),has(a,'reflection')||has(a,'zhiHuaiReflection')||has(a,'archive')]}
 if(key==='专题三·第二课时'){const h=d.huaiheLesson2R73||d.huaiheLesson2||{},a=h.completed||[],keys=h.version==='R73'||h.schemaVersion==='R73'?['inquiry','evidence','discussion','future']:['question','system','evaluation','memo'];return keys.map(x=>has(a,x))}
 if(key==='专题四·第一课时'){const a=d.defense?.l1?.completed||[];return ['opening','taskPlan','evidenceReady','brief'].map(x=>has(a,x)||(x==='evidenceReady'&&has(a,'gapReview')))}
 if(key==='专题四·第二课时'){const a=d.defense?.l2?.completed||[];return ['framework','diagnosis','comparison','final'].map(x=>has(a,x))}
 return []
}
function aiCountV11(d,key){const paths={'专题一·第一课时':d.aiHistory,'专题一·第二课时':d.topic1Lesson2?.aiHistory,'专题二·第一课时':d.agriculture?.aiHistory,'专题二·第二课时':d.agricultureLesson2?.aiHistory,'专题三·第一课时':d.huaihe?.aiHistory,'专题三·第二课时':d.huaiheLesson2?.aiHistory,'专题四·第一课时':d.defense?.l1?.aiHistory,'专题四·第二课时':d.defense?.l2?.aiHistory};return paths[key]?.length||0}
function lastTimeV11(d,rows){return rows.map(x=>x.time).filter(Boolean).sort().at(-1)||d.updatedAt||''}

window.teacherCourseChangedV11=function(key){GeoMindLocal.setItem('geomindTeacherCourseV11',key);if($v11('teacherCourseFilter')&&$v11('teacherCourseFilter').value!==key)$v11('teacherCourseFilter').value=key;if($v11('teacherQuickCourseV11'))$v11('teacherQuickCourseV11').value=key;renderTeacher()};
window.renderGates=function(){const host=$v11('gateControls');if(!host||currentRole!=='teacher')return;const cfg=courseConfigV11(),g=readLessonGatesV11()[cfg.key];host.innerHTML=g.map((on,i)=>`<div class="split checkpoint ${on?'done':''}"><span><b>${cfg.steps[i]}</b></span><button class="btn ${on?'danger':'green'}" onclick="teacherToggleGateV11(${i})">${on?'关闭学生入口':'向学生开放'}</button></div>`).join('')};
window.teacherToggleGateV11=function(i){const cfg=courseConfigV11(),all=readLessonGatesV11();all[cfg.key][i]=!all[cfg.key][i];writeLessonGatesV11(all);renderGates();toast(`${cfg.steps[i]}已${all[cfg.key][i]?'开放':'关闭'}`)};
window.teacherOpenAllGatesV11=function(){const cfg=courseConfigV11(),all=readLessonGatesV11();all[cfg.key]=Array(cfg.total).fill(true);writeLessonGatesV11(all);renderGates();toast('本课学生入口已全部开放')};

window.renderTeacher=function(){
 if(currentRole!=='teacher')return;const key=selectedCourseV11(),cfg=courseConfigV11(key),students=getAllStudents(),tb=$v11('teacherTable');if(!tb)return;
 GeoMindLocal.setItem('geomindTeacherCourseV11',key);if($v11('teacherQuickCourseV11'))$v11('teacherQuickCourseV11').value=key;
 const rec=students.map(d=>{const rows=rowsForStudentV11(d,key),flags=doneFlagsV11(d,key),done=flags.filter(Boolean).length;return{d,rows,flags,done,ai:aiCountV11(d,key),last:lastTimeV11(d,rows)}});
 $v11('registeredCount').textContent=students.length;$v11('teacherChats').textContent=rec.reduce((n,x)=>n+x.rows.length,0);$v11('teacherStages').textContent=rec.reduce((n,x)=>n+x.done,0);
 $v11('realSummary').innerHTML=cfg.steps.map((name,i)=>`<div class="checkpoint ${rec.some(x=>x.flags[i])?'done':''}">${name}：${rec.filter(x=>x.flags[i]).length} 人完成</div>`).join('')+`<div class="checkpoint">本课已有回答：${rec.filter(x=>x.rows.length).length} 人</div>`;
 renderGates();$v11('teacherSharePanelV11')?.classList.toggle('hidden',key!=='专题一·第一课时');if(key==='专题一·第一课时')renderTeacherShareV11();
 if(!students.length){tb.innerHTML='<tr><td colspan="7"><div class="teacher-v11-empty">暂无注册学生或操作数据</div></td></tr>';return}
 tb.innerHTML=rec.sort((a,b)=>String(b.last).localeCompare(String(a.last))).map(x=>{const pct=Math.round(x.done/cfg.total*100);return `<tr><td><b>${escapeHtml(x.d.name||'')}</b></td><td>${formatTime(x.d.createdAt)}</td><td><div class="teacher-progress-v11"><b>${pct}% · ${x.done}/${cfg.total}</b><div class="teacher-mini-progress-v11"><i style="width:${pct}%"></i></div></div></td><td>${x.rows.length}</td><td>${x.ai}</td><td>${formatTime(x.last)}</td><td><button class="btn light" onclick="viewStudentAnswersV49('${escapeHtml(x.d.name||'').replace(/'/g,'&#39;')}')">查看全部回答</button></td></tr>`}).join('')
};
window.viewStudentAnswersV49=function(name){const key=selectedCourseV11(),d=getAllStudents().find(x=>x.name===name);if(!d)return;const rows=rowsForStudentV11(d,key),flags=doneFlagsV11(d,key);$v11('studentAnswerTitle').textContent=(d.name||'学生')+' · '+key;$v11('studentAnswerMeta').textContent=`已完成 ${flags.filter(Boolean).length}/${flags.length} 个环节 · 已提交 ${rows.length} 项回答 · 最近操作 ${formatTime(lastTimeV11(d,rows))}`;$v11('studentAnswerContent').innerHTML=rows.length?rows.map(r=>`<div class="answer-step-v49"><h4>${escapeHtml(r.step)} · ${escapeHtml(r.task)}</h4><div class="answer-value-v49">${escapeHtml(r.answer)}</div><div class="answer-time-v49">记录时间：${escapeHtml(formatTime(r.time))}</div></div>`).join(''):'<div class="teacher-v11-empty">该课程暂无已提交回答</div>';$v11('studentAnswerModal').classList.remove('hidden')};
window.exportRowsV49=function(){const key=selectedCourseV11();return getAllStudents().flatMap(d=>rowsForStudentV11(d,key))};

window.renderTeacherShareV11=function(){const sel=$v11('teacherShareStudentV11');if(!sel)return;const list=getAllStudents().filter(d=>meaningfulV11(d.fields?.stage1LineReason)||meaningfulV11(d.fields?.stage1DebateReason)||meaningfulV11(d.fields?.stage1Drawing1935)||meaningfulV11(d.fields?.stage1Drawing1990));const old=sel.value;sel.innerHTML='<option value="">选择已提交学生</option>'+list.map(d=>`<option value="${escapeHtml(d.name||'')}">${escapeHtml(d.name||'')} · ${d.fields?.stage1DebateStance||'已提交绘线'}</option>`).join('');if([...sel.options].some(o=>o.value===old))sel.value=old;if(!list.length)$v11('teacherShareDisplayV11').innerHTML='<div class="teacher-v11-empty" style="margin-top:14px">本课尚无学生提交绘线观点</div>'};
window.showTeacherShareV11=function(){const name=$v11('teacherShareStudentV11')?.value,d=getAllStudents().find(x=>x.name===name);if(!d)return toast('请选择一名已提交学生');const f=d.fields||{},m1=$v11('map1935')?.querySelector('img')?.src||'',m2=$v11('map1990')?.querySelector('img')?.src||'',svg=v=>typeof lineSvgV73==='function'?lineSvgV73(v):'';$v11('teacherShareDisplayV11').innerHTML=`<div class="share-grid" style="margin-top:14px"><div><b>1935年 · ${escapeHtml(name)}</b><div class="share-map-v73"><img loading="lazy" decoding="async" src="${m1}">${svg(f.stage1Drawing1935)}</div></div><div><b>1990年 · ${escapeHtml(name)}</b><div class="share-map-v73"><img loading="lazy" decoding="async" src="${m2}">${svg(f.stage1Drawing1990)}</div></div></div><div class="notice" style="margin-top:12px"><b>绘线理由：</b>${escapeHtml(f.stage1LineReason||'未填写')}<br><b>课堂立场：</b>${escapeHtml(f.stage1DebateStance||'未填写')}<br><b>观点理由：</b>${escapeHtml(f.stage1DebateReason||'未填写')}</div>`};

function seedTeacherLessonV11(){
 data=cloneDefaultData();data.role='teacher';data.name='教师预览';
 data.completed=[1,2,3,4];
 data.topic1Lesson2={fields:{},completed:['intro','fourq','evidence','hearing','conclusion'],evidenceCards:{},cited:[],imageViews:[],pdfReads:[],critiques:[],aiHistory:[],logs:[]};
 data.agriculture={fields:{},completed:['jiangsuInitial','jiangsuCompare','observations','evidence','methods','anhuiBlueprint','anhuiInitial','anhuiRevision','scale','reflection'],logs:[],xp:700,drawings:{},aiHistory:[]};
 data.agricultureLesson2={version:1,fields:{},completed:['stage1','stage2','stage3','stage4','stage5'],drawings:{chinaInitial:[],chinaEvidenceRevision:[],chinaStudentInitial:[],chinaStudentFinal:[]},groupEvidence:{},regionRows:[],aiHistory:[],logs:[]};
 data.huaihe={fields:{},completed:['problem','contours','flow','terrain','detailedTerrain','profile','route','plan','schemeExecution','conference','stage4ReflectionDraft','zhiHuaiReflection','reflection','archive','sandbox','dataClass'],logs:[],xp:400,contours:[],route:[]};
 data.huaiheLesson2={fields:{},completed:['question','system','evaluation','memo'],logs:[],xp:800,aiHistory:[],scenarioRuns:[],laterRevealed:true};
 data.defense={l1:{fields:{},completed:['opening','firstAI','firstReview','taskPlan','gapAI','gapReview','brief'],evidence:{},aiHistory:[],maps:{}},l2:{fields:{},completed:['framework','diagnosis','comparison','final'],aiHistory:[],maps:{},cited:[],favorites:[]},reading:{}};
}
window.teacherEnterSelectedCourseV11=function(){const key=selectedCourseV11(),cfg=courseConfigV11(key);seedTeacherLessonV11();if(cfg.mode===8)enterAgriLesson2();else if(cfg.mode===6)enterDefenseLesson(1);else if(cfg.mode===7)enterDefenseLesson(2);else enterCourse(cfg.mode);requestAnimationFrame(()=>installTeacherQuickbarV11());toast('教师预览已进入，全部关卡可直接操作')};
window.teacherReturnDashboardV11=function(){byId('courseHub')?.classList.add('hidden');showPage('teacher');installTeacherQuickbarV11();renderTeacher()};
function installTeacherQuickbarV11(){let bar=$v11('teacherQuickbarV11');if(!bar){bar=document.createElement('div');bar.id='teacherQuickbarV11';bar.className='teacher-quickbar-v11';bar.innerHTML='<select id="teacherQuickCourseV11" onchange="teacherCourseChangedV11(this.value)">'+COURSE_V11.map(c=>`<option value="${c.key}">${c.label||c.key}</option>`).join('')+'</select><button class="btn primary" onclick="teacherEnterSelectedCourseV11()">进入课时</button><button class="btn outline" onclick="teacherReturnDashboardV11()">课堂驾驶舱</button>';$v11('pageTitle')?.parentElement?.appendChild(bar)}bar.classList.toggle('hidden',currentRole!=='teacher');if($v11('teacherQuickCourseV11'))$v11('teacherQuickCourseV11').value=selectedCourseV11()}

const SOURCE_V11={
 '专题一·第一课时':[['1935年《中国人口之分布》原始论文','原始论证与研究步骤。','t1-original'],['名词解释与生平结语','理解概念源流与研究者经历。','t1-reading'],['胡焕庸著述摘编','用于人口、人地关系与地理教育迁移。','t1-quotes']],
 '专题一·第二课时':[['本课论文导读资料','稳定性、城市化与时空尺度证据。','t1l2-papers'],['四组证据材料','按研究对象、尺度、指标与时间审查。','t1l2-materials']],
 '专题二·第一课时':[['江苏农产图与区划史料','用于快速分区和区划方法解码。','agri-s2'],['安徽与江宁县材料','用于自主区划与尺度检验。','agri-s3']],
 '专题二·第二课时':[['中国地形气候重要分界图','用于核对农产分界与自然条件。','ag2-s2'],['1936年中国农业区域图','提交自主方案后用于历史比较。','ag2-s4'],['人口密度与现代省区图','用于区划检验与空间定位。','ag2-s5']],
 '专题三·第一课时':[['《两淮水利概论（附图）》','古籍、水道与治淮原刊。','h1-archive'],['《治淮二三事》','关卡四必读的治淮回忆材料。','h1-chron'],['《淮水安澜胡焕庸》','治淮研究背景与实践材料。','h1-anlan']],
 '专题三·第二课时':[['《淮水安澜胡焕庸》课堂导读','用于工程后评价、历史反思与持续研究。','h2-journal'],['第一课时工程史料回看','把前课方案与后续工程放在时间链中比较。','h1-chron']],
 '专题四·第一课时':[['胡焕庸的地缘战略思想及其时代价值','理解地缘研究的时代线索。','d-strategy'],['钓鱼岛与琉球归属','第一课时选读材料。','d-islands']],
 '专题四·第二课时':[['胡焕庸的地缘战略思想及其时代价值','两课时共享的专题资料。','d-strategy'],['海上通道关键节点研究','第二课时方法选读材料。','d-methods']]
};
window.sourceOpenV11=function(a){const run={
 't1-original':()=>openTeachingPdf('original'),'t1-reading':()=>openTeachingPdf('term'),'t1-quotes':()=>openV46Pdf('quotes'),
 't1l2-papers':()=>showT1L2Page('t1l2-papers'),'t1l2-materials':()=>showT1L2Page('t1l2-stage3'),
 'agri-s2':()=>showAgriPage('agri-stage2'),'agri-s3':()=>showAgriPage('agri-stage3'),
 'ag2-s2':()=>openAgri2Stage(2),'ag2-s4':()=>openAgri2Stage(4),'ag2-s5':()=>openAgri2Stage(5),
 'h1-archive':()=>openHuaiheArchivePdf(),'h1-chron':()=>openHuaihePdf('chron'),'h1-anlan':()=>openHuaihePdf('anlan'),'h2-journal':()=>openHuaihe2JournalPdf(),
 'd-strategy':()=>openDefensePdf('strategy',1),'d-islands':()=>openDefensePdf('islands',1),'d-methods':()=>openDefensePdf('methods',1)
 }[a];if(run)run()};
window.renderLessonSourcesV11=function(){const key=MODE_TO_COURSE_V11[currentLesson]||selectedCourseV11(),host=$v11('lessonSourcesV11');if(!host)return;$v11('sourcesLessonTitleV11').textContent=(window.GeoMindV44?.courseLabel(key)||key)+' · 资料与说明';host.innerHTML='<div class="sources-v11-grid">'+(SOURCE_V11[key]||[]).map(x=>`<article class="sources-v11-card"><span class="sources-v11-tag">本课资料</span><h3>${escapeHtml(x[0])}</h3><p>${escapeHtml(x[1])}</p><button class="btn light" onclick="sourceOpenV11('${x[2]}')">打开资料</button></article>`).join('')+'</div>'};

function updateAiContextV11(){if($v11('aiLessonTitleV11'))$v11('aiLessonTitleV11').textContent='案卷调查助手';if($v11('aiLessonContextV11'))$v11('aiLessonContextV11').textContent='自由提问 · 一起探索 · 查证与思考'}
const oldShowPageV11=window.showPage;window.showPage=function(page,btn){const r=oldShowPageV11?.(page,btn);if(page==='teacher')renderTeacher();if(page==='sources')renderLessonSourcesV11();if(page==='ai')updateAiContextV11();return r};

// 统一学生端课堂入口；各课原有提交先后关系继续生效。
function teacherDirectStageV11(key,n,btn){if(key==='专题一·第一课时')return showPage('stage'+n,btn);if(key==='专题一·第二课时')return showT1L2Page('t1l2-stage'+n,btn);if(key==='专题二·第一课时')return showAgriPage('agri-stage'+n,btn);if(key==='专题二·第二课时')return openAgri2Stage(n,btn);if(key==='专题三·第一课时')return showHuaihePage('huaihe-stage'+n,btn);if(key==='专题三·第二课时')return showHuaihe2Page('huaihe2-stage'+n,btn);if(key==='专题四·第一课时'||key==='专题四·第二课时'){const lesson=key.includes('第一')?1:2;showDefensePage(lesson===1?'defense-l1':'defense-l2',btn);return openDefStep(lesson,n)}}
const oldOpenStageV11=window.openStage;window.openStage=function(n,btn){const key=currentRole==='teacher'?selectedCourseV11():(MODE_TO_COURSE_V11[currentLesson]||'专题一·第一课时');if(currentRole==='teacher')return teacherDirectStageV11(key,n,btn);if(key==='专题三·第二课时')return window.GeoMindLesson6R73?.open?.(Number(n));if(key!=='专题二·第二课时'&&!lessonGateV11(key,n))return denyGateV11();return oldOpenStageV11?.(n,btn)};
if(typeof openAgriStage==='function'){const old=openAgriStage;openAgriStage=function(n,btn){if(currentRole==='student'&&!lessonGateV11('专题二·第一课时',n))return denyGateV11();if(currentRole==='teacher')return showAgriPage('agri-stage'+n,btn);return old(n,btn)}}
if(typeof openT1L2Stage==='function'){const old=openT1L2Stage;openT1L2Stage=function(n,btn){if(currentRole==='student'&&!lessonGateV11('专题一·第二课时',n))return denyGateV11();if(currentRole==='teacher')return showT1L2Page('t1l2-stage'+n,btn);return old(n,btn)}}
if(typeof openHuaiheStage==='function'){const old=openHuaiheStage;openHuaiheStage=function(n,btn){if(currentRole==='student'&&!lessonGateV11('专题三·第一课时',n))return denyGateV11();return old(n,btn)}}
if(typeof openHuaihe2Stage==='function'){const old=openHuaihe2Stage;openHuaihe2Stage=function(n,btn){/* R74: the lesson controller refreshes the server gate. */return old(n,btn)}}
if(typeof window.openDefStep==='function'){const old=window.openDefStep;window.openDefStep=function(lesson,step){const key=`专题四·第${lesson===1?'一':'二'}课时`;if(currentRole==='student'&&!lessonGateV11(key,step)){window.syncDefenseClassGateView?.(lesson,step,false);return denyGateV11()}return old(lesson,step)}}
if(typeof window.openAgri2Stage==='function'){const old=window.openAgri2Stage;window.openAgri2Stage=function(n,btn){return old(n,btn)}}

// 登录时先准备课程大厅，再一次性显示平台，消除第一课时闪屏。
const oldEnterPlatformV11=window.enterPlatform;window.enterPlatform=function(role,name){document.body.classList.add('geomind-login-transition-v11');if(role==='student'){$v11('courseHub')?.classList.remove('hidden');document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'))}oldEnterPlatformV11(role,name);if(role==='student'){$v11('courseHub')?.classList.remove('hidden');$v11('courseReturnBtn')?.classList.add('hidden');document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));if(typeof renderCourseHubV48==='function')renderCourseHubV48()}installTeacherQuickbarV11();requestAnimationFrame(()=>document.body.classList.remove('geomind-login-transition-v11'))};
const oldTeacherLoginV11=window.teacherLogin;window.teacherLogin=function(){oldTeacherLoginV11();if(currentRole==='teacher'){installTeacherQuickbarV11();renderTeacher()}};
const oldLogoutV11=window.logout;window.logout=function(){oldLogoutV11();$v11('teacherQuickbarV11')?.classList.add('hidden')};

function initV11(){const saved=GeoMindLocal.getItem('geomindTeacherCourseV11')||COURSE_V11[0].key;if($v11('teacherCourseFilter')&&[...$v11('teacherCourseFilter').options].some(o=>o.value===saved))$v11('teacherCourseFilter').value=saved;installTeacherQuickbarV11();renderLessonSourcesV11();const first=$v11('ag2-map-initial');first?.classList.add('reference-on');$v11('nav-t1l2-archive')?.remove();$v11('page-t1l2-archive')?.remove()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initV11,{once:true});else initV11();
window.geomindV11Audit=function(){const ids=[...document.querySelectorAll('[id]')].map(x=>x.id),dups=ids.filter((x,i)=>ids.indexOf(x)!==i),oldAi=['精准提问','四要素'].join(''),oldCount=['五个专题','十个课时'].join(' · ');return{version:'11.0',courses:COURSE_V11.map(x=>x.key),teacherFilterOptions:[...($v11('teacherCourseFilter')?.options||[])].map(o=>o.textContent),teacherQuickbar:!!$v11('teacherQuickbarV11'),mapVisible:getComputedStyle(document.querySelector('.ag2-map-transform img')).opacity,mapEmbedded:document.querySelector('#ag2-map-initial img')?.src.startsWith('data:image/jpeg;base64,'),duplicateIds:[...new Set(dups)],obsoleteAiText:document.body.innerText.includes(oldAi),courseCountSlogan:document.body.innerText.includes(oldCount) }};
})();
