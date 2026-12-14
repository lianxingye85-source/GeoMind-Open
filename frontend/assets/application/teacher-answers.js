// ===== v4.9 教师回答采集、Word/Excel导出、考点检索与智能审题 =====
const FIELD_META_V49={
 observation:['第1节课','关卡一·第1步','地图观察'],rawQuestion:['第1节课','关卡一·第1步','原始疑问'],rawAnswer:['第1节课','关卡一·第2步','首次AI回答'],stage1Drawing1935:['第1节课','关卡一·第3步','1935年分界线绘制'],stage1Drawing1990:['第1节课','关卡一·第3步','1990年分界线绘制'],stage1LineComparison:['第1节课','关卡一·第4步','胡焕庸线两侧差异说明'],
 scope:['第1节课','关卡二·实操优化','时空范围'],factors:['第1节课','关卡二·实操优化','研究要素'],core:['第1节课','关卡二·实操优化','核心疑问'],need:['第1节课','关卡二·实操优化','探究需求'],optimizedQuestion:['第1节课','关卡二·实操优化','结构化问题'],reflection2:['第1节课','关卡二·反思','优化前后反思'],stage2DebugHistory:['第1节课','关卡二·调试记录','多轮提示词与AI生成结果'],
 stage3MethodHypothesis:['第1节课','关卡三·史料研究','研究路径初步判断'],historyReflection:['第1节课','关卡三·史料研究','史料学习反思'],selectedPack:['第1节课','关卡三·小组合作','选择的案例包'],questionChain:['第1节课','关卡三·研究方案','原始研究方案'],researchPlanFinal:['第1节课','关卡三·研究方案','最终研究方案'],groupResearchFocus:['第1节课','关卡三·小组合作','本组研究问题'],groupResearchMethod:['第1节课','关卡三·小组合作','本组初步研究方法'],multiView:['第1节课','关卡三·多元视角','多视角探究结果'],
 geoSelectedMaterial:['第1节课','关卡四·提问迁移','选择的非人口材料'],geoRawQuestion:['第1节课','关卡四·提问迁移','朴素问题'],geoQuestionPlan:['第1节课','关卡四·提问迁移','问题改进思路'],geoFinalQuestion:['第1节课','关卡四·提问迁移','最终地理研究问题'],geoQuestionReflection:['第1节课','关卡四·提问迁移','修改理由'],lesson1UsabilityFeedback:['第1节课','关卡四·试用反馈','课堂试用反馈'],pathSummary:['第1节课','关卡四·总结','学习路径总结'],abilitySummary:['第1节课','关卡四·总结','核心能力总结'],summarySubmittedAt:['第1节课','关卡四·总结','总结提交时间']
};
function fieldDisplayV49(k,v){if(k==='stage2DebugHistory'&&Array.isArray(v))return v.map((x,i)=>`第${i+1}次调试\n四要素：${[x.scope,x.factors,x.core,x.need].filter(Boolean).join('｜')}\nAI生成：${x.answer||''}`).join('\n\n');if(typeof v==='object')return JSON.stringify(v,null,2);return String(v??'')}
function collectStudentRowsV49(d){const rows=[];Object.entries(d.fields||{}).forEach(([k,v])=>{if(v==null||v===''||(Array.isArray(v)&&!v.length))return;const m=FIELD_META_V49[k]||['第1节课','其他记录',k];rows.push({student:d.name||'',course:m[0],step:m[1],task:m[2],answer:fieldDisplayV49(k,v),time:k==='summarySubmittedAt'?String(v):d.updatedAt||''})});(Array.isArray(d.aiHistory)?d.aiHistory:[]).forEach((x,i)=>rows.push({student:d.name||'',course:'第1节课',step:'案卷调查助手',task:`第${i+1}次AI交互`,answer:`学生：${x.user||x.prompt||''}\nAI：${x.ai||x.answer||''}`,time:x.time||d.updatedAt||''}));return rows}
function submitStage4Summary(){const p=byId('pathSummary')?.value.trim()||'',a=byId('abilitySummary')?.value.trim()||'';if(p.length<15||a.length<15){toast('两项总结均请至少填写15字');return}saveField('pathSummary',p);saveField('abilitySummary',a);data.fields.summarySubmittedAt=new Date().toISOString();data.logs.push({time:data.fields.summarySubmittedAt,type:'stage4_summary_submit',pathLength:p.length,abilityLength:a.length});save();const st=byId('summarySubmitStatus');if(st)st.textContent='已提交：'+formatTime(data.fields.summarySubmittedAt);toast('学习总结已提交，教师后台可查看')}
function closeStudentAnswerModal(){byId('studentAnswerModal')?.classList.add('hidden')}
function viewStudentAnswersV49(name){const d=getAllStudents().find(x=>x.name===name);if(!d)return;const rows=collectStudentRowsV49(d);byId('studentAnswerTitle').textContent=(d.name||'学生')+'的全部回答';byId('studentAnswerMeta').textContent=`第一课时完成 ${completedStageCount(d)}/4 个关卡 · AI交互 ${studentCount(d.chatCount)} 次 · 最近操作 ${formatTime(d.updatedAt)}`;const groups={};rows.forEach(r=>{(groups[r.course]??=[]).push(r)});byId('studentAnswerContent').innerHTML=Object.entries(groups).map(([course,arr])=>`<section class="answer-course-v49"><h3>${escapeHtml(course)}</h3>${arr.map(r=>`<div class="answer-step-v49"><h4>${escapeHtml(r.step)} · ${escapeHtml(r.task)}</h4><div class="answer-value-v49">${escapeHtml(r.answer)}</div><div class="answer-time-v49">记录时间：${escapeHtml(formatTime(r.time))}</div></div>`).join('')}</section>`).join('')||'<div class="muted">暂无已提交回答。</div>';byId('studentAnswerModal').classList.remove('hidden')}
renderTeacher=function(){const tb=byId('teacherTable');if(!tb||currentRole!=='teacher')return;const students=getAllStudents();const totalChats=students.reduce((a,d)=>a+studentCount(d.chatCount),0),totalStages=students.reduce((a,d)=>a+completedStageCount(d),0);byId('registeredCount').textContent=students.length;byId('teacherChats').textContent=totalChats;byId('teacherStages').textContent=totalStages;const raw=students.filter(d=>String(d.fields?.rawQuestion||'').trim()).length,opt=students.filter(d=>String(d.fields?.optimizedQuestion||'').trim()).length,group=students.filter(d=>studentCount(d.groupMessages)>0).length,finished=students.filter(d=>completedStageCount(d)===4).length;byId('realSummary').innerHTML=[`已提交原始问题：${raw} 人`,`已形成优化问题：${opt} 人`,`参与小组发言：${group} 人`,`完成全部关卡：${finished} 人`].map((t,i)=>`<div class="checkpoint ${i===3&&finished?'done':''}">${t}</div>`).join('');if(!students.length){tb.innerHTML='<tr><td colspan="8" class="muted">暂无注册学生或操作数据</td></tr>';return}tb.innerHTML=students.sort((a,b)=>(typeof b.updatedAt==='string'?b.updatedAt:'').localeCompare(typeof a.updatedAt==='string'?a.updatedAt:'')).map(d=>{const p=courseProgressV48?Math.min(100,Math.round((completedStageCount(d))*15+Math.min(600,(()=>{const old=data;data=d;const x=computeXPV47();data=old;return x})())/600*40)):studentProgress(d).percent;return `<tr><td><b>${escapeHtml(d.name||'')}</b></td><td>${formatTime(d.createdAt)}</td><td><b>${p}%</b><br><span class="muted">${completedStageCount(d)}/4关卡</span></td><td>${studentCount(d.chatCount)}</td><td>${studentCount(d.groupMessages)}</td><td>${completedStageCount(d)} / 4</td><td>${formatTime(d.updatedAt)}</td><td><button class="btn light" data-answer-user="${escapeHtml(d.name||'')}" onclick="viewStudentAnswersV49(this.dataset.answerUser)">查看全部回答</button></td></tr>`}).join('')}
function exportRowsV49(){return getAllStudents().flatMap(collectStudentRowsV49)}
function exportTeacherExcel(){return window.GeoMindCourseExport77.office('excel')}
function exportTeacherWord(){return window.GeoMindCourseExport77.office('word')}

