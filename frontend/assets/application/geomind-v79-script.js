(function(){
  const MIN_V79={
    observation:8,rawQuestion:4,rawAnswerReflection:8,stage1LineReason:12,stage1DebateReason:12,stage1LineComparison:20,
    scope:4,factors:4,core:4,need:4,optimizedQuestion:10,reflection2:8,optimizedAnswerReflection:8,stage2BestPrompt:10,stage2BestAnswer:20,
    stage3MethodHypothesis:20,historyReflection:15,groupResearchFocus:8,groupResearchMethod:12,questionChain:20,finalQuestionChain:30,multiView:20,
    geoRawQuestion:6,geoQuestionPlan:12,geoFinalQuestion:12,geoQuestionReflection:12,pathSummary:15,abilitySummary:15,lesson1UsabilityFeedback:8
  };
  function updateCounterV79(el){const host=el?.parentElement?.querySelector(`.char-counter-v79[data-for="${el.id}"]`);if(!host)return;const n=(el.value||'').trim().length,min=Number(host.dataset.min||0),state=host.querySelector('b');state.textContent=`已写 ${n} 字`;state.className=n>=min?'ok':'short'}
  function installCountersV79(){Object.entries(MIN_V79).forEach(([id,min])=>{const el=byId(id);if(!el||!el.parentElement||el.parentElement.querySelector(`.char-counter-v79[data-for="${id}"]`))return;const c=document.createElement('div');c.className='char-counter-v79';c.dataset.for=id;c.dataset.min=String(min);c.innerHTML=`<span>至少 ${min} 字</span><span>·</span><b class="short">已写 0 字</b>`;el.insertAdjacentElement('afterend',c);el.addEventListener('input',()=>updateCounterV79(el));updateCounterV79(el)})}
  window.refreshCountersV79=installCountersV79;

  const oldSaveFieldV79=window.saveField;
  window.saveField=function(k,v){const r=oldSaveFieldV79(k,v);const el=byId(k);if(el)updateCounterV79(el);return r};

  window.toggleThinkingTipV79=function(){byId('stage1ThinkingTip')?.classList.toggle('hidden')};
  window.updateStage1EntryV79=function(){const btn=byId('stage1EnterDrawingBtn'),hint=byId('stage1EnterDrawingHint');if(!btn)return;const ok=String(data.fields?.rawAnswer||'').trim()&&String(data.fields?.rawAnswerReflection||'').trim().length>=8&&data.fields?.rawAnswerRated==='true';btn.disabled=!ok;if(hint)hint.textContent=ok?'理由已记录，可以进入绘线任务。':'填写并记录满意或不满意的理由后解锁。'};

  window.submitStage1Observation=function(){const obs=(byId('observation')?.value||'').trim(),q=(byId('rawQuestion')?.value||'').trim();if(obs.length<8)return toast('请至少用8个字总结三幅图共同存在的规律');if(q.length<4)return toast('请至少用4个字写下真正想探究的疑问');saveField('stage1ObservationSubmitted','true');updateStage1Flow(2);askRaw().then(()=>{updateStage1EntryV79();byId('rawAnswer')?.scrollIntoView({behavior:'smooth',block:'center'})});toast('已提交，先阅读AI回答并判断是否满意')};
  const oldRateWithReasonV79=window.rateAnswerWithReason;
  window.rateAnswerWithReason=function(ok,fieldId){if(fieldId==='rawAnswerReflection'&&!String(data.fields?.rawAnswer||'').trim())return toast('请等待AI回答显示后再评价');const el=byId(fieldId),reason=(el?.value||'').trim();if(reason.length<8)return toast('请先用至少8个字说明理由');const r=oldRateWithReasonV79(ok,fieldId);if(fieldId==='rawAnswerReflection'){saveField('rawAnswerRated','true');saveField('rawAnswerSatisfied',ok?'满意':'不满意');updateStage1EntryV79()}return r};
  window.enterStage1DrawingV79=function(){if(!String(data.fields?.rawAnswer||'').trim()||String(data.fields?.rawAnswerReflection||'').trim().length<8||data.fields?.rawAnswerRated!=='true')return toast('请先阅读AI回答，并填写、记录满意或不满意的理由');saveField('stage1DrawingUnlocked','true');byId('stage1DrawingSection')?.classList.remove('hidden');updateStage1Flow(3);initStage1Canvases();byId('stage1DrawingSection')?.scrollIntoView({behavior:'smooth',block:'start'})};
  const oldRestoreStage1V79=window.restoreStage1Enhanced;
  window.restoreStage1Enhanced=function(){oldRestoreStage1V79?.();const legacy=!!(data.fields?.stage1Drawing1935||data.fields?.stage1Drawing1990),unlocked=data.fields?.stage1DrawingUnlocked==='true'||legacy;if(legacy&&!data.fields?.stage1DrawingUnlocked)saveField('stage1DrawingUnlocked','true');if(!unlocked)byId('stage1DrawingSection')?.classList.add('hidden');updateStage1EntryV79()};

  window.submitStage1DebateV79=function(){const stance=(byId('stage1DebateStance')?.value||'').trim(),reason=(byId('stage1DebateReason')?.value||'').trim();if(!data.fields?.stage1LineReason)return toast('请先提交两幅绘线和绘线理由');if(!stance)return toast('请选择支持、不支持或有条件支持');if(reason.length<12)return toast('请至少用12个字说明你的证据和理由');saveField('stage1DebateStance',stance);saveField('stage1DebateReason',reason);saveField('stage1DebateSubmittedAt',new Date().toISOString());saveField('stage1DiscussionDone','true');const st=byId('stage1DebateStatus');if(st)st.textContent='✓ 观点已提交，真实证据核验已解锁。';updateStage1DrawingButtons();toast('课堂讨论观点已保存')};
  window.confirmStage1DiscussionStudent=window.submitStage1DebateV79;
  const oldUpdateDrawingV79=window.updateStage1DrawingButtons;
  window.updateStage1DrawingButtons=function(){oldUpdateDrawingV79?.();const both=!!data.fields?.stage1Drawing1935&&!!data.fields?.stage1Drawing1990,reason=String(data.fields?.stage1LineReason||'').trim().length>=12,debate=!!data.fields?.stage1DebateSubmittedAt&&String(data.fields?.stage1DebateReason||'').trim().length>=12,btn=byId('revealEvidenceBtn');if(btn){btn.disabled=!(both&&reason&&debate);btn.title=debate?'':'请先提交课堂讨论观点'}};
  const oldRevealV79=window.revealStage1Evidence;
  window.revealStage1Evidence=function(){if(!data.fields?.stage1DebateSubmittedAt)return toast('请先在课堂观点分享区提交自己的支持判断和理由');return oldRevealV79()};

  function cleanAIProseV79(t){return String(t||'').replace(/^\s*(?:[-*•·]+|\d+[.、)])\s*/gm,'').replace(/\*\*/g,'').replace(/#{1,6}\s*/g,'').replace(/\n{3,}/g,'\n\n').trim()}
  window.compareAI=async function(){const q=(byId('optimizedQuestion')?.value||'').trim(),raw=data.fields?.rawQuestion||'';if(!q)return toast('请先形成或填写研究问题');const box=byId('compareResult');box.classList.add('loading');box.textContent='正在根据新问题组织更严谨的回答……';const prompt=`请回答这条高中地理研究问题：${q}\n要求：紧扣研究对象与时空尺度，先说明材料或事实能够支持的判断，再解释可能的关系或过程，最后指出仍需补充的证据或结论边界。使用2至3个连贯短段落，不使用项目符号、破折号、序号、Markdown标题或口号式表述，语言清楚严谨。`;try{const ans=cleanAIProseV79(await callAI(prompt,[],'stage2_optimized_v79'));saveField('optimizedAnswer',ans);data.chatCount++;data.logs.push({time:new Date().toISOString(),type:'ai_task',task:'stage2_optimized_v79',question:q,answerLength:ans.length});save();box.classList.remove('loading');box.innerHTML=`<div class="compare"><div class="question-card"><b>第一次：原始问题</b><p>${escapeHtml(raw)}</p><div>${formatAIText(data.fields.rawAnswer||'尚未完成第一次AI交互')}</div></div><div class="question-card good"><b>第二次：研究问题</b><p>${escapeHtml(q)}</p><div>${formatAIText(ans)}</div></div></div>`;installCountersV79()}catch(e){box.classList.remove('loading');box.innerHTML=`<div class="ai-error">回答失败：${escapeHtml(e.message)}</div>`}};
  window.submitStage2BestV79=function(){const p=(byId('stage2BestPrompt')?.value||'').trim(),a=(byId('stage2BestAnswer')?.value||'').trim();if(p.length<10)return toast('请至少用10个字提交最好的一版提问');if(a.length<20)return toast('请至少用20个字提交对应回答');saveField('stage2BestPrompt',p);saveField('stage2BestAnswer',a);saveField('stage2BestSubmittedAt',new Date().toISOString());byId('stage2BestStatus').textContent='✓ 已提交，教师后台可查看。';toast('互动成果已提交')};

  function missingV79(id,min){return String(byId(id)?.value||data.fields?.[id]||'').trim().length<min}
  const oldCompleteStageV79=window.completeStage;
  window.completeStage=function(n){if(currentRole==='student'){
    if(n===2&&(missingV79('optimizedQuestion',10)||missingV79('optimizedAnswerReflection',8)||!data.fields?.stage2BestSubmittedAt))return toast('请完成第二次回答评价，并提交最好的一轮提问与回答');
    if(n===3&&(missingV79('stage3MethodHypothesis',20)||missingV79('finalQuestionChain',30)||missingV79('multiView',20)))return toast('请依次完成原始论文判断、最终研究方案和证据检查');
    if(n===4&&(missingV79('geoFinalQuestion',12)||missingV79('geoQuestionReflection',12)||missingV79('pathSummary',15)||missingV79('abilitySummary',15)))return toast('请先完成提问实践、学习路径与核心能力总结');
  }return oldCompleteStageV79(n)};
  const oldOpenStageV79=window.openStage;
  window.openStage=function(n,btn){if(currentRole==='student'&&n>1){const missing=[];for(let i=1;i<n;i++)if(!data.completed?.includes(i))missing.push(i);if(missing.length)return toast(`请先完成关卡${missing[0]}，再进入关卡${n}`)}return oldOpenStageV79(n,btn)};

  function installStage3MapV79(){const source=document.querySelector('#page-stage1 .historical-map-card[data-stage1-map="0"] img'),target=byId('stage3OriginalMap');if(source&&target&&!target.getAttribute('src'))target.src=source.src}

  const TRANSLATION_V79={
    origin:'淮河原来有自己的入海通道。后来黄河夺取淮河河道并带来大量泥沙，河床逐渐淤高，淮水下泄越来越困难，洪泽一带的积水范围扩大，下游水患也随之加重。',
    bookoverview:'这段文字从整个江淮水系来解释水患：淮河入海通道受阻后，洪水更多经洪泽湖向南排泄；如果下游河道、湖泊和运河之间的联系不畅，洪水便容易在低洼地区滞留。治理时需要同时考虑来水、蓄水和排水。'
  };
  window.toggleArchiveTranslationV79=function(id){const box=byId('translation-'+id);box?.classList.toggle('hidden');const h=ensureHuaiheData?.();if(h){h.fields.huaiheArchiveTranslationViewed=Array.from(new Set([...(h.fields.huaiheArchiveTranslationViewed||[]),id]));save()}};
  function installArchiveTranslationsV79(){Object.entries(TRANSLATION_V79).forEach(([id,modern])=>{const card=document.querySelector(`.archive-card[data-archive-id="${id}"]`),body=card?.querySelector('.archive-card-body');if(!body||body.querySelector('.archive-translation-v79'))return;const d=document.createElement('div');d.className='archive-translation-v79';d.innerHTML=`<button class="btn light" onclick="toggleArchiveTranslationV79('${id}')">AI辅助译读：查看现代汉语</button><div class="translation-text-v79 hidden" id="translation-${id}">${modern}<small>现代汉语意译依据可辨文字与课程材料整理；涉及关键结论时，请回到原页核验。</small></div>`;body.appendChild(d)})}

  const oldRestoreFieldsV79=window.restoreFields;
  window.restoreFields=function(){const r=oldRestoreFieldsV79();setTimeout(()=>{['stage1DebateStance'].forEach(id=>{const e=byId(id);if(e&&data.fields?.[id])e.value=data.fields[id]});if(data.fields?.stage1DebateSubmittedAt&&byId('stage1DebateStatus'))byId('stage1DebateStatus').textContent='✓ 观点已提交，真实证据核验已解锁。';if(data.fields?.stage2BestSubmittedAt&&byId('stage2BestStatus'))byId('stage2BestStatus').textContent='✓ 已提交，教师后台可查看。';installCountersV79();installStage3MapV79();updateStage1EntryV79();updateStage1DrawingButtons()},180);return r};

  if(typeof FIELD_META_V49==='object')Object.assign(FIELD_META_V49,{
    rawAnswerSatisfied:['第1节课','关卡一·AI评价','满意或不满意'],stage1DebateStance:['第1节课','关卡一·课堂观点分享','支持判断'],stage1DebateReason:['第1节课','关卡一·课堂观点分享','讨论理由'],stage1DebateSubmittedAt:['第1节课','关卡一·课堂观点分享','观点提交时间'],
    optimizedAnswer:['第1节课','关卡二·研究问题检查','第二次AI回答'],stage2BestPrompt:['第1节课','关卡二·互动成果','最好的一版提问'],stage2BestAnswer:['第1节课','关卡二·互动成果','对应的AI回答'],stage2BestSubmittedAt:['第1节课','关卡二·互动成果','提交时间']
  });
  if(typeof HUAIHE_FIELD_META_V63==='object')HUAIHE_FIELD_META_V63.huaiheArchiveTranslationViewed=['专题三·第一课时','关卡一','已查看的古籍现代汉语译读'];

  function initV79(){installCountersV79();installStage3MapV79();installArchiveTranslationsV79();updateStage1EntryV79();updateStage1DrawingButtons()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initV79);else setTimeout(initV79,0);
})();
