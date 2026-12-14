(function(){
  const insertAfter=(ref,html,id)=>{if(!ref||document.getElementById(id))return;const d=document.createElement('div');d.id=id;d.innerHTML=html;ref.insertAdjacentElement('afterend',d)};
  const insertBefore=(ref,html,id)=>{if(!ref||document.getElementById(id))return;const d=document.createElement('div');d.id=id;d.innerHTML=html;ref.insertAdjacentElement('beforebegin',d)};
  function installTheoryScaffoldsV74(){
    // T1L1: theory bridge at stage 3 research-plan workbench
    const t1s3=document.querySelector('#page-stage3 .stage3-chain-wide');
    insertBefore(t1s3,`<div class="card theory-note-v74"><b>现代研究方法对照：问题 → 数据 → 格局 → 过程 → 解释</b><span>胡焕庸的历史研究路径保留原貌；进入小组研究时，用现代地理学视角再检查一次：问题是否来自真实现象？数据能否描述格局？若要解释变化，是否需要进一步研究过程、尺度和相互作用？</span><div class="source-mini">研究依据：汤茂林“问题与理论导向”；傅伯杰“格局—过程—尺度”与地理学研究范式。</div></div>`,'t1l1TheoryBridgeV74');

    // T1L2: evidence logic bridge
    const t1l2=document.querySelector('#page-t1l2-stage2 .t1l2-fourq-sticky');
    insertBefore(t1l2,`<div class="theory-note-v74"><b>时空证据审查：先确定“数据在回答谁、哪里、何时、用什么量度”</b><span>地理数据记录的是有限样本或特定空间单元。先由数据判断格局，再谨慎讨论过程和机理；若材料只描述人口份额，就不能直接推出所有地区的人口迁移过程。</span><div class="source-mini">教学依据：王劲峰等“数据—格局—过程—机理”的时空分析逻辑，以及傅伯杰的尺度匹配思想。</div></div>`,'t1l2TheoryBridgeV74');

    // Agriculture: stage 1 and 3/4 bridge
    const agri2=document.querySelector('#page-agri-stage2 .agri-card');
    insertBefore(agri2,`<div class="agri-card theory-note-v74 zoning-method-v74"><b>区划研究的基本逻辑</b><div class="method-arrow-v74"><span>明确目的与等级</span><i>→</i><span>选择指标体系</span><i>→</i><span>寻找区内相似</span><i>→</i><span>识别区际差异</span><i>→</i><span>表达边界/过渡带</span><i>→</i><span>新尺度与新资料修订</span></div><div class="source-mini">教学依据：吴绍洪等关于生态地理区域界线、指标体系和尺度等级的研究，结合农业区划任务作教学化转译。</div></div>`,'agriTheoryBridgeV74');
    const agri4=document.querySelector('#page-agri-stage4 .agri-scale-grid');
    insertBefore(agri4,`<div class="agri-card theory-note-v74 zoning-method-v74"><b>尺度检验不是“把省域边界放大”</b><span>空间尺度变小后，新的差异会出现，适用指标、边界清晰度和区域数量都可能变化。请在江宁材料中主动寻找省域图上被平均掉的细节。</span></div>`,'agriScaleTheoryV74');

    // Huaihe: pattern-process-scale chain
    const h1=document.querySelector('#page-huaihe-stage1 .huaihe-stage-title');
    insertAfter(h1,`<div class="huaihe-card theory-note-v74 huaihe-method-v74"><b>本课研究主线：先看格局，再追过程</b><div class="method-scaffold-v74"><div><b>格局</b><span>哪里反复受灾？积水和河网呈现什么空间差异？</span></div><div><b>过程</b><span>洪水从哪里来，怎样汇流、调蓄、受下游水位影响？</span></div><div><b>尺度</b><span>流域、下游区域、具体河段分别解决什么问题？</span></div><div><b>模拟/验证</b><span>用高程、水位、流量和情景试验检验判断。</span></div><div><b>调控</b><span>比较方案对不同区域、功能和长期运行的影响。</span></div></div><div class="source-mini">教学依据：傅伯杰“格局与过程耦合”；“从知识、科学到决策”的研究范式；人地关系地域系统的综合与调控视角。</div></div>`,'huaiheTheoryBridgeV74');
    const h2=document.querySelector('#page-huaihe-stage2 .huaihe-stage-title');
    insertAfter(h2,`<div class="huaihe-card theory-note-v74 huaihe-method-v74"><b>关卡二的目标：把数据变成“地势格局 → 水流过程”的证据链</b><span>先审查数据对象与基准，再绘制地势格局；水流箭头用于表达过程假设。若地势图无法支持某条水流判断，就需要回到资料重新检查。</span></div>`,'huaiheStage2TheoryV74');
    const h3=document.querySelector('#page-huaihe-stage3 .flood-sandbox');
    insertBefore(h3,`<div class="huaihe-card theory-note-v74 huaihe-method-v74"><b>同一方案要接受不同尺度的检验</b><div class="method-arrow-v74"><span>流域尺度：来水与消纳</span><i>→</i><span>下游区域：通道位置</span><i>→</i><span>河段尺度：纵剖面与坡降</span><i>→</i><span>人地效应：风险与收益</span></div><span>沙盘、路线图、纵剖面和三方协商分别回答不同问题；不能用一张平面路线图替代全部证据。</span></div>`,'huaiheStage3ScaleV74');
    const h4=document.querySelector('#page-huaihe-stage4 #huaiheRealResult');
    if(h4 && !document.getElementById('huaiheDecisionMatrixV74')){
      const d=document.createElement('div');d.id='huaiheDecisionMatrixV74';d.className='huaihe-card v74-stage4-matrix';d.innerHTML=`<div class="split"><div><span class="huaihe-kicker">PATTERN · PROCESS · EFFECT · REGULATION</span><h3>用同一套维度复盘三种研究成果</h3></div><span class="source-pill">综合评价</span></div><table><thead><tr><th>维度</th><th>我的方案</th><th>历史研究/方案</th><th>实际工程</th></tr></thead><tbody><tr><td><b>格局</b><br>希望改变哪种积水或排水格局？</td><td>从我的路线与地图判断</td><td>从历史方案图判断</td><td>从工程位置与后续水系判断</td></tr><tr><td><b>过程</b><br>洪峰、调蓄、外排是否形成连续过程？</td><td>用沙盘与纵剖面核验</td><td>看历史水位、河底高程和路线论证</td><td>看实际工程承担的排水与调蓄功能</td></tr><tr><td><b>尺度</b><br>流域—下游—河段是否相互匹配？</td><td>检查是否只看局部</td><td>比较不同尺度证据</td><td>理解工程是流域治理体系的一部分</td></tr><tr><td><b>区域效应</b><br>谁受益、谁承担新风险？</td><td>回看三方会议</td><td>查看历史争论</td><td>关注防洪、灌溉、航运与沿线影响</td></tr><tr><td><b>调控</b><br>单一河道是否足够？</td><td>说明需要的配套措施</td><td>比较方案组合</td><td>理解综合治理与持续调整</td></tr></tbody></table>`;h4.insertBefore(d,h4.firstChild);
    }

    // Restore new agriculture fields
    try{const a=ensureAgriData?.();['agriZoningLevel','agriBoundaryTypePlan'].forEach(id=>{const e=byId(id);if(e&&a?.fields?.[id])e.value=a.fields[id]})}catch(e){}
  }
  document.addEventListener('DOMContentLoaded',installTheoryScaffoldsV74);
  if(document.readyState!=='loading')setTimeout(installTheoryScaffoldsV74,0);
})();