const POINT_RANGES_V49={1:[2,8],2:[9,41],3:[42,44]};
function pointItemsV49(point){const [a,b]=POINT_RANGES_V49[point]||[2,8];return QUESTION_BANK_INDEX_V48.filter(x=>x.page>=a&&x.page<=b&&/^\d+$/.test(x.q)&&/^\d+\s*[.．]/.test(x.text.trim())).filter((x,i,arr)=>arr.findIndex(y=>y.id===x.id)===i)}
function populatePointQuestionsV49(){const point=Number(byId('bankPointSelect')?.value||1),sel=byId('bankQuestionSelect'),items=pointItemsV49(point);if(!sel)return;sel.innerHTML='<option value="">请选择题目</option>'+items.map((x,i)=>`<option value="${x.id}">第${i+1}道（原题号${x.q}，PDF第${x.page}页）</option>`).join('')}
searchQuestionBank=function(){const id=byId('bankQuestionSelect')?.value||'',host=byId('questionSearchResults');if(!id){toast('请选择该考点中的一道题');return}const x=QUESTION_BANK_INDEX_V48.find(y=>y.id===id);if(!x){host.innerHTML='<div class="muted">未找到该题。</div>';return}const point=byId('bankPointSelect').selectedOptions[0].textContent;const order=byId('bankQuestionSelect').selectedIndex;host.innerHTML=`<div class="question-hit"><span class="pdf-location-badge-v49">${escapeHtml(point)} · 第${order}道 · PDF第${x.page}页</span><p>${escapeHtml(x.text.slice(0,900))}${x.text.length>900?'…':''}</p><button class="btn light" onclick="analyzeBankQuestion('${x.id}')">AI分析命制方式</button> <button class="btn primary" onclick="jumpExamPdfV49(${x.page})">精确定位到PDF第${x.page}页</button></div>`;jumpExamPdfV49(x.page,false)}
function jumpExamPdfV49(page,scroll=true){const f=byId('populationExamFrame');if(!f)return;const base=getV46PdfUrl('exam');f.src='about:blank';setTimeout(()=>{f.src=base+`#page=${page}&zoom=page-width&view=FitH`;if(scroll)f.scrollIntoView({behavior:'smooth',block:'center'});toast('已定位到PDF第'+page+'页')},60)}
function resetQuestionAnalysis(){if(byId('bankPointSelect'))byId('bankPointSelect').value='1';populatePointQuestionsV49();byId('questionSearchResults').innerHTML='<div class="muted">请选择“考点几的第几道题”。</div>';byId('questionAnalysisOutput').innerHTML='<span class="muted">选择一道题后，AI分析结果将在这里显示。</span>';delete data.fields.lastAnalyzedQuestion;delete data.fields.questionAnalysisOutput;save()}
const _analyzeBankQuestionV49=analyzeBankQuestion;analyzeBankQuestion=async function(id){await _analyzeBankQuestionV49(id);const text=byId('questionAnalysisOutput')?.innerText||'';if(text&&!/正在/.test(text)){data.fields.questionAnalysisOutput=text;save()}}

function tokenizeV49(s){return Array.from(new Set(String(s||'').match(/[\u4e00-\u9fa5]{2,6}|[A-Za-z]{3,}/g)||[]))}
function retrieveExamplesV49(query,count=4){const toks=tokenizeV49(query);return QUESTION_BANK_INDEX_V48.filter(x=>x.page>=2&&!/^1\. 以区域/.test(x.text)).map(x=>({x,score:toks.reduce((n,t)=>n+(x.text.includes(t)?1:0),0)})).sort((a,b)=>b.score-a.score||a.x.page-b.x.page).slice(0,Math.max(2,Math.min(5,count))).map(o=>o.x)}
function rulePromptV49(question,direction,type,difficulty,materialType){return `你是高中地理审题专家。请严格检查以下人口地理试题，逐项只回答“通过”或“不通过”，并给一句理由，最后给出总体结论“通过/不通过”。检查项：\n1.材料是否有用；\n2.知识范围是否属于人口地理；\n3.题干是否集中；\n4.选项是否互斥（综合题则检查各设问是否相互独立）；\n5.是否存在两个正确答案；\n6.答案能否由材料推出；\n7.设问是否具有梯度；\n8.解析是否解释错误选项（综合题则检查评分点是否完整）。\n命题方向：${direction}；题型：${type}；预计难度：${difficulty}；材料类型：${materialType}。\n待审试题：\n${question}`}
function parseRuleResultV49(text){const fail=(text.match(/不通过/g)||[]).length,pass=(text.match(/通过/g)||[]).length-fail;return {ok:/总体结论[：:]?\s*通过/.test(text)&&fail===0,fail,pass,text}}
async function generateExamV49(opt=false){const direction=byId('examDirection')?.value||'人口分布及其影响因素',type=byId('qtype')?.value||'单项选择题',difficulty=byId('examDifficulty')?.value||'0.70',materialType=byId('examMaterialType')?.value||'区域地图＋文字材料',topic=byId('topic')?.value.trim()||direction,pack=byId('examMaterialPack')?.value||'自主选择',base=byId('examPrompt')?.value.trim()||'',review=byId('examReview')?.value.trim()||'';if(!base&&!topic){toast('请先明确命题方向和主题');return}['examDirection','qtype','examDifficulty','examMaterialType','topic','examMaterialPack','examPrompt','examReview'].forEach(id=>{const e=byId(id);if(e)saveField(id,e.value)});const examples=retrieveExamplesV49([direction,topic,pack,materialType].join(' '),4);const exText=examples.map((x,i)=>`范例${i+1}（PDF第${x.page}页，原题号${x.q}）：${x.text.slice(0,1200)}`).join('\n\n');const prompt=`${EXAM_BLUEPRINT_V48}\n\n你要设计一道新的高中人口地理试题。\n命题方向：${direction}\n具体主题：${topic}\n题型：${type}\n预计难度：${difficulty}（以预期平均得分率理解）\n材料类型：${materialType}\n资料包情境：${pack}\n学生要求：${base||'围绕上述方向设计'}\n${opt?'学生修改意见：'+(review||'进一步提升材料有效性、设问梯度和答案证据。'):''}\n\n【相近优秀真题结构范例】\n${exText}\n\n只学习范例的材料组织、设问层级和干扰项/评分点逻辑，严禁照抄原题情境、数字和措辞。请输出完整题目、答案、解析、易错点、命题依据，并说明预期难度。`;const out=byId('examOutput'),status=byId('examRuleStatus');out.innerHTML='<span class="muted">正在检索优秀范例并生成试题……</span>';status.className='exam-rule-status-v49';status.innerHTML='<span class="muted">生成后将自动执行8项规则检查。</span>';try{let question=await callAI(prompt,[],'stage4_exam_with_examples');let reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType),[],'stage4_exam_rule_check');let result=parseRuleResultV49(reviewText);let rewritten=false;if(!result.ok){rewritten=true;question=await callAI(`${prompt}\n\n下面是审题专家的检查意见：\n${reviewText}\n请针对所有“不通过”项完整重写试题，确保八项规则全部满足。只输出重写后的完整试题。`,[],'stage4_exam_auto_rewrite');reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType),[],'stage4_exam_rule_recheck');result=parseRuleResultV49(reviewText)}out.innerHTML=formatAIText(question);status.className='exam-rule-status-v49 '+(result.ok?'pass':'fail');status.innerHTML=`<b>${result.ok?'规则检查通过':'仍有项目需人工复核'}${rewritten?'（已自动重写）':''}</b><div class="rule-grid-v49">${reviewText.split(/\n+/).filter(Boolean).slice(0,12).map(x=>`<div class="rule-item-v49">${escapeHtml(x)}</div>`).join('')}</div><div style="margin-top:8px">参考范例：${examples.map(x=>`<span class="example-badge-v49">PDF第${x.page}页·题${x.q}</span>`).join('')}</div>`;data.fields.examOutput=question;data.fields.examRuleReview=reviewText;data.fields.examExamples=examples.map(x=>x.id);data.chatCount+=rewritten?4:2;data.logs.push({time:new Date().toISOString(),type:'stage4_exam_generated_checked',rewritten,examples:data.fields.examExamples,passed:result.ok});save();toast(result.ok?'试题已生成并通过自动审题':'试题已生成，请结合检查结果人工复核')}catch(e){out.innerHTML=`<div class="ai-error">生成或审题失败：${escapeHtml(e.message)}</div>`;toast('命题流程失败：'+e.message)}}
generateExam=generateExamV49;
const _buildPromptV49=buildPopulationExamPrompt;buildPopulationExamPrompt=function(){const direction=byId('examDirection')?.value||'人口分布及其影响因素',type=byId('qtype')?.value||'单项选择题',difficulty=byId('examDifficulty')?.selectedOptions[0]?.textContent||'中等',materialType=byId('examMaterialType')?.value||'区域地图＋文字材料';const topic=byId('topic')?.value.trim()||direction,pack=byId('examMaterialPack')?.value||'自主选择';const text=`请围绕“${topic}”，以“${pack}”为情境来源，设计一道高中人口地理${type}。命题方向为“${direction}”，预计难度为“${difficulty}”，材料类型采用“${materialType}”。材料必须服务设问；选择题题干集中、四个选项互斥且只有一个正确答案，解析需说明错误选项；综合题设问动词精准、具有梯度，答案评分点可操作。`;byId('examPrompt').value=text;saveField('examPrompt',text)};
window.addEventListener('DOMContentLoaded',()=>{populatePointQuestionsV49();const t=data.fields?.summarySubmittedAt;if(t&&byId('summarySubmitStatus'))byId('summarySubmitStatus').textContent='已提交：'+formatTime(t)})