// ---------- Topic 1 Lesson 1 AI: problem-led, not template-led ----------
async function buildQuestion(){
  const phenomenon=(byId('scope')?.value||'').trim(), scale=(byId('factors')?.value||'').trim(), relation=(byId('core')?.value||'').trim(), evidence=(byId('need')?.value||'').trim();
  const raw=data.fields?.rawQuestion||'';
  if((phenomenon+scale+relation+evidence).length<10)return toast('先根据自己的问题填写至少两项研究检查内容');
  const box=byId('optimizedQuestion'); if(box)box.value='AI正在检查并整理……';
  const prompt=`你是高中地理研究问题教练。坚持“问题主导、方法服务问题”。学生的原始疑问：${raw}\n学生填写：\n现象与研究对象：${phenomenon}\n时空尺度：${scale}\n想研究的关系或过程：${relation}\n准备使用的证据与方法：${evidence}\n任务：1.先判断四项是否围绕同一个真实地理问题，若学生为了套支架加入无关变量，不要保留；2.整理成1个清楚、可取证、适合高中生实施的地理研究问题；3.不得把尚未验证的相关关系直接写成因果；4.如果证据不足，用“探究/比较/分析其关系”表述，不预设结论。只输出最终研究问题1句，不要标题、序号和Markdown，控制在70字以内。`;
  try{
    const ans=(await callAI(prompt,[],'stage2_problem_scaffold_v74')).trim();
    if(box)box.value=ans; saveField('optimizedQuestion',ans);
    const hist=Array.isArray(data.fields.stage2DebugHistory)?data.fields.stage2DebugHistory:[];
    hist.push({time:new Date().toISOString(),scope:phenomenon,factors:scale,core:relation,need:evidence,answer:ans,framework:'现象与对象—时空尺度—关系或过程—证据与方法'});
    data.fields.stage2DebugHistory=hist.slice(-30);save();renderStage2DebugHistory?.();toast('已按研究问题逻辑完成本轮整理');
  }catch(e){if(box)box.value='';toast('AI调用失败：'+e.message)}
}
async function askGeoQuestionCoach(){
  const k=data.fields.geoSelectedMaterial||'',raw=(byId('geoRawQuestion')?.value||'').trim(),plan=(byId('geoQuestionPlan')?.value||'').trim();
  if(!k)return toast('请先选择一份材料');if(raw.length<6)return toast('先写下至少6个字的朴素问题');
  const prompt=`你是高中地理研究问题教练。材料主题：${GEO_MATERIALS_V73[k]?.title||k}。学生第一问：“${raw}”。学生修改思路：“${plan}”。遵循问题主导：先判断问题是否来自材料中的真实现象，再检查研究对象、时空尺度、关系或过程、证据方法是否匹配。不要把所有问题硬套同一结构，不直接给出最终问题，也不要回答问题。请给4条很短的启发：①最值得保留的真实疑问；②还需明确的时空尺度；③关系/过程表达是否预设因果；④什么证据最能检验。最后只追问1句。总字数≤260字，不用Markdown标题。`;
  await runTaskAI({prompt,outputId:'geoQuestionCoach',task:'stage4_geo_question_coach_v74'}).catch(()=>{});
}