// ===== v5.0 course structure and concise exam output =====
function cleanAIPlainV50(text){
  return String(text||'')
    .replace(/```[\s\S]*?```/g,m=>m.replace(/```\w*/g,'').replace(/```/g,''))
    .replace(/^\s*#{1,6}\s*/gm,'')
    .replace(/\*\*(.*?)\*\*/g,'$1')
    .replace(/__([^_]+)__/g,'$1')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')
    .trim();
}
function examSectionsV50(text){
  const t=cleanAIPlainV50(text);
  const marks=['题目','答案与分值','答案与评分','参考答案与评分','解析','本课方法关联','与本课学习的关联'];
  const found=[];
  marks.forEach(m=>{const i=t.indexOf(m+'：')>=0?t.indexOf(m+'：'):t.indexOf(m+'\n');if(i>=0)found.push([i,m])});
  found.sort((a,b)=>a[0]-b[0]);
  if(!found.length)return [{title:'生成试题',body:t,cls:''}];
  const out=[];
  for(let j=0;j<found.length;j++){
    const [i,m]=found[j],next=j+1<found.length?found[j+1][0]:t.length;
    let body=t.slice(i+m.length,next).replace(/^\s*[：:]?\s*/,'').trim();
    let title=m==='答案与评分'||m==='参考答案与评分'?'答案与分值':m==='与本课学习的关联'?'本课方法关联':m;
    out.push({title,body,cls:title==='答案与分值'?'score':title==='本课方法关联'?'link':''});
  }
  return out;
}
function renderExamCleanV50(text){
  return '<div class="exam-clean">'+examSectionsV50(text).map(x=>`<section class="exam-section-clean ${x.cls}"><h4>${escapeHtml(x.title)}</h4><div class="exam-body">${escapeHtml(x.body)}</div></section>`).join('')+'</div>';
}
const EXAM_OUTPUT_RULES_V50=`输出必须简短、适合高中学生直接阅读，总字数控制在900字以内。只保留四个部分，并严格使用以下标题：\n题目：\n答案与分值：\n解析：\n本课方法关联：\n不要提供教学建议、课程标准分析、命题理论介绍、难度分析、知识拓展或修改说明。不得使用Markdown井号、代码框或复杂表格。选择题必须有清楚题干、四个互不重叠的选项、唯一正确答案；综合题必须给出每小问具体分值和可操作评分点。题目应紧扣本课的人口分布地图观察、空间差异、影响因素、证据核验和研究路径。最后用不超过120字说明该题如何运用今天所学。`;
async function generateExamV50(opt=false){
  const direction=byId('examDirection')?.value||'人口分布及其影响因素',type=byId('qtype')?.value||'单项选择题',difficulty=byId('examDifficulty')?.value||'0.70',materialType=byId('examMaterialType')?.value||'区域地图＋文字材料',topic=byId('topic')?.value.trim()||direction,pack=byId('examMaterialPack')?.value||'自主选择',base=byId('examPrompt')?.value.trim()||'',review=byId('examReview')?.value.trim()||'';
  if(!base&&!topic){toast('请先明确命题方向和主题');return}
  ['examDirection','qtype','examDifficulty','examMaterialType','topic','examMaterialPack','examPrompt','examReview'].forEach(id=>{const e=byId(id);if(e)saveField(id,e.value)});
  const examples=retrieveExamplesV49([direction,topic,pack,materialType].join(' '),4);
  const exText=examples.map((x,i)=>`范例${i+1}（PDF第${x.page}页，原题号${x.q}）：${x.text.slice(0,900)}`).join('\n\n');
  const prompt=`你要为高中生设计一道新的、简洁的人口地理试题。\n命题方向：${direction}\n具体主题：${topic}\n题型：${type}\n预计难度参数：${difficulty}\n材料类型：${materialType}\n资料包情境：${pack}\n学生要求：${base||'围绕上述方向设计'}\n${opt?'学生修改意见：'+(review||'进一步提升题干清晰度、答案证据和选项科学性。'):''}\n\n相近真题结构范例：\n${exText}\n\n只学习范例的情境组织、设问层级和干扰项或评分点逻辑，严禁照抄原题。\n${EXAM_OUTPUT_RULES_V50}`;
  const out=byId('examOutput'),status=byId('examRuleStatus');out.innerHTML='<span class="muted">正在检索范例、生成并审题……</span>';status.className='exam-rule-status-v49';status.innerHTML='<span class="muted">系统将检查材料、题干、答案与解析。</span>';
  try{
    let question=await callAI(prompt,[],'stage4_exam_v50');
    let reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType)+`\n额外检查：输出是否只含“题目、答案与分值、解析、本课方法关联”四部分，是否删除教学建议和难度分析。`,[],'stage4_exam_rule_v50');
    let result=parseRuleResultV49(reviewText),rewritten=false;
    if(!result.ok){rewritten=true;question=await callAI(`${prompt}\n\n审题意见：\n${reviewText}\n请完整重写并严格遵守四部分、900字以内和具体分值要求。只输出最终试题。`,[],'stage4_exam_rewrite_v50');reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType),[],'stage4_exam_recheck_v50');result=parseRuleResultV49(reviewText)}
    question=cleanAIPlainV50(question);
    out.innerHTML=renderExamCleanV50(question);
    status.className='exam-rule-status-v49 '+(result.ok?'pass':'fail');
    status.innerHTML=`<b>${result.ok?'自动审题通过':'请教师复核'}${rewritten?'（已自动重写）':''}</b><div style="margin-top:7px">参考结构：${examples.map(x=>`<span class="example-badge-v49">PDF第${x.page}页·题${x.q}</span>`).join('')}</div>`;
    data.fields.examOutput=question;data.fields.examRuleReview=cleanAIPlainV50(reviewText);data.fields.examExamples=examples.map(x=>x.id);data.chatCount+=rewritten?4:2;data.logs.push({time:new Date().toISOString(),type:'stage4_exam_v50',rewritten,passed:result.ok});save();toast('试题已生成并完成自动审题');
  }catch(e){out.innerHTML=`<div class="ai-error">生成或审题失败：${escapeHtml(e.message)}</div>`;toast('命题流程失败：'+e.message)}
}
generateExam=generateExamV50;
const _restoreFieldsV50=restoreFields;
restoreFields=function(){_restoreFieldsV50();const o=byId('examOutput');if(o&&data?.fields?.examOutput)o.innerHTML=renderExamCleanV50(data.fields.examOutput)};


// ===== v5.1 enhancements =====
function renderShortAnalysisCardsV51(text){
  const clean=String(text||'').replace(/#{1,6}\s*/g,'').replace(/\*\*/g,'').trim();
  const names=['从朴素提问中发现问题','把问题变得科学','用材料形成答案','怎样让AI真正帮上忙'];
  const aliases=[/朴素|发现问题|原始问题/,/科学|改写|研究问题|限定/,/证据|材料|答案|解释/,/AI|追问|提示词|协作/];
  let chunks={};
  const lines=clean.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  let current=0; chunks[0]=[];
  for(const line of lines){
    let hit=-1; aliases.forEach((r,i)=>{if(hit<0&&r.test(line)&&line.length<45)hit=i});
    if(hit>=0){current=hit;chunks[current]=chunks[current]||[];const rest=line.replace(/^\d+[.、）)]?\s*/,'').replace(/^[^：:]{1,18}[：:]/,'').trim();if(rest&&!aliases[hit].test(rest))chunks[current].push(rest)}
    else{chunks[current]=chunks[current]||[];chunks[current].push(line)}
  }
  const cls=['problem','method','evidence','prompt'];
  return `<div class="stage4-analysis-cards">${names.map((n,i)=>`<div class="analysis-focus-card ${cls[i]}"><h5>${i+1}. ${n}</h5><div>${formatAIText((chunks[i]||[]).join('\n')||'请结合题目材料进行判断。')}</div></div>`).join('')}</div>`;
}