// ---------- Topic 1 Lesson 2 AI: data -> pattern -> process/mechanism, with inference boundaries ----------
function askT1L2FourQAI(){
  const x=(byId('t1l2LimitedRewrite')?.value||'').trim();if(x.length<15)return toast('请先完成有限表述');
  const meta=`A：对象/总体=${byId('t1l2AObject')?.value||''}；空间单元/尺度=${byId('t1l2AScale')?.value||''}；指标=${byId('t1l2AIndicator')?.value||''}；时间=${byId('t1l2ATime')?.value||''}\nB：对象/总体=${byId('t1l2BObject')?.value||''}；空间单元/尺度=${byId('t1l2BScale')?.value||''}；指标=${byId('t1l2BIndicator')?.value||''}；时间=${byId('t1l2BTime')?.value||''}`;
  return t1l2AI(`${meta}\n学生有限表述：${x}\n学生认为能够说明：${byId('t1l2CanShow')?.value||''}\n尚不能说明：${byId('t1l2CannotShow')?.value||''}\n请按时空证据审查检查：①研究对象/总体是否一致；②空间单元与尺度是否跳跃；③指标口径是否混用；④比较时期是否一致；⑤学生是否从数据直接跳到过程或因果机理。只给不超过5条修改提示，并明确“这份证据最多能说明到哪一层：数据事实/格局/过程/机理”。`,'t1l2FourQAI','spatiotemporal_audit_v74');
}
function askT1L2EvidenceAI(){
  const c=currentT1L2Card();if((c.t1l2Evidence||'').length<20)return toast('请先写下证据和推理');
  const sources=c.cited.map(id=>{const f=T1L2_FIGURES.find(x=>x.id===id);return `材料${id}：${f?.title}，${f?.source}`}).join('\n');
  return t1l2AI(`本组证据卡：\n对象/总体：${c.t1l2CardObject}\n空间单元/尺度：${c.t1l2CardScale}\n指标/变量：${c.t1l2CardIndicator}\n时间：${c.t1l2CardTime}\n主张：${c.t1l2Claim}\n证据：${c.t1l2Evidence}\n推理：${c.t1l2Reasoning}\n边界：${c.t1l2Boundary}\n来源：\n${sources}\n请沿“数据/图像事实→空间格局→过程→机理”逐层检查。指出哪一步有直接证据，哪一步仍是推断；同时检查尺度、指标口径、时期、样本/空间单元和反例。只给修改提示，不生成成品结论。`,'t1l2EvidenceAI','evidence_chain_v74');
}
function askT1L2ConclusionAI(){
  const v=(byId('t1l2FirstConclusion')?.value||'').trim();if(v.length<60)return toast('请先完成第一次结论');
  return t1l2AI(`学生第一次结论：${v}\n引用材料编号：${ensureT1L2Data().cited.join('、')}\n请检查：宏观格局证据与内部变化证据是否分层表达；研究对象/总体、空间单元、指标、时期是否一致；从格局到过程/机理的推理是否有证据；是否说明结论适用范围和不能推出的内容。只列4—6条修订建议，不给最终成品。`,'t1l2ConclusionAI','conclusion_boundary_v74');
}