analyzeBankQuestion=async function(id){
  const item=QUESTION_BANK_INDEX_V48.find(x=>x.id===id);if(!item)return;
  const out=byId('questionAnalysisOutput');out.classList.add('loading');out.innerHTML='<span class="typing"><i></i><i></i><i></i></span> 正在提炼这道题对“科学提问”的启发……';
  const prompt=`你是一位高中人口地理教师。请用不超过520个汉字分析下面真题，重点帮助学生理解：怎样从材料中的朴素现象发现值得研究的问题，怎样增加时空范围、比较对象和证据要求，把问题变得科学，怎样由地图或数据形成可靠答案，以及怎样通过追问让AI帮助完善问题而不是替代思考。\n\n只写四个简短部分：\n1. 从朴素提问中发现问题\n2. 把问题变得科学\n3. 用材料形成答案\n4. 怎样让AI真正帮上忙\n\n每部分2—3句话，语言面向高中生，不输出教学建议、课程标准、难度分析、关键词清单、Markdown符号或长篇理论。\n\n题库位置：${item.id}，PDF第${item.page}页。\n题目：${item.text}`;
  try{
    const a=await callAI(prompt,[],'stage4_reverse_item_short');
    out.classList.remove('loading');out.innerHTML=renderShortAnalysisCardsV51(a);
    data.chatCount++;data.fields.questionAnalysisOutput=a;data.fields.lastAnalyzedQuestion=id;
    data.logs.push({time:new Date().toISOString(),type:'ai_task',task:'stage4_reverse_item_short',question:id,answerLength:a.length});save();
  }catch(e){out.classList.remove('loading');out.innerHTML=`<div class="ai-error bubble">分析失败：${escapeHtml(e.message)}</div>`}
};

optimizeChain=async function(){
  const q=byId('questionChain').value.trim(),pack=data.fields.selectedPack||'未选择材料包';if(!q){toast('请先写出小组原始问题链');return}
  const out=byId('chainAnswer');out.classList.add('loading');out.innerHTML='<div class="chain-label">② AI优化建议与参考版本</div><span class="typing"><i></i><i></i><i></i></span> 正在保留原意并优化递进关系……';
  const prompt=`学生选择了材料包“${pack}”，原始问题链如下：\n${q}\n\n请保留学生原意，不要覆盖或否定学生思考。先用不超过120字指出最需要改进的两点，再给出一版3—5问的参考问题链，体现“观察现象—比较差异—解释机制—评估影响—提出验证办法”。回答简洁，不使用Markdown标题符号。`;
  try{const a=await callAI(prompt,[],'stage3_chain_compare');out.classList.remove('loading');out.innerHTML=`<div class="chain-label">② AI优化建议与参考版本</div><div>${formatAIText(a)}</div>`;data.fields.chainAnswer=a;data.chatCount++;data.logs.push({time:new Date().toISOString(),type:'ai_task',task:'stage3_chain_compare',question:q,answerLength:a.length});save()}catch(e){out.classList.remove('loading');out.innerHTML=`<div class="chain-label">② AI优化建议与参考版本</div><div class="ai-error">${escapeHtml(e.message)}</div>`}
};
function copyOptimizedChain(){const a=String(data.fields.chainAnswer||'').trim();if(!a){toast('请先调用AI优化');return}const el=byId('finalQuestionChain');el.value=a;saveField('finalQuestionChain',a);toast('已复制到最终提交卡片，请小组继续修改确认')}
function submitFinalChain(){const el=byId('finalQuestionChain'),v=el.value.trim();if(v.length<30){toast('最终问题链内容较少，请进一步完善');return}data.fields.finalQuestionChain=v;data.fields.finalQuestionChainSubmittedAt=new Date().toISOString();data.logs.push({time:data.fields.finalQuestionChainSubmittedAt,type:'task_submit',lesson:1,stage:3,step:'小组合作—最终问题链',answer:v});save();const st=byId('finalChainStatus');if(st)st.textContent='已提交：'+new Date().toLocaleString();toast('最终问题链已提交，教师后台可以查看')}

function prepareStage3LayoutV51(){
  const pane=byId('stage3Step2');if(!pane)return;
  const grid=pane.querySelector(':scope > .grid.grid-2');const reading=pane.querySelector('.final-reading');
  if(grid&&reading&&!reading.classList.contains('stage3-wide-reading')){reading.classList.add('stage3-wide-reading');grid.insertAdjacentElement('afterend',reading)}
  const final=byId('finalQuestionChain');if(final&&data.fields.finalQuestionChain)final.value=data.fields.finalQuestionChain;
  const st=byId('finalChainStatus');if(st&&data.fields.finalQuestionChainSubmittedAt)st.textContent='已提交：'+new Date(data.fields.finalQuestionChainSubmittedAt).toLocaleString();
}

function enableImageZoomV51(){
  if(!byId('zoomHintV64')){const h=document.createElement('div');h.id='zoomHintV64';h.className='zoom-hint-v64';h.textContent='滚轮缩放 · 拖动查看 · 双击复位';document.body.appendChild(h)}
  document.querySelectorAll('img:not(.msg-avatar img):not(.avatar img):not(.tdt-tile-layer img)').forEach(img=>{
    if(img.dataset.panZoomReady==='1')return;img.dataset.panZoomReady='1';img.classList.add('zoom-pan-media-v64');const host=img.parentElement;host?.classList.add('zoom-pan-host-v64');
    let state={z:1,x:0,y:0,drag:false,sx:0,sy:0,ox:0,oy:0};
    const apply=()=>{img.style.transform=`translate(${state.x}px,${state.y}px) scale(${state.z})`};
    const hint=()=>{const h=byId('zoomHintV64');h.textContent=`${Math.round(state.z*100)}% · 可拖动查看 · 双击复位`;h.classList.add('show');clearTimeout(window._zoomHintTimerV64);window._zoomHintTimerV64=setTimeout(()=>h.classList.remove('show'),1100)};
    img.addEventListener('wheel',e=>{e.preventDefault();const r=img.getBoundingClientRect(),old=state.z,nz=Math.max(1,Math.min(6,old*(e.deltaY<0?1.14:.88)));const px=e.clientX-r.left,py=e.clientY-r.top;state.x=px-(px-state.x)*(nz/old);state.y=py-(py-state.y)*(nz/old);state.z=nz;if(nz<=1.001){state.x=0;state.y=0}apply();hint()},{passive:false});
    img.addEventListener('pointerdown',e=>{if(state.z<=1.001)return;state.drag=true;state.sx=e.clientX;state.sy=e.clientY;state.ox=state.x;state.oy=state.y;img.setPointerCapture?.(e.pointerId);img.classList.add('dragging');e.preventDefault()});
    img.addEventListener('pointermove',e=>{if(!state.drag)return;state.x=state.ox+(e.clientX-state.sx);state.y=state.oy+(e.clientY-state.sy);apply()});
    const stop=e=>{state.drag=false;img.classList.remove('dragging');try{img.releasePointerCapture?.(e.pointerId)}catch(_){}};img.addEventListener('pointerup',stop);img.addEventListener('pointercancel',stop);
    img.addEventListener('dblclick',e=>{e.preventDefault();state={...state,z:1,x:0,y:0,drag:false};apply();hint()});
  })
}
const _showPageV51=showPage;showPage=function(...args){const r=_showPageV51.apply(this,args);setTimeout(()=>{prepareStage3LayoutV51();enableImageZoomV51()},80);return r};
const _openStageV51=openStage;openStage=function(...args){const r=_openStageV51.apply(this,args);setTimeout(()=>{prepareStage3LayoutV51();enableImageZoomV51()},80);return r};
window.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{prepareStage3LayoutV51();enableImageZoomV51()},250));



// ===== v5.2 fixes and enhancements =====
function joinGroupV52(){
  const raw=byId('groupCode').value.trim();
  const code=raw.padStart(2,'0');
  const nick=byId('groupNickname').value.trim()||currentUser;
  if(!/^\d{2}$/.test(code)){toast('请输入两位数字小组编号，如 01、02');return}
  activeGroup=code;data.fields.groupCode=code;data.fields.groupNickname=nick;save();
  if(groupChannel)groupChannel.close();
  if('BroadcastChannel' in window){groupChannel=new BroadcastChannel('geomind-'+code);groupChannel.onmessage=renderGroup}
  const g=readGroup();if(!g.members.some(m=>m.user===currentUser))g.members.push({user:currentUser,nick,time:new Date().toISOString()});
  writeGroup(g);byId('groupCode').value=code;byId('groupBadge').textContent='小组 '+code;byId('groupBadge').className='badge green';toast('已加入小组 '+code)
}
joinGroup=joinGroupV52;

async function inspireEvidenceV52(){
  const chain=(byId('finalQuestionChain')?.value||byId('questionChain')?.value||'').trim();
  if(!chain){toast('请先形成问题链');return}
  const out=byId('evidenceInspirationV52');out.innerHTML='<span class="typing"><i></i><i></i><i></i></span> AI正在提供启发……';
  try{
    const ans=await callAI(`下面是学生形成的人口地理问题链：\n${chain}\n\n请只做简短启发，不要代写完整答案。用两张小清单回答：\n1. 可以收集的证据类型（3—5项）；\n2. 还可能存在的其他解释角度（3—5项）。\n每项不超过20字，总字数不超过220字，不使用Markdown井号。`,[],'stage3_evidence_inspire_v52');
    out.innerHTML=formatAIText(cleanAIOutput(ans));data.fields.evidenceInspiration=cleanAIOutput(ans);data.chatCount++;save();
  }catch(e){out.innerHTML=`<div class="ai-error">AI启发失败：${escapeHtml(e.message)}</div>`}
}