// ---------- Agriculture AI and submission: purpose-level-indicator fit ----------
const _submitAgriAnhuiInitialV74=typeof submitAgriAnhuiInitial==='function'?submitAgriAnhuiInitial:null;
submitAgriAnhuiInitial=function(){return window.GeoMindAgricultureV45?.submitAnhui()};
async function askAgriInitialAI(){
  const basis=(byId('agriJiangsuBasis')?.value||'').trim();if(!basis)return toast('先写下自己的主要划分依据');const box=byId('agriInitialAI');box.textContent='AI正在审查第一次区划……';
  try{const ans=await callAI(`${AGRI_CONTEXT}\n学生第一次区划依据：${basis}\n这只是依据农产分布形成的“工作假设”。请不要给历史区域名称和边界。只做三件事：1.指出学生已经使用了哪些空间差异指标；2.提醒仅凭这些指标还不能确认什么；3.提出2类最值得补充的指标或资料，用来检验“区内相对一致、区际差异”以及边界是否为过渡带。总字数≤220字，不用Markdown。`,[],'agri_stage1_ai_v74');box.textContent=ans;saveAgriField('agriInitialAI',ans);ensureAgriData().logs.push({time:new Date().toISOString(),type:'agri_ai_stage1_v74'});save();renderAgriProgress()}catch(e){box.textContent='AI调用失败：'+e.message}
}
async function askAgriEvidenceAI(kind){return window.GeoMindAgricultureV45?.askEvidence(kind)}