function renderExamBodyV52(body){
  const lines=String(body||'').split(/\n/);let html='',i=0;
  while(i<lines.length){
    const line=lines[i].trim();
    if(line.includes('|')){
      const rows=[];
      while(i<lines.length&&lines[i].includes('|')){const cells=lines[i].trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());if(cells.length>1&&!cells.every(x=>/^[-:]+$/.test(x)))rows.push(cells);i++}
      if(rows.length>=2){html+='<table class="exam-data-table">'+rows.map((r,ri)=>'<tr>'+r.map(c=>ri===0?`<th>${escapeHtml(c)}</th>`:`<td>${escapeHtml(c)}</td>`).join('')+'</tr>').join('')+'</table>';continue}
      rows.forEach(r=>html+=`<div class="exam-text-line">${escapeHtml(r.join(' ｜ '))}</div>`);continue
    }
    if(line)html+=`<div class="exam-text-line">${escapeHtml(line)}</div>`;i++
  }
  return html;
}
function renderExamCleanV52(text){
  return '<div class="exam-clean">'+examSectionsV50(text).map(x=>`<section class="exam-section-clean ${x.cls}"><h4>${escapeHtml(x.title)}</h4><div class="exam-body">${renderExamBodyV52(x.body)}</div></section>`).join('')+'</div>';
}
renderExamCleanV50=renderExamCleanV52;

const EXAM_OUTPUT_RULES_V52=`输出必须简短、适合高中学生直接阅读，总字数控制在900字以内，只保留四个部分并严格使用标题：题目：、答案与分值：、解析：、本课方法关联：。不要输出教学建议、课程标准、难度分析或命题理论。当前接口不具备可靠生图能力，不得声称已生成图片，也不要要求学生查看不存在的图片。优先设计两类题：①简明概念分析题；②经过整理的数据表格题。若用表格，必须给出2—5列、3—6行的完整数据，使用竖线分隔，表头清楚，不出现“示例数据”“AI生成”等痕迹。选择题必须有四个互不重叠的选项和唯一答案；综合题必须给每小问具体分值和可操作评分点。紧扣人口分布、空间差异、影响因素、证据核验和本课研究路径。`;

async function generateExamV52(opt=false){
  const direction=byId('examDirection')?.value||'人口分布及其影响因素',type=byId('qtype')?.value||'单项选择题',difficulty=byId('examDifficulty')?.value||'0.70',materialType=byId('examMaterialType')?.value||'数据表格＋区域背景',topic=byId('topic')?.value.trim()||direction,pack=byId('examMaterialPack')?.value||'自主选择',base=byId('examPrompt')?.value.trim()||'',review=byId('examReview')?.value.trim()||'';
  if(!base&&!topic){toast('请先明确命题方向和主题');return}
  ['examDirection','qtype','examDifficulty','examMaterialType','topic','examMaterialPack','examPrompt','examReview'].forEach(id=>{const e=byId(id);if(e)saveField(id,e.value)});
  const examples=retrieveExamplesV49([direction,topic,pack,materialType].join(' '),4);
  const exText=examples.map((x,i)=>`范例${i+1}（PDF第${x.page}页，原题号${x.q}）：${x.text.slice(0,850)}`).join('\n\n');
  const prompt=`请设计一道新的高中人口地理试题。\n命题方向：${direction}\n具体主题：${topic}\n题型：${type}\n预计难度参数：${difficulty}\n材料类型：${materialType}\n资料包情境：${pack}\n学生要求：${base||'围绕上述方向设计'}\n${opt?'学生修改意见：'+(review||'进一步提升题干、选项或评分点的科学性。'):''}\n\n相近真题结构范例：\n${exText}\n\n只学习范例结构，不照抄情境、数字和措辞。\n${EXAM_OUTPUT_RULES_V52}`;
  const out=byId('examOutput'),status=byId('examRuleStatus');out.innerHTML='<span class="muted">正在检索范例、生成并审题……</span>';status.innerHTML='<span class="muted">系统正在检查题干、选项、答案和材料。</span>';
  try{
    let question=await callAI(prompt,[],'stage4_exam_v52');
    let reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType)+`\n额外检查：不得引用不存在的图片；若为表格题，表格必须完整、清楚、无AI痕迹。`,[],'stage4_exam_rule_v52');
    let result=parseRuleResultV49(reviewText),rewritten=false;
    if(!result.ok){rewritten=true;question=await callAI(`${prompt}\n\n审题意见：\n${reviewText}\n请完整重写，只输出最终试题。`,[],'stage4_exam_rewrite_v52');reviewText=await callAI(rulePromptV49(question,direction,type,difficulty,materialType),[],'stage4_exam_recheck_v52');result=parseRuleResultV49(reviewText)}
    question=cleanAIPlainV50(question);out.innerHTML=renderExamCleanV52(question);status.className='exam-rule-status-v49 '+(result.ok?'pass':'fail');status.innerHTML=`<b>${result.ok?'自动审题通过':'请教师复核'}${rewritten?'（已自动重写）':''}</b><div style="margin-top:7px">参考结构：${examples.map(x=>`<span class="example-badge-v49">PDF第${x.page}页·题${x.q}</span>`).join('')}</div>`;
    data.fields.examOutput=question;data.fields.examRuleReview=cleanAIPlainV50(reviewText);data.fields.examExamples=examples.map(x=>x.id);data.chatCount+=rewritten?4:2;save();toast('试题已生成并完成自动审题');
  }catch(e){out.innerHTML=`<div class="ai-error">生成或审题失败：${escapeHtml(e.message)}</div>`;toast('命题流程失败：'+e.message)}
}
generateExam=generateExamV52;

const _restoreFieldsV52=restoreFields;
restoreFields=function(){_restoreFieldsV52();const o=byId('examOutput');if(o&&data?.fields?.examOutput)o.innerHTML=renderExamCleanV52(data.fields.examOutput)};