// ---------- Huaihe AI: pattern-process-scale and decision ----------
async function askArchiveDetectiveAI(){
  const h=ensureHuaiheData(),ids=Object.keys(h.archiveTags||{}),txt=(byId('huaiheArchiveNotes')?.value||'').trim();if(ids.length<2)return toast('先选择至少两张史料卡');const evidence=ids.map(id=>`${id}:${(h.archiveTags[id]||[]).join('、')}`).join('；'),box=byId('archiveDetectiveAI');box.textContent='AI正在整理证据关系……';
  try{const ans=await callAI(`研究时点限定在1934年以前。证据标签：${evidence}。学生记录：${txt}。请按“格局—过程—尺度”整理：①哪些材料只能说明水患/水系的空间格局；②哪些材料可以说明洪水、水位或排水的时间过程；③还缺什么尺度或变量才能连接格局与过程。最后提出1个可用古籍、地图、高程或流量检验的问题。不得透露后来的具体工程，不用Markdown，总字数≤220字。`,[],'huaihe_archive_ai_v74');box.textContent=ans;saveHuaiheField('huaiheArchiveAI',ans);h.logs.push({time:new Date().toISOString(),type:'huaihe_archive_ai_v74'});save();renderHuaiheProgress()}catch(e){box.textContent='AI调用失败：'+e.message}
}
async function askHuaiheQuestionAI(){
  const o=(byId('huaiheObservation')?.value||'').trim(),q=(byId('huaiheQuestion')?.value||'').trim(),e=(byId('huaiheEvidenceNeed')?.value||'').trim();if(!o&&!q)return toast('先写下自己的观察或问题');const box=byId('huaiheQuestionAI');box.textContent='AI正在整理问题……';
  try{const ans=await callAI(`你是高中地理研究助手。时点限定1934年以前。学生观察：${o}\n学生追问：${q}\n学生认为需要：${e}\n按“格局→过程→证据”的顺序帮助整理：先指出观察属于哪类空间格局，再提出可能需要研究的水流/汇流/水位过程，最后说明需要哪类证据验证。不要预设单一原因，不透露1950年后的工程。输出1个研究问题＋1句证据提醒，总字数≤200字，不用Markdown。`,[],'huaihe_question_v74');box.textContent=ans;saveHuaiheField('huaiheQuestionAI',ans)}catch(err){box.textContent='AI调用失败：'+err.message}
}
async function polishHuaihePlan(){
  const p=((byId('huaihePlanDraft')?.value||byId('huaihePlan')?.value||'')).trim();if(p.length<4)return toast('先写下几句核心想法');const box=byId('huaihePlanAI');box.textContent='AI正在帮助整理方案……';
  try{const route={river:'利用现有南向通道',old:'利用北侧旧有通道',new:'寻找新的东向通道',mix:'组合多条通道'}[huaiheRouteChoice]||'尚未确定路线';const ans=await callAI(`学生正在研究1930年代淮河治理。路线方向：${route}。学生草案：${p}。请保留学生观点，按三部分整理：①方案假设：水准备怎样走；②过程依据：地势、水位、洪峰、通道能力中目前有哪些证据；③待验证：还需要在流域尺度、下游区域或河段纵剖面上补什么证据。不要公布真实历史工程名称，不替学生确定最终路线，不使用Markdown，总字数≤260字。`,[],'huaihe_plan_polish_v74');box.textContent=ans;saveHuaiheField('huaihePlanAI',ans)}catch(e){box.textContent='AI调用失败：'+e.message}
}
async function askHuaihePlanGapAI(){
  const draft=(byId('huaihePlanDraft')?.value||'').trim();if(draft.length<4)return toast('先写下草案');const box=byId('huaihePlanAI');box.textContent='AI正在寻找尚未考虑的信息……';
  try{const ans=await callAI(`学生草案：${draft}。请只提出4个简短追问：1个检查“来水—调蓄—外排”的过程链，1个检查流域/下游/河段尺度是否混用，1个检查路线纵剖面和高程证据，1个检查方案给不同地区带来的风险或收益。不要给标准路线和工程名称，不用Markdown。`,[],'huaihe_plan_gap_ai_v74');box.textContent=ans;saveHuaiheField('huaihePlanGapAI',ans)}catch(e){box.textContent='AI调用失败：'+e.message}
}
async function askHuaiheRoleAI(){
  const h=ensureHuaiheData(),role=h.role||'',st=(byId('huaiheRoleStatement')?.value||'').trim();if(!role||st.length<4)return toast('先选择角色并写下立场');const other=role==='湖区与上中游'?'里下河与沿海':role==='里下河与沿海'?'工程与财政协调方':'湖区与上中游',box=byId('huaiheRoleAI');box.textContent='AI正在代表另一方提问……';
  try{const ans=await callAI(`治淮协商。学生代表“${role}”，立场：${st}。请代表“${other}”提出2个可由地图、水位、流量、工程量或沿线区域资料回应的问题，并指出一个可能的区域效应（风险转移或功能收益）。不要给标准方案，不用Markdown。`,[],'huaihe_role_ai_v74');box.textContent=ans;saveHuaiheField('huaiheRoleAI',ans)}catch(e){box.textContent='AI调用失败：'+e.message}
}
