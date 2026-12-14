/* GeoMind · CASE 002 第二课时独立增强层 v4.0
 * 只重组专题一第二课时；沿用原账号、教师端、内嵌图件/PDF和学生存档。
 */
(function(){
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const COURSE='专题一·第二课时';
  const reviewModel=window.TimeSpaceReviewModel;
  const TIMELINE_ASSETS=Object.freeze({1990:'/assets/8bc75582eb7dc24ee6b9.jpg',2000:'/assets/9cec698c6a2c40d53868.jpg',2010:'/assets/dc54e97a6765667fd9e1.jpg',2020:'/assets/3c50a61a572c53c50230.png'});
  // Display-only viewports: the original images stay unchanged, including the PDF source.
  const FIGURE_CROPS=Object.freeze({});
  const GROUP_MAP=Object.freeze({A:[1,2,3],B:[4,5,6],C:[7,8,9],D:[10,11,12]});
  const GROUP_META=Object.freeze({
    A:{title:'A组 · 全国格局',brief:'把视野拉到全国，判断东南密、西北疏的宏观图景是否延续。',output:'用全国尺度的图件说明整体格局，同时写清材料的边界。'},
    B:{title:'B组 · 城市集聚',brief:'进入界线两侧内部，寻找城市群、省会和交通节点附近的人口集聚。',output:'比较两侧人口向优势节点集中的方式与差异。'},
    C:{title:'C组 · 增长与收缩',brief:'追踪快速增长区和负增长区，寻找容易被一句总判断遮住的地方。',output:'说明增长、收缩是否以胡焕庸线为绝对边界。'},
    D:{title:'D组 · 变化原因',brief:'先看一幅增长现象图，再对照两侧影响因素，检查解释能说到哪一步。',output:'区分图中关系、合理解释和仍待补充的证据。'}
  });
  const COMPLETION=[
    {key:'intro',label:'重启旧案'},
    {key:'fourq',label:'追踪变化'},
    {key:'evidence',label:'证据研究'},
    {key:'conclusion',label:'签发复核'}
  ];
  const state={mounted:false,active:false,page:'t1l2-home',drawer:'',returnPage:'t1l2-home',year:1990,group:'A',maps:{},saveTimer:0,aiBusy:false,aiStatus:'',aiOwner:null,orig:{}};

  function notify(message){if(typeof window.toast==='function')window.toast(message);else console.info('[CASE 002]',message)}
  function now(){return new Date().toISOString()}
  function isTeacher(){try{return currentRole==='teacher'||($('#roleText')?.textContent||'').includes('教师')}catch(_){return ($('#roleText')?.textContent||'').includes('教师')}}
  function currentName(){try{return String(currentUser||data?.name||'调查员')}catch(_){return ($('#displayName')?.textContent||'调查员').trim()}}
  function record(){try{return data&&typeof data==='object'?data:null}catch(_){return null}}
  function lessonData(){
    let d;
    try{d=typeof ensureT1L2Data==='function'?ensureT1L2Data():null}catch(_){d=null}
    const r=record();
    if(!d&&r){r.topic1Lesson2??={};d=r.topic1Lesson2}
    if(!d)d={};
    d.schemaVersion=4;
    d.fields??={};d.completed??=[];d.evidenceCards??={};d.cited??=[];d.imageViews??=[];d.pdfReads??=[];d.critiques??=[];d.aiHistory??=[];d.logs??=[];
    d.citationsByGroup??={A:[],B:[],C:[],D:[]};d.draftsByGroup??={};d.timelineSeen??=[];
    d.selectedGroup=GROUP_META[d.selectedGroup]?d.selectedGroup:'A';
    if(!d._tsb2CitationMigrated&&Array.isArray(d.cited)){
      d.cited.forEach(id=>{const g=Object.keys(GROUP_MAP).find(k=>GROUP_MAP[k].includes(Number(id)));if(g&&!d.citationsByGroup[g].includes(Number(id)))d.citationsByGroup[g].push(Number(id))});
      d._tsb2CitationMigrated=true;
    }
    return d
  }
  function persist(type,details={}){
    const d=lessonData();
    if(type){d.logs.push({time:now(),type,...details});d.logs=d.logs.slice(-400)}
    try{if(typeof save==='function')save()}catch(error){console.warn('CASE 002 保存失败',error)}
    refreshChrome();
  }
  function queuePersist(){clearTimeout(state.saveTimer);state.saveTimer=setTimeout(()=>persist(),420)}
  function value(id){return ($('#'+id)?.value||'').trim()}
  function field(key,fallback=''){const v=lessonData().fields[key];return v===undefined||v===null?fallback:String(v)}
  function setField(key,val,quiet=true){lessonData().fields[key]=String(val??'');if(quiet)queuePersist();else persist('field_save',{field:key})}
  function addCompleted(key){const d=lessonData();if(!d.completed.includes(key))d.completed.push(key);persist('complete',{task:key})}
  function completeState(index){const c=lessonData().completed;if(index===3)return c.includes('conclusion')&&!!lessonData().archiveCompleted;return c.includes(['intro','fourq','evidence','conclusion'][index])}
  function gateOpen(n){
    if(isTeacher())return true;
    // The shared gate reader is private to the legacy IIFE. Read its persisted
    // contract directly, including its default: only the first dossier is open.
    try{const gates=JSON.parse(GeoMindLocal.getItem('geomindLessonGatesV11')||'{}')[COURSE];if(Array.isArray(gates)&&gates.length===4)return !!gates[n-1]}catch(_){ }
    return n===1
  }
  function canOpen(n){
    if(!gateOpen(n)){notify('本案卷暂未由教师开放');return false}
    if(isTeacher())return true;
    const c=lessonData().completed;
    if(n===2&&!c.includes('intro')){notify('请先签收案卷一的初始判断');return false}
    if(n===3&&!c.includes('fourq')){notify('请先完成三个十年区间的地图观察');return false}
    if(n===4&&!c.includes('evidence')){notify('请先提交本组证据卡');return false}
    return true
  }
  function figure(id){try{return T1L2_FIGURES.find(f=>f.id===Number(id))}catch(_){return null}}
  function parseDrawing(raw){if(Array.isArray(raw))return raw;try{const out=JSON.parse(raw||'[]');return Array.isArray(out)?out:[]}catch(_){return []}}
  function firstLesson(){
    const r=record()||{},f=r.fields||{};
    const drawing=parseDrawing(f.tsbMapDrawing||f.stage1Drawing1935);
    const has=!!(drawing.length||f.tsbPopulationObservation||f.tsbPopulationBoundaryReason||f.tsbPopulationLimitation||f.tsbFinalReport||f.rawQuestion||f.questionChain);
    return{
      has,drawing,
      choice:f.tsbInitialChoice||f.stage1DebateStance||'尚未记录',
      observation:f.tsbPopulationObservation||f.stage1LineReason||'尚未记录',
      boundary:f.tsbPopulationBoundaryReason||'尚未记录',
      limitation:f.tsbPopulationLimitation||'尚未记录',
      final:f.tsbFinalRecommendation||f.researchPlanFinal||f.finalQuestionChain||f.questionChain||'尚未形成归档成果'
    }
  }
  function captureMaps(){
    const find=selector=>$(selector)?.src||'';
    state.maps.map1935=find('img[alt="1935年人口分布图"]')||find('img[alt="1935年中国人口分布点状图"]')||find('img[alt*="胡焕庸1935年"]');
    state.maps.map2020=find('img[alt*="2020年中华人民共和国人口密度图"]');
    state.maps.trend2020=find('img[alt*="1982至2020年胡焕庸线两侧人口份额"]')||state.maps.map2020;
  }

  function homeMarkup(){return `<div class="tsb2-page" data-tsb2-page="home"><div class="tsb2-page-inner">
    <section class="tsb2-hero">
      <div class="tsb2-hero-copy"><div class="tsb2-eyebrow">CASE 002 · 档案重启</div><h1>那条线，今天还在吗？</h1><p>1935年的旧档案刚刚合上，一张来自2020年的新人口图抵达复核中心。宏观格局是否延续？界线两侧内部发生了什么？接着上一课，把你的判断带回同一张调查桌。</p><div class="tsb2-row" style="margin-top:22px"><button class="tsb2-btn" data-tsb2-action="start">接收新地图，重启旧案 →</button><button class="tsb2-btn ghost" data-tsb2-action="open-resources">先查看资料库</button></div></div>
      <div class="tsb2-opening" id="tsb2Opening" aria-label="1935年档案转入2020年复核中心的开场动画"><div class="tsb2-opening-grid"></div><div class="tsb2-archive-card"><b>中国人口分布档案</b><small>1935 · 旧案封存</small><i>转交</i></div><div class="tsb2-year-track"></div><div class="tsb2-new-signal">新地图已送达 · CASE 002</div><button class="tsb2-skip" data-tsb2-action="skip-opening">跳过动画</button></div>
    </section>
    <section class="tsb2-panel tsb2-case-path"><div class="tsb2-case-path-grid"><div class="tsb2-case-node"><b>第一课时 · 做出选择</b><small>回到历史情境，依据当时地图与材料提出人口、产业内迁建议。</small></div><div class="tsb2-case-arrow">⟶</div><div class="tsb2-case-node"><b>第二课时 · 复核认识</b><small>调取新年份、新指标与不同尺度的证据，检验并修订原来的认识。</small></div></div></section>
    <section class="tsb2-panel tsb2-core-question"><span class="tsb2-badge brass">贯穿本课的问题</span><h2>大格局还在，局部就不会变吗？</h2><p>翻开新旧地图，带着第一判断去找证据。看清全国的样子，也听听城市与乡村各自的故事。</p></section>
  </div></div>`}

  function stage1Markup(){return `<div class="tsb2-page" data-tsb2-page="stage1"><div class="tsb2-page-inner">
    <header class="tsb2-section-head"><div><div class="tsb2-eyebrow">DOSSIER 01 · ARCHIVE REBOOT</div><h1>重启1935年旧档案</h1></div><p></p></header>
    <section class="tsb2-recap"><div class="tsb2-panel paper" id="tsb2Lesson1Recap"></div><div class="tsb2-panel paper"><div class="tsb2-split"><div><span class="tsb2-badge brass">跨时地图台</span><h2 style="margin:8px 0 0">同一个中国，两次人口观察</h2></div><span class="tsb2-badge">点击地图，放大查看</span></div><div class="tsb2-map-compare"><figure class="tsb2-map-card"><button class="tsb2-map-open" data-tsb2-action="view-compare" data-tsb2-map="map1935" aria-label="放大1935年人口地图"><img loading="lazy" decoding="async" id="tsb2Map1935" alt="1935年人口分布旧档案图"></button><figcaption class="tsb2-map-label">1935 · 旧档案</figcaption><div class="tsb2-map-source">原平台内置历史图件；原始出处与图例请结合第一课时资料核验。</div></figure><figure class="tsb2-map-card"><button class="tsb2-map-open" data-tsb2-action="view-compare" data-tsb2-map="map2020" aria-label="放大2020年人口地图"><img loading="lazy" decoding="async" id="tsb2Map2020" alt="2020年人口密度复核图"></button><figcaption class="tsb2-map-label">2020 · 新地图</figcaption><div class="tsb2-map-source">课程整理图；人口普查依据与最新研究入口收录在资料库。</div></figure></div></div></section>
    <section class="tsb2-panel paper"><div class="tsb2-field"><label for="t1l2InitialReason">对照这两幅图，你看到了哪些人口分布的变化？</label><textarea id="t1l2InitialReason" data-tsb2-save="t1l2InitialReason" placeholder="写出变化发生在哪里、发生了什么变化。"></textarea></div><div class="tsb2-split"><div class="tsb2-save-state" id="tsb2Stage1Status">地图观察尚未保存</div><button class="tsb2-btn" data-tsb2-action="finish-stage1">保存观察，继续调查 →</button></div></section>
  </div></div>`}

  function stage2Markup(){return `<div class="tsb2-page" data-tsb2-page="stage2"><div class="tsb2-page-inner">
    <header class="tsb2-section-head"><div><div class="tsb2-eyebrow">DOSSIER 02 · TIME TRACE</div><h1>追踪这条线的变化</h1></div><p>从1990年起点图出发。依次对照前后十年，在2000、2010、2020年的地图旁留下你的发现。</p></header>
    <section class="tsb2-panel"><div class="tsb2-split"><span class="tsb2-badge">时间轴 · 1990—2020</span><span class="tsb2-save-state" id="tsb2TimelineStatus">已查看 0 / 4 个年份节点</span></div><div class="tsb2-timeline" role="tablist" aria-label="人口变化年份"><button class="tsb2-year-btn active" data-tsb2-year="1990"><i>1990</i><span>起点</span></button><button class="tsb2-year-btn" data-tsb2-year="2000"><i>2000</i><span>对照</span></button><button class="tsb2-year-btn" data-tsb2-year="2010"><i>2010</i><span>追踪</span></button><button class="tsb2-year-btn" data-tsb2-year="2020"><i>2020</i><span>复核</span></button></div><div class="tsb2-timeline-view"><div class="tsb2-time-image"><img loading="lazy" decoding="async" id="tsb2TimelineImage" alt="人口时空变化证据图"></div><article class="tsb2-time-copy"><div class="tsb2-big-year" id="tsb2TimelineYear">1990</div><h2 id="tsb2TimelineTitle">从全国人口密度起步</h2><div class="tsb2-time-source" id="tsb2TimelineSource"></div><div class="tsb2-row" style="margin-top:14px"><button class="tsb2-btn ghost" data-tsb2-action="view-timeline-source">高清查看当前证据</button></div><div class="tsb2-decade-answers">${reviewModel.YEARS.map(year=>`<div class="tsb2-field tsb2-decade-answer" data-tsb2-decade="${year}" hidden><span class="tsb2-decade-period">${year-10}—${year}年</span><label for="${reviewModel.fieldForYear(year)}">与前十年相比，在地图上发现了哪个地方发生了什么变化？</label><textarea id="${reviewModel.fieldForYear(year)}" data-tsb2-save="${reviewModel.fieldForYear(year)}" rows="5" placeholder="地点：……&#10;与前十年相比，变化是：……"></textarea></div>`).join('')}</div></article></div><div class="tsb2-split tsb2-timeline-submit"><span class="tsb2-save-state" id="tsb2Stage2Status">三个十年区间的观察会分别保存</span><button class="tsb2-btn" data-tsb2-action="finish-stage2">保存观察，进入证据研究 →</button></div></section>
    <section class="tsb2-grid three tsb2-concepts"><div class="tsb2-concept"><strong>人口密度</strong><span>同样大小的地方住了多少人。它能帮助比较“密”和“疏”。</span></div><div class="tsb2-concept"><strong>人口增减</strong><span>一段时间里人数变多或变少。人口多的地方，也可能正在减少。</span></div><div class="tsb2-concept"><strong>人口集中</strong><span>人口越来越聚向少数城市群、省会或节点，周边地区可能同时变稀。</span></div></section>
  </div></div>`}

  function stage3Markup(){return `<div class="tsb2-page" data-tsb2-page="stage3"><div class="tsb2-page-inner">
    <header class="tsb2-section-head"><div><div class="tsb2-eyebrow">DOSSIER 03 · EVIDENCE HEARING</div><h1>四组证据研究</h1></div><p>以下证据能否支撑你刚刚观察到的人口分布规律的变化？AI助手可以帮助你们阅读下面的相关材料。</p></header>
    <section class="tsb2-panel"><div class="tsb2-group-tabs" role="tablist"><button class="tsb2-group-tab active" data-tsb2-group="A"><b>A组</b>全国格局</button><button class="tsb2-group-tab" data-tsb2-group="B"><b>B组</b>城市集聚</button><button class="tsb2-group-tab" data-tsb2-group="C"><b>C组</b>增长收缩</button><button class="tsb2-group-tab" data-tsb2-group="D"><b>D组</b>变化原因</button></div><div class="tsb2-brief" id="tsb2GroupBrief"></div><div class="tsb2-material-grid" id="tsb2MaterialGrid"></div></section>
    <section class="tsb2-evidence-layout"><div class="tsb2-panel paper"><div class="tsb2-split"><div><span class="tsb2-badge brass" id="tsb2EvidenceGroupBadge">A组证据卡</span><h2 style="margin:8px 0 0">从看见，到判断</h2></div><span class="tsb2-save-state" id="tsb2EvidenceStatus">等待提交</span></div><div class="tsb2-field"><label>已引用材料</label><div class="tsb2-citation-list" id="tsb2Citations"></div></div><div class="tsb2-field"><label for="t1l2See">我们从图中看见……</label><textarea id="t1l2See" data-tsb2-card="see" placeholder="写位置、数量、方向或差异。"></textarea></div><div class="tsb2-field"><label for="t1l2Judgment">这些现象说明了什么？为什么？</label><textarea id="t1l2Judgment" data-tsb2-card="judgment" placeholder="联系引用的材料说明理由，留意年份和观察范围。"></textarea></div><details class="tsb2-optional"><summary>发现例外了？补一张便签（选填）</summary><div class="tsb2-field"><label for="t1l2Exception">哪些地方与这个判断不太一样？</label><textarea id="t1l2Exception" data-tsb2-card="exception" placeholder="指出一个例外或暂时不能解释的地方。"></textarea></div></details><button class="tsb2-btn" data-tsb2-action="save-evidence">提交本组证据卡</button></div>
      <aside class="tsb2-panel"><div class="tsb2-split"><h3>本组讨论席</h3><span class="tsb2-badge" id="t1l2ChatGroup">尚未加入</span></div><div class="tsb2-grid" style="grid-template-columns:1fr 1fr"><div class="tsb2-field"><label for="t1l2GroupCode">小组编号</label><input id="t1l2GroupCode" inputmode="numeric" maxlength="2" placeholder="如 03"></div><div class="tsb2-field"><label for="t1l2Role">本次角色</label><select id="t1l2Role"><option>记录员</option><option>资料员</option><option>核验员</option><option>汇报员</option></select></div></div><div class="tsb2-field"><label for="t1l2GroupName">姓名或昵称</label><input id="t1l2GroupName" placeholder="本组显示名称"></div><div class="tsb2-row"><button class="tsb2-btn ghost" data-tsb2-action="join-group">加入讨论席</button><span class="tsb2-save-state" id="t1l2GroupStatus">尚未加入</span></div><div id="t1l2GroupMembers" class="tsb2-row" style="margin:10px 0"></div><div class="tsb2-chat-box" id="t1l2GroupMessages"><div class="tsb2-drawer-note">加入小组后开始讨论。</div></div><div class="tsb2-compose"><input id="t1l2GroupMessage" placeholder="亮出证据、追问漏洞或补充例外"><button class="tsb2-btn" data-tsb2-action="send-group">发送</button></div></aside></section>
    <section class="tsb2-hearing-only" aria-label="四组研究结果"><div class="tsb2-hearing-scroll"><table class="tsb2-hearing-table"><thead><tr><th>研究席</th><th>当前状态</th><th>核心判断</th><th>关键证据</th></tr></thead><tbody id="tsb2HearingRows"></tbody></table></div></section>
  </div></div>`}

  function papersMarkup(){return `<div class="tsb2-page" data-tsb2-page="papers"><div class="tsb2-page-inner"><header class="tsb2-section-head"><div><div class="tsb2-eyebrow">SOURCE LIBRARY · 资料库</div><h1>从教学图查到研究出处</h1></div><p>教学图标有研究来源。可离线阅读导读，联网后查看论文出处。</p></header><div class="tsb2-grid" id="tsb2PaperCards"></div><section class="tsb2-panel" style="margin-top:16px"><div class="tsb2-split"><span class="tsb2-source-warning">本课 12 幅研读图的时间范围止于2010年。2020课程图用于启动复核，形成专门结论时请继续核对七普公报和后续研究。</span><button class="tsb2-btn" data-tsb2-action="back-from-papers">返回当前案卷</button></div></section></div></div>`}

  function stage4Markup(){return `<div class="tsb2-page" data-tsb2-page="stage4"><div class="tsb2-page-inner">
    <header class="tsb2-section-head"><div><div class="tsb2-eyebrow">DOSSIER 04 · FINAL REVIEW</div><h1>签发时空复核意见</h1></div></header>
    <section class="tsb2-initial-recall" id="tsb2InitialRecall"></section>
    <section class="tsb2-final-desk" style="margin-top:16px"><div class="tsb2-panel paper"><span class="tsb2-badge brass">复核意见填写台</span><h2 style="margin:9px 0 15px">大格局与局部变化，放在一起看</h2><div class="tsb2-field"><label for="t1l2NationalView">胡焕庸线整体格局有无变化？</label><textarea id="t1l2NationalView" data-tsb2-save="t1l2NationalView" placeholder="概括宏观格局，并写明年份或指标。"></textarea></div><div class="tsb2-field"><label for="t1l2InternalView">两侧内部：哪些变化值得注意？</label><textarea id="t1l2InternalView" data-tsb2-save="t1l2InternalView" placeholder="写出城市集聚、增长或收缩的差异。"></textarea></div><div class="tsb2-field"><label for="t1l2NextEvidence">还有哪里拿不准？你想再查什么证据？</label><textarea id="t1l2NextEvidence" data-tsb2-save="t1l2NextEvidence" placeholder="写出具体年份、指标、空间范围或资料来源。"></textarea></div><details class="tsb2-optional"><summary>想再深入一步（选填）</summary><div class="tsb2-field"><label for="t1l2FactorsView">你对变化原因的解释</label><textarea id="t1l2FactorsView" data-tsb2-save="t1l2FactorsView" placeholder="材料中的哪些关系值得进一步验证？"></textarea></div><div class="tsb2-field"><label for="t1l2MethodChange">留给下一次调查的一条经验</label><textarea id="t1l2MethodChange" data-tsb2-save="t1l2MethodChange" placeholder="这次哪种看图、比较或讨论的方法对你有帮助？"></textarea></div></details><button class="tsb2-btn" data-tsb2-action="submit-review">生成《CASE 002 胡焕庸线时空复核意见》</button></div><aside class="tsb2-panel"><div class="tsb2-split"><h2>签发前核对</h2><span class="tsb2-badge" id="tsb2FinalCheckBadge">0 / 3</span></div><div class="tsb2-report-preview" id="tsb2FinalCheckList"></div><div class="tsb2-drawer-note" style="margin-top:13px">把“看见的现象”“对现象的解释”“还缺的证据”分开写，复核意见会更可靠。</div></aside></section>
    <section id="tsb2ArchiveHost" style="margin-top:18px"></section>
  </div></div>`}

  function mountPages(){
    const pages={
      'page-t1l2-home':homeMarkup(),
      'page-t1l2-stage1':stage1Markup(),
      'page-t1l2-stage2':stage2Markup(),
      'page-t1l2-stage3':stage3Markup(),
      'page-t1l2-papers':papersMarkup(),
      'page-t1l2-stage4':stage4Markup()
    };
    Object.entries(pages).forEach(([id,markup])=>{const page=$('#'+id);if(!page)return;page.dataset.tsb2LegacyCleared='true';page.innerHTML=markup});
  }

  function mountChrome(){
    if($('#tsb2Commandbar'))return;
    document.body.insertAdjacentHTML('beforeend','<div id="tsb2CompareViewer" class="tsb2-compare-viewer hidden" role="dialog" aria-modal="true" aria-label="新旧地图放大查看"><div class="tsb2-compare-viewer-card"><header class="tsb2-compare-viewer-head"><h2 id="tsb2CompareTitle">人口地图</h2><button class="tsb2-btn ghost" data-tsb2-action="zoom-compare">查看原始尺寸</button><button class="tsb2-btn" data-tsb2-action="close-compare">关闭 ×</button></header><div class="tsb2-compare-viewer-image"><img loading="lazy" decoding="async" id="tsb2CompareImage" alt="放大的人口地图"></div></div></div>');
    document.body.insertAdjacentHTML('beforeend',`<header class="tsb2-commandbar" id="tsb2Commandbar"><div class="tsb2-brandmark" aria-hidden="true">⌁</div><div class="tsb2-command-title"><b>CASE 002 · 那条线，今天还在吗？</b><small>专题一 · 第二课时 · 人口档案复核</small></div><div class="tsb2-command-status"><i></i><span>案卷已送达 · 等待复核</span></div><div class="tsb2-stat"><b id="tsb2TopEvidence">0</b><span>引用证据</span></div><div class="tsb2-stat"><b id="tsb2TopProgress">0/4</b><span>完成案卷</span></div><button class="tsb2-icon-btn" data-tsb2-action="open-resources" title="资料库" aria-label="打开资料库">▤</button><button class="tsb2-icon-btn" data-tsb2-action="hub" title="返回案卷库" aria-label="返回案卷库">⌂</button><button class="tsb2-icon-btn" data-tsb2-action="logout" title="退出" aria-label="退出">↪</button></header>
      <nav class="tsb2-bottom-axis" id="tsb2BottomAxis" aria-label="第二课时案卷进度">${['重启旧案','追踪变化','证据研究','签发复核'].map((label,i)=>`<button class="tsb2-axis-btn" data-tsb2-dossier="${i+1}"><span class="tsb2-axis-number">0${i+1}</span><span>${label}</span></button>`).join('')}</nav>
      <aside class="tsb2-drawer-rail" aria-label="调查工具"><button class="tsb2-drawer-tab" data-tsb2-action="open-task">任务</button><button class="tsb2-drawer-tab" data-tsb2-action="open-evidence">证据</button><button class="tsb2-drawer-tab" data-tsb2-action="open-resources">资料库</button><button class="tsb2-drawer-tab" data-tsb2-action="open-ai">AI助手</button></aside>
      <aside class="tsb2-drawer" id="tsb2Drawer-task" aria-label="任务清单"><div class="tsb2-drawer-head"><h2>本案任务清单</h2><button class="tsb2-drawer-close" data-tsb2-action="close-drawer" aria-label="关闭">×</button></div><div id="tsb2TaskDrawer"></div></aside>
      <aside class="tsb2-drawer" id="tsb2Drawer-evidence" aria-label="证据篮"><div class="tsb2-drawer-head"><h2>证据篮</h2><button class="tsb2-drawer-close" data-tsb2-action="close-drawer" aria-label="关闭">×</button></div><div id="tsb2EvidenceDrawer"></div></aside>
      <aside class="tsb2-drawer" id="tsb2Drawer-resources" aria-label="资料库"><div class="tsb2-drawer-head"><h2>资料库</h2><button class="tsb2-drawer-close" data-tsb2-action="close-drawer" aria-label="关闭">×</button></div><div id="tsb2ResourcesDrawer"></div></aside>
      <aside class="tsb2-drawer" id="tsb2Drawer-ai" aria-label="AI助手"><div class="tsb2-drawer-head"><h2>AI助手 · 证据校对员</h2><button class="tsb2-drawer-close" data-tsb2-action="close-drawer" aria-label="关闭">×</button></div><div id="tsb2AiDrawer"></div></aside>`);
  }

  function restoreInputs(root=document){
    $$('[data-tsb2-save]',root).forEach(el=>{const v=field(el.dataset.tsb2Save,'');if(document.activeElement!==el&&v!==undefined)el.value=v});
    const d=lessonData();[['t1l2GroupCode',d.groupCode||''],['t1l2GroupName',d.groupName||currentName()],['t1l2Role',d.groupRole||'记录员']].forEach(([id,val])=>{const el=$('#'+id,root);if(el&&document.activeElement!==el)el.value=val});
  }
  function renderRecap(){
    const l1=firstLesson(),host=$('#tsb2Lesson1Recap');if(!host)return;
    window.GeoMindLesson2V45?.renderRecap(host,l1);
    const m1=$('#tsb2Map1935'),m2=$('#tsb2Map2020');if(m1&&state.maps.map1935)m1.src=state.maps.map1935;if(m2&&state.maps.map2020)m2.src=state.maps.map2020;
    if(m1&&!m1.src)m1.alt='1935年地图资料暂未加载';if(m2&&!m2.src)m2.alt='2020年地图资料暂未加载';
    $('#tsb2Stage1Status').textContent=lessonData().completed.includes('intro')?'地图观察已保存，可继续修改':'地图观察尚未保存';
  }

  const TIMELINE={
    1990:{title:'1990年人口密度图'},
    2000:{title:'2000年人口密度图'},
    2010:{title:'2010年人口密度图'},
    2020:{title:'2020年人口密度图'}
  };
  function renderTimeline(year=state.year,recordVisit=false){
    year=Number(year);state.year=TIMELINE[year]?year:1990;const d=lessonData();
    if(recordVisit&&state.active&&state.page==='t1l2-stage2'&&!d.timelineSeen.includes(state.year)){d.timelineSeen.push(state.year);queuePersist()}
    const previous=d.timelineSeen.filter(y=>!TIMELINE[y]);if(previous.length)d.previousTimelineSeen=[...new Set([...(d.previousTimelineSeen||[]),...previous])];d.timelineSeen=d.timelineSeen.filter(y=>TIMELINE[y]);
    const info=TIMELINE[state.year],img=$('#tsb2TimelineImage');
    if(img){img.src=TIMELINE_ASSETS[state.year];img.alt=info.title;img.dataset.year=state.year}
    if($('#tsb2TimelineYear'))$('#tsb2TimelineYear').textContent=state.year;if($('#tsb2TimelineTitle'))$('#tsb2TimelineTitle').textContent=info.title;
    $$('[data-tsb2-decade]').forEach(panel=>panel.hidden=Number(panel.dataset.tsb2Decade)!==state.year);
    if($('#tsb2TimelineSource'))$('#tsb2TimelineSource').textContent=`教师提供 · ${state.year}年人口分布图；分级请按原图图例读取。`;
    $$('[data-tsb2-year]').forEach(btn=>{const y=Number(btn.dataset.tsb2Year);btn.classList.toggle('active',y===state.year);btn.classList.toggle('seen',d.timelineSeen.includes(y))});
    if($('#tsb2TimelineStatus'))$('#tsb2TimelineStatus').textContent=`已查看 ${d.timelineSeen.length} / 4 个年份节点`;
    if($('#tsb2Stage2Status'))$('#tsb2Stage2Status').textContent=d.completed.includes('fourq')?'十年观察已归档，可继续修订':'三个十年区间的观察会分别保存';
  }

  function saveDraftFromDom(){
    const d=lessonData(),g=state.group;d.draftsByGroup[g]??={};$$('[data-tsb2-card]').forEach(el=>d.draftsByGroup[g][el.dataset.tsb2Card]=el.value);queuePersist()
  }
  function cardValue(card,key){return card?.['t1l2'+key[0].toUpperCase()+key.slice(1)]||card?.[key]||''}
  function restoreEvidenceForm(){
    const d=lessonData(),g=state.group,card=d.evidenceCards[g]||{},draft=d.draftsByGroup[g]||{};
    const map={see:card.t1l2See||card.t1l2Evidence||'',means:card.t1l2Means||card.t1l2Reasoning||'',exception:card.t1l2Exception||card.t1l2Boundary||'',judgment:card.t1l2Judgment||card.t1l2Claim||''};
    $$('[data-tsb2-card]').forEach(el=>el.value=draft[el.dataset.tsb2Card]??map[el.dataset.tsb2Card]??'');
    if($('#tsb2EvidenceStatus'))$('#tsb2EvidenceStatus').textContent=d.evidenceCards[g]?`${g}组证据卡已提交`:'等待提交'
  }
  function citations(group=state.group){return lessonData().citationsByGroup[group]||[]}
  function croppedFigureMarkup(f){
    const c=FIGURE_CROPS[f.id];if(!c)return `<img loading="lazy" decoding="async" src="${f.src}" alt="${esc(f.title)}">`;
    const [W,H]=c.size,[x,y,w,h]=c.rect;
    return `<div class="tsb2-crop-frame" data-tsb2-crop="${f.id}" data-crop-rect="${c.rect.join(',')}" style="--crop-ratio:${w/h}"><img loading="lazy" decoding="async" src="${f.src}" alt="${esc(f.title)}" style="width:${W/w*100}%;height:${H/h*100}%;left:${-x/w*100}%;top:${-y/h*100}%"></div>`;
  }
  function installFigureViewports(){
    // Keep the full-screen viewers above the fixed lesson shell and its navigation.
    ['#t1l2ImageModal','#t1l2PdfModal'].forEach(selector=>{const modal=$(selector);if(modal&&modal.parentElement!==document.body)document.body.append(modal)});
    const originalOpen=window.openT1L2Image,originalReset=window.resetT1L2Viewer,originalApply=window.applyT1L2Viewer;
    if(typeof originalOpen!=='function')return;
    const im=$('#t1l2ViewerImage');if(!im)return;
    const frame=document.createElement('div');frame.id='tsb2FigureViewport';frame.className='tsb2-viewer-crop';im.before(frame);frame.append(im);
    window.applyT1L2Viewer=function(){
      if(frame.dataset.cropRect){try{frame.style.transform=`translate(${t1l2ViewerState.x}px,${t1l2ViewerState.y}px) scale(${t1l2ViewerState.scale})`;return}catch(_){ }}
      return originalApply?.apply(this,arguments)
    };
    window.resetT1L2Viewer=function(){
      const rect=frame.dataset.cropRect?.split(',').map(Number),box=$('#t1l2Viewer');if(!rect||!box)return originalReset?.apply(this,arguments);
      const [, ,w,h]=rect,fit=Math.min((box.clientWidth-30)/w,(box.clientHeight-30)/h,1);
      try{t1l2ViewerState={...t1l2ViewerState,scale:fit,x:(box.clientWidth-w*fit)/2,y:(box.clientHeight-h*fit)/2};window.applyT1L2Viewer()}catch(_){ }
    };
    window.openT1L2Image=function(id){
      const c=FIGURE_CROPS[Number(id)];if(!c)return originalOpen.apply(this,arguments);
      const [W,H]=c.size,[x,y,w,h]=c.rect;frame.dataset.cropRect=c.rect.join(',');frame.dataset.tsb2Crop=String(id);frame.style.width=w+'px';frame.style.height=h+'px';
      Object.assign(im.style,{width:W+'px',height:H+'px',left:-x+'px',top:-y+'px',transform:'none'});
      const result=originalOpen.apply(this,arguments);if(im.complete)window.resetT1L2Viewer();return result;
    };
    new ResizeObserver(()=>{if(!$('#t1l2ImageModal')?.classList.contains('hidden'))window.resetT1L2Viewer()}).observe($('#t1l2Viewer'));
  }
  function syncCitationUnion(){const d=lessonData();d.cited=[...new Set(Object.values(d.citationsByGroup).flat().map(Number))].sort((a,b)=>a-b)}
  function renderCitations(){
    const host=$('#tsb2Citations');if(!host)return;const ids=citations();host.innerHTML=ids.length?ids.map(id=>`<span class="tsb2-citation-chip">材料${String(id).padStart(2,'0')}<button data-tsb2-action="remove-citation" data-tsb2-figure="${id}" aria-label="移除材料${id}">×</button></span>`).join(''):'<span class="tsb2-save-state">尚未引用。请从上方材料中选择2—3幅。</span>';
    $$('.tsb2-material').forEach(card=>card.classList.toggle('cited',ids.includes(Number(card.dataset.tsb2Figure))))
  }
  function renderMaterials(group=state.group){
    const d=lessonData();state.group=GROUP_META[group]?group:'A';d.selectedGroup=state.group;queuePersist();
    $$('[data-tsb2-group]').forEach(btn=>btn.classList.toggle('active',btn.dataset.tsb2Group===state.group));
    const meta=GROUP_META[state.group],brief=$('#tsb2GroupBrief');if(brief)brief.innerHTML=`<div class="tsb2-split"><div><span class="tsb2-badge">${esc(meta.title)}</span><p>${esc(meta.brief)}</p></div><small>${esc(meta.output)}</small></div>`;
    const host=$('#tsb2MaterialGrid');if(host)host.innerHTML=GROUP_MAP[state.group].map(id=>{const f=figure(id);if(!f)return'';return `<article class="tsb2-material" data-tsb2-figure="${id}" data-tsb2-material-id="${id}"><div class="tsb2-material-image" data-tsb2-action="view-figure" data-tsb2-figure="${id}">${croppedFigureMarkup(f)}</div><div class="tsb2-material-body"><span class="tsb2-badge">材料 ${String(id).padStart(2,'0')}</span><h3>${esc(f.title)}</h3><details class="tsb2-material-provenance"><summary>查看资料出处</summary><p>${esc(f.source)}</p></details><div class="tsb2-material-task"><b>读图任务：</b>${esc(f.task)}</div><div class="tsb2-material-actions"><button class="tsb2-btn ghost" data-tsb2-action="cite" data-tsb2-figure="${id}">引用证据</button><button class="tsb2-btn ghost" data-tsb2-action="view-figure" data-tsb2-figure="${id}">高清查看</button><button class="tsb2-btn ghost" data-tsb2-action="open-pdf" data-tsb2-pdf="${esc(f.pdf)}" data-tsb2-page="${f.page}">导读第${f.page}页</button></div></div></article>`}).join('');
    if($('#tsb2EvidenceGroupBadge'))$('#tsb2EvidenceGroupBadge').textContent=`${state.group}组证据卡`;restoreEvidenceForm();renderCitations();renderHearing()
  }
  function shareEvidenceCard(group,card){try{GeoMindLocal.setItem('geomind_t1l2_evidence_v4_'+group,JSON.stringify({group,judgment:card.t1l2Judgment,evidence:card.t1l2See,cited:card.cited,updatedAt:card.updatedAt}))}catch(_){ }}
  function readSharedCard(group){try{return JSON.parse(GeoMindLocal.getItem('geomind_t1l2_evidence_v4_'+group)||'null')}catch(_){return null}}
  function renderHearing(){
    const host=$('#tsb2HearingRows');if(!host)return;const d=lessonData();host.innerHTML=Object.keys(GROUP_META).map(g=>{const c=d.evidenceCards[g]||readSharedCard(g);return `<tr><td><b>${esc(GROUP_META[g].title)}</b></td><td class="${c?'ready':'waiting'}">${c?'已提交':'等待提交'}</td><td>${esc(c?.t1l2Judgment||c?.judgment||'尚无判断')}</td><td>${esc(c?.t1l2See||c?.evidence||'尚无证据摘要')}</td></tr>`}).join('');
  }

  function paperEntries(){
    let pdfs={};try{pdfs=T1L2_PDFS}catch(_){ }
    const tags={main:'课堂主读',urban:'对照阅读',history:'学说史',migration:'迁移补充'};
    return Object.entries(pdfs).map(([key,p])=>({key,tag:tags[key]||'本课资料',title:p.title,meta:p.meta,purpose:p.purpose,recommend:p.recommend,url:p.url,linkLabel:p.linkLabel}))
  }
  function sourceCards(compact=false){
    const papers=paperEntries().map(p=>`<article class="tsb2-source-card"><span class="tsb2-badge">${esc(p.tag)}</span><h3>${esc(p.title)}</h3><p>${esc(p.meta)}<br>${esc(p.purpose||'')}${compact?'':'<br>'+esc(p.recommend||'')}</p><button class="tsb2-btn ghost" data-tsb2-action="open-pdf" data-tsb2-pdf="${esc(p.key)}" data-tsb2-page="1">打开本地导读</button>　<a target="_blank" rel="noopener noreferrer" href="${esc(p.url)}">${esc(p.linkLabel)} ↗</a></article>`).join('');
    const online=`<article class="tsb2-source-card"><span class="tsb2-badge brass">继续核验 · 在线入口</span><h3>2020以后的人口格局材料</h3><p><a href="https://www.geog.com.cn/article/2022/0375-5444/0375-5444-77-2-381.shtml" target="_blank" rel="noopener">2000—2020年中国人口分布格局演变研究</a><br><a href="https://www.geog.com.cn/CN/abstract/article/0375-5444/53015" target="_blank" rel="noopener">基于第七次人口普查的胡焕庸线研究</a><br><a href="https://www.stats.gov.cn/sj/tjgb/rkpcgb/qgrkpcgb/" target="_blank" rel="noopener">国家统计局 · 全国人口普查公报</a></p></article>`;
    const missing=`<div class="tsb2-source-warning">研究全文的访问范围以出版平台为准。课堂图表依据公开研究编绘，空间示意只用于定性比较。</div>`;
    return papers+online+missing
  }
  function renderPapers(){const host=$('#tsb2PaperCards');if(host)host.innerHTML=sourceCards(false);const drawer=$('#tsb2ResourcesDrawer');if(drawer)drawer.innerHTML='<div class="tsb2-drawer-note">图件看不清或统计口径不确定时，从教学图查到研究出处页。</div><div style="margin-top:12px">'+sourceCards(true)+'</div><button class="tsb2-btn" data-tsb2-action="open-paper-page" style="margin-top:12px">在主工作区打开资料库</button>'}

  function renderAI(){
    const host=$('#tsb2AiDrawer');if(!host)return;const d=lessonData();
    const resetOwner=state.aiOwner!==record();
    if(resetOwner){state.aiOwner=record();state.aiBusy=false;state.aiStatus=''}
    if(!$('#tsb2AiQuestion',host)||resetOwner){
      host.innerHTML=`<div class="tsb2-drawer-note">你好，我是案卷调查助手。无论是课堂里的疑问，还是你突然想到的新问题，都可以尽情问我。我们可以一起读图、查证、比较想法，也可以聊聊你感兴趣的其他问题。</div><div class="tsb2-ai-workspace" style="margin-top:12px"><div class="tsb2-ai-output" id="tsb2AiOutput" role="status" aria-live="polite"></div><div class="tsb2-ai-compose"><label for="tsb2AiQuestion">你想问什么？</label><textarea id="tsb2AiQuestion" placeholder="写下你的问题，也可以请助手帮你检查当前记录。"></textarea><button class="tsb2-btn" data-tsb2-action="ask-ai">发送给案卷调查助手</button></div><div><h3>你怎样处理这次建议？</h3><div class="tsb2-ai-decisions">${['采用','修改后采用','保留原判断'].map(x=>`<button class="tsb2-ai-decision" data-tsb2-ai-choice="${x}">${x}</button>`).join('')}</div><div class="tsb2-field" style="margin-top:9px"><label for="t1l2AiDecisionReason">理由</label><textarea id="t1l2AiDecisionReason" placeholder="指出你依据哪条证据作出这个处理。"></textarea></div><button class="tsb2-btn ghost" data-tsb2-action="save-ai-decision">保存我的处理</button></div></div>`;
      $('#tsb2AiQuestion').value=field('t1l2AiQuestionDraft','');
      $('#t1l2AiDecisionReason').value=field('t1l2AiDecisionReasonDraft',d.aiDecision?.reason||'');
    }
    const output=$('#tsb2AiOutput'),last=state.aiStatus||d.aiHistory.at(-1)?.answer||field('t1l2AiLastAnswer','你好，我是案卷调查助手。无论是课堂里的疑问，还是你突然想到的新问题，都可以尽情问我。我们可以一起读图、查证、比较想法，也可以聊聊你感兴趣的其他问题。');
    const cleanLast=window.GeoMindV45?window.GeoMindV45.cleanAI(last):last;if(output.textContent!==cleanLast)output.textContent=cleanLast;output.setAttribute('aria-busy',String(state.aiBusy));
    const send=$('[data-tsb2-action="ask-ai"]',host);send.disabled=state.aiBusy;send.textContent=state.aiBusy?'正在回复……':'发送给案卷调查助手';
    const choice=d._pendingAiChoice||d.aiDecision?.choice||'';
    $$('[data-tsb2-ai-choice]',host).forEach(btn=>btn.classList.toggle('selected',btn.dataset.tsb2AiChoice===choice));
  }
  async function askAI(){
    if(state.aiBusy)return;
    const d=lessonData(),g=state.group,c=d.evidenceCards[g]||{},custom=value('tsb2AiQuestion');
    const owner=record(),prompt=`【案卷调查助手】学生可以自由提问，先回答实际问题。以下课堂记录仅在相关时参考，不构成提问范围限制。\n学生当前位于：${state.page}\n人口分布变化观察：${field('t1l2InitialReason','')}\n学生小组：${g}组\n我从图中看见：${c.t1l2See||''}\n我的解释：${c.t1l2Means||''}\n例外：${c.t1l2Exception||''}\n当前判断：${c.t1l2Judgment||''}\n引用材料：${(c.cited||[]).map(id=>{const f=figure(id);return `材料${id}（${f?.source||''}）`}).join('；')}\n当前年份：${state.year}\n逐十年观察：${reviewModel.summary(reviewModel.comparisons(d.fields))}\n学生问题：${custom||'请依据当前记录给我一个适合继续调查的提示。'}\n请用中学生易懂的语言回答学生问题；涉及材料时核对年份、指标、空间范围与解释链，缺少证据请明确说明，不要编造数字、图号或作者观点。`;
    state.aiBusy=true;state.aiStatus='正在整理你的问题……';renderAI();
    try{
      if(typeof window.callAI!=='function')throw new Error('当前未配置AI接口');
      const history=d.aiHistory.slice(-5).flatMap(item=>[{role:'user',content:item.question||item.prompt||''},{role:'assistant',content:item.answer||''}]);
      const answer=await window.callAI(prompt,history,'t1l2_evidence_calibrator_v4');
      if(record()!==owner)return;
      d.aiHistory.push({time:now(),task:'evidence_calibrator_v4',question:custom,prompt,answer:String(answer)});d.aiHistory=d.aiHistory.slice(-40);d.fields.t1l2AiLastAnswer=String(answer);state.aiStatus='';persist('ai_review',{group:g});
    }catch(error){if(record()===owner){state.aiStatus='AI暂时未连通：'+error.message+'\n稍后可以再次发送，当前记录会保留。';notify('AI助手暂时未连通')}}
    finally{if(record()===owner){state.aiBusy=false;renderAI()}}
  }

  function renderInitialRecall(){
    const host=$('#tsb2InitialRecall');if(!host)return;const d=lessonData(),c=d.evidenceCards[state.group]||{};host.innerHTML=`<div class="tsb2-grid"><div><b>案卷一 · 我看到的变化</b><p>${esc(field('t1l2InitialReason','尚未记录'))}</p></div><div><b>研究关键证据 · ${state.group}组</b><p>${esc(c.t1l2See||'尚未提交本组证据摘要')}<br>${esc(c.t1l2Judgment||'')}</p></div></div>`
  }
  function reviewFields(){return ['t1l2NationalView','t1l2InternalView','t1l2FactorsView','t1l2NextEvidence','t1l2MethodChange']}
  function coreReviewFields(){return ['t1l2NationalView','t1l2InternalView','t1l2NextEvidence']}
  function renderFinalChecklist(){
    const labels=['全国大格局','两侧内部变化','下一步证据'],ids=coreReviewFields();let done=0;const host=$('#tsb2FinalCheckList');if(host)host.innerHTML=ids.map((id,i)=>{const ok=field(id,'').trim().length>=12;if(ok)done++;return `<div class="tsb2-task-row ${ok?'done':''}"><i>${ok?'✓':'○'}</i><div><b>${labels[i]}</b><small>${ok?'已形成可复核表述':'请写出至少一个完整判断'}</small></div></div>`}).join('');if($('#tsb2FinalCheckBadge'))$('#tsb2FinalCheckBadge').textContent=`${done} / 3`
  }
  function reportText(report){return reviewModel.reportText(report)}
  function renderArchive(){
    const host=$('#tsb2ArchiveHost');if(!host)return;const d=lessonData(),r=d.reviewReport;if(!r){host.innerHTML='';return}const l1=firstLesson(),archived=!!d.archiveCompleted;
    host.innerHTML=`<article class="tsb2-archive"><div class="tsb2-archive-meta"><span>GEOMIND · POPULATION REVIEW</span><span>${esc(currentName())} · ${new Date(r.createdAt).toLocaleDateString('zh-CN')}</span></div><h2>《CASE 002 胡焕庸线时空复核意见》</h2><div class="tsb2-stamp">${archived?'复核完成':'待签发'}</div><div class="tsb2-archive-grid"><section class="tsb2-archive-block"><h3>1934 · 第一课时的决策作品</h3><p>${esc(l1.final)}\n第一判断：${esc(l1.choice)}</p></section><section class="tsb2-archive-block"><h3>2020 · 第二课时的重新认识</h3><p><b>全国尺度：</b>${esc(r.national)}\n\n<b>两侧内部：</b>${esc(r.internal)}${r.factors?`\n\n<b>补充解释：</b>${esc(r.factors)}`:''}\n\n<b>继续调查：</b>${esc(r.nextEvidence)}</p></section>${r.timelineComparisons?.length?`<section class="tsb2-archive-block full"><h3>逐十年地图观察</h3><p class="tsb2-decade-archive">${esc(reviewModel.summary(r.timelineComparisons))}</p></section>`:''}${r.methodChange?`<section class="tsb2-archive-block full"><h3>调查便签</h3><p>${esc(r.methodChange)}</p></section>`:''}</div><div class="tsb2-row" style="margin-top:18px"><button class="tsb2-btn ${archived?'ghost':''}" data-tsb2-action="${archived?'replay-review':'archive'}">${archived?'重看签发动画':'签发并进入个人档案'}</button><button class="tsb2-btn secondary" data-tsb2-action="copy-report">复制复核意见</button><button class="tsb2-btn secondary" data-tsb2-action="print-report">打印</button><button class="tsb2-btn ghost" data-tsb2-action="hub">返回案卷库</button></div></article>`
    if(d.signSyncPending)host.insertAdjacentHTML('beforeend','<button type="button" class="tsb2-btn" data-tsb2-action="archive">重新上传签发</button>');
  }

  function renderTaskDrawer(){
    const d=lessonData(),host=$('#tsb2TaskDrawer');if(!host)return;const done=[d.completed.includes('intro'),d.completed.includes('fourq'),d.completed.includes('evidence'),d.completed.includes('conclusion')&&!!d.archiveCompleted];host.innerHTML='<div class="tsb2-drawer-note">本课的每个结论都要带着年份、指标与空间范围。</div><div class="tsb2-task-list">'+COMPLETION.map((x,i)=>`<div class="tsb2-task-row ${done[i]?'done':''}"><i>${done[i]?'✓':i+1}</i><div><b>${x.label}</b><small>${['对照1935与2020，留下第一判断','记录2000、2010、2020与前十年的变化','提交本组证据卡，查看四组研究表','形成分层判断并签发复核意见'][i]}</small></div><em>${done[i]?'完成':'进行中'}</em></div>`).join('')+'</div>'
  }
  function renderEvidenceDrawer(){
    const d=lessonData(),host=$('#tsb2EvidenceDrawer');if(!host)return;const ids=d.cited||[];const c=d.evidenceCards[state.group]||{};host.innerHTML=`<div class="tsb2-drawer-note"><b>我看到的变化：</b>${esc(field('t1l2InitialReason','尚未记录'))}<br><b>当前组：</b>${esc(GROUP_META[state.group].title)}</div><h3 style="margin-top:16px">已引用 ${ids.length} 幅</h3>${ids.length?ids.map(id=>{const f=figure(id);return `<div class="tsb2-source-card"><b>材料${String(id).padStart(2,'0')} · ${esc(f?.title||'')}</b><p>${esc(f?.source||'')}</p><button class="tsb2-btn ghost" data-tsb2-action="view-figure" data-tsb2-figure="${id}">查看</button></div>`}).join(''):'<p class="tsb2-save-state">还没有引用图件。</p>'}<h3>本组当前判断</h3><p class="tsb2-drawer-note">${esc(c.t1l2Judgment||'证据卡尚未提交')}</p>`
  }
  function refreshChrome(){
    const d=lessonData(),done=[0,1,2,3].filter(completeState).length;
    const percent=Math.round(done/4*100);if($('#t1l2CourseProgress'))$('#t1l2CourseProgress').textContent=percent+'% 已完成';if($('#t1l2CourseProgressBar'))$('#t1l2CourseProgressBar').style.width=percent+'%';if($('#t1l2CourseDetail'))$('#t1l2CourseDetail').textContent=`已完成 ${done} / 4 份案卷`;
    if($('#tsb2TopEvidence'))$('#tsb2TopEvidence').textContent=(d.cited||[]).length;if($('#tsb2TopProgress'))$('#tsb2TopProgress').textContent=`${done}/4`;
    const current=state.page.match(/stage(\d)/)?.[1];$$('[data-tsb2-dossier]').forEach((btn,i)=>{btn.classList.toggle('active',Number(current)===i+1);btn.classList.toggle('done',completeState(i));btn.classList.toggle('locked',!gateOpen(i+1))});
    renderTaskDrawer();renderEvidenceDrawer();renderAI();renderFinalChecklist()
  }

  function showPage(id){
    if(state.active)window.TimeSpaceFinale.close({restoreFocus:false,runCallback:false});
    const target=$('#page-'+id);if(!target)return;$$('#platform .content>.page').forEach(p=>p.classList.add('hidden'));target.classList.remove('hidden');state.page=id;target.scrollTop=0;
    if(id==='t1l2-stage1'){restoreInputs(target);renderRecap()}
    if(id==='t1l2-stage2'){restoreInputs(target);renderTimeline(state.year,true)}
    if(id==='t1l2-stage3'){restoreInputs(target);state.group=lessonData().selectedGroup||'A';renderMaterials(state.group);try{if(typeof renderT1L2GroupMessages==='function')renderT1L2GroupMessages()}catch(_){ }}
    if(id==='t1l2-papers')renderPapers();
    if(id==='t1l2-stage4'){restoreInputs(target);renderInitialRecall();renderFinalChecklist();renderArchive()}
    refreshChrome();
  }
  function openDossier(n){if(canOpen(n))showPage('t1l2-stage'+n)}
  function openDrawer(name){
    $$('.tsb2-drawer').forEach(d=>d.classList.toggle('open',d.id==='tsb2Drawer-'+name));state.drawer=name;
    if(name==='resources')renderPapers();if(name==='evidence')renderEvidenceDrawer();if(name==='task')renderTaskDrawer();if(name==='ai')renderAI()
  }
  function closeDrawers(){$$('.tsb2-drawer').forEach(d=>d.classList.remove('open'));state.drawer=''}

  function requireFields(items){
    for(const [id,min,label] of items){const el=$('#'+id),text=(el?.value||'').trim();if(text.length<min){notify(`请补充${label}`);el?.focus();return false}}
    return true
  }
  function finishStage1(){
    if(!requireFields([['t1l2InitialReason',8,'你看到的人口分布变化']]))return;
    const d=lessonData(),f=d.fields;f.t1l2InitialReason=value('t1l2InitialReason');f.t1l2Hypothesis=f.t1l2InitialReason;addCompleted('intro');notify('地图观察已保存');openDossier(2)
  }
  function finishStage2(){
    const d=lessonData();
    reviewModel.YEARS.forEach(year=>{const id=reviewModel.fieldForYear(year);if($('#'+id))d.fields[id]=$('#'+id).value});
    const missing=reviewModel.missingComparison(d.fields);if(missing){renderTimeline(missing.to,true);notify(`请补充${missing.from}—${missing.to}年间，哪个地方发生了什么变化。`);$('#'+missing.field)?.focus();return}
    d.timelineComparisons=reviewModel.comparisons(d.fields);addCompleted('fourq');notify('三个十年区间的地图观察已保存');openDossier(3)
  }
  function citeFigure(id){
    id=Number(id);if(!GROUP_MAP[state.group].includes(id))return;const d=lessonData(),arr=d.citationsByGroup[state.group];if(!arr.includes(id))arr.push(id);syncCitationUnion();persist('cite_figure',{figure:id,group:state.group});renderCitations();renderEvidenceDrawer();notify(`材料${String(id).padStart(2,'0')}已放入${state.group}组证据卡`)
  }
  function removeCitation(id){const d=lessonData(),arr=d.citationsByGroup[state.group],at=arr.indexOf(Number(id));if(at>=0)arr.splice(at,1);syncCitationUnion();persist('remove_figure',{figure:Number(id),group:state.group});renderCitations()}
  function submitEvidence(){
    saveDraftFromDom();const d=lessonData(),g=state.group,draft=d.draftsByGroup[g]||{},ids=citations(g);if(ids.length<2){notify('请先引用至少两幅本组材料');return}
    for(const [key,min,label] of [['see',12,'图中现象'],['judgment',16,'这些现象的说明与原因']]){if((draft[key]||'').trim().length<min){notify(`请补充“${label}”`);$(`[data-tsb2-card="${key}"]`)?.focus();return}}
    draft.means=String(draft.means||d.evidenceCards[g]?.t1l2Means||'');draft.exception=String(draft.exception||'');
    const f=d.fields,card={group:g,t1l2See:draft.see.trim(),t1l2Means:draft.means.trim(),t1l2Exception:draft.exception.trim(),t1l2Judgment:draft.judgment.trim(),t1l2Evidence:draft.see.trim(),t1l2Reasoning:draft.means.trim(),t1l2Boundary:draft.exception.trim(),t1l2Claim:draft.judgment.trim(),t1l2CardObject:'中国人口分布',t1l2CardScale:'全国与区域',t1l2CardIndicator:'人口密度与本组材料指标',t1l2CardTime:'1990—2020年时间轴；研究图表时段见各图',cited:[...ids],updatedAt:now()};d.evidenceCards[g]=card;shareEvidenceCard(g,card);addCompleted('evidence');renderMaterials(g);notify(`${g}组证据卡已进入研究表，可从底部进入“签发复核”`)
  }
  function finishHearing(){
    // Legacy entry points now continue without inventing a peer-review record.
    closeDrawers();openDossier(4)
  }
  function submitReview(){
    if(!requireFields(coreReviewFields().map(id=>[id,12,$('#'+id)?.previousElementSibling?.textContent||'复核意见'])))return;
    const previous=lessonData();if(previous.archiveCompleted&&previous.reviewReport&&!previous.signedReviewReport)previous.signedReviewReport=JSON.parse(JSON.stringify(previous.reviewReport));
    const d=lessonData(),f=d.fields;reviewFields().forEach(id=>f[id]=value(id));const report={caseId:'CASE 002',title:'胡焕庸线时空复核意见',national:f.t1l2NationalView,internal:f.t1l2InternalView,factors:f.t1l2FactorsView,nextEvidence:f.t1l2NextEvidence,methodChange:f.t1l2MethodChange,initialObservation:f.t1l2InitialReason||'',initialReason:f.t1l2InitialReason||'',evidenceGroup:state.group,evidenceCard:d.evidenceCards[state.group]||{},aiDecision:d.aiDecision||{},timelineComparisons:reviewModel.comparisons(f),investigator:currentName(),createdAt:now()};d.reviewReport=JSON.parse(JSON.stringify(report));d.archiveCompleted=false;f.t1l2FirstConclusion=`从全国人口分布看：${report.national}\n从胡焕庸线两侧内部看：${report.internal}`;f.t1l2FinalConclusion=`${report.national}\n${report.internal}`+(report.factors?`\n补充解释：${report.factors}`:'');f.t1l2RevisionReason=report.methodChange;f.t1l2Transfer=report.nextEvidence;persist('review_draft');renderArchive();$('#tsb2ArchiveHost')?.scrollIntoView({behavior:'smooth',block:'start'});notify('复核意见已生成，请检查后签发')
  }
  function archiveReport(){
    if(isTeacher()){notify('请使用学生账号签发个人复核意见。');return}
    const owner=record(),investigator=currentName(),d=lessonData();
    if(!d.reviewReport){submitReview();return}
    if(!owner||!state.active||state.page!=='t1l2-stage4')return;
    const report=d.reviewReport;
    if(['national','internal'].some(key=>String(report[key]||'').trim().length<6)){
      notify('请补全全国格局和两侧内部变化。');return;
    }
    if(record()!==owner||currentName()!==investigator){notify('账号已变化，请重新登录当前学生账号。');return}
    let signed=d.signedReviewReport;
    if(!d.archiveCompleted||!signed||!d.signSyncPending){
      const archivedAt=now();signed={...report,caseId:'CASE 002',signedAt:archivedAt,schemaVersion:'44'};
      d.reviewReport=signed;d.signedReviewReport=signed;d.archiveCompleted=true;d.archivedAt=archivedAt;
      d.fields??={};d.fields.t1l2SubmittedAt=archivedAt;
      d.completed=Array.isArray(d.completed)?d.completed:[];
      if(!d.completed.includes('conclusion'))d.completed.push('conclusion');
      d.logs=Array.isArray(d.logs)?d.logs:[];
      d.logs.push({time:archivedAt,type:'review_signed',caseId:'CASE 002'});
      d.logs=d.logs.slice(-400);owner.updatedAt=archivedAt;
      d.signSyncPending=true;
      window.GeoMindCase002Sign44?.pending(signed);
    }
    try{window.renderStats?.();refreshChrome();renderArchive()}catch(error){console.warn('档案视图刷新失败',error)}
    playReviewFinale(signed,owner,investigator);
    if(d.signSyncPending)window.GeoMindCase002Sign44?.send(signed);
  }
  function playReviewFinale(report=lessonData().signedReviewReport||lessonData().reviewReport,owner=record(),investigator=currentName()){
    if(!lessonData().archiveCompleted||!report)return;
    window.TimeSpaceFinale.showDocument(reviewModel.documentFor(report,investigator),()=>{if(record()===owner&&currentName()===investigator&&state.active&&state.page==='t1l2-stage4')$('#tsb2ArchiveHost')?.scrollIntoView({block:'start',behavior:'auto'})});
  }
  function saveAiDecision(){const d=lessonData(),reason=value('t1l2AiDecisionReason'),choice=d._pendingAiChoice||d.aiDecision?.choice||'';if(!d.aiHistory.length){notify('请先完成一次证据校对');return}if(!choice){notify('请选择如何处理校对建议');return}if(reason.length<8){notify('请说明处理理由');return}d.aiDecision={choice,reason,answer:d.aiHistory.at(-1)?.answer||'',time:now()};d.fields.t1l2AiDecision=choice;d.fields.t1l2AiDecisionReason=reason;persist('ai_decision',{choice});renderAI();notify('你的处理方式已保存')}

  function handleAction(action,el){
    if(action==='view-timeline-source'){$('#tsb2CompareImage').src=TIMELINE_ASSETS[state.year];$('#tsb2CompareTitle').textContent=TIMELINE[state.year].title;$('.tsb2-compare-viewer-image').classList.remove('zoomed');$('[data-tsb2-action="zoom-compare"]').textContent='查看原始尺寸';$('#tsb2CompareViewer').classList.remove('hidden');state.compareFocus=el;$('[data-tsb2-action="close-compare"]').focus();return}
    if(action==='view-compare'){const key=el.dataset.tsb2Map,src=state.maps[key];if(!src)return notify('地图暂未加载');$('#tsb2CompareImage').src=src;$('#tsb2CompareTitle').textContent=key==='map1935'?'1935 · 人口分布旧档案':'2020 · 人口密度资料';$('.tsb2-compare-viewer-image').classList.remove('zoomed');$('[data-tsb2-action="zoom-compare"]').textContent='查看原始尺寸';$('#tsb2CompareViewer').classList.remove('hidden');state.compareFocus=el;$('[data-tsb2-action="close-compare"]').focus();return}
    if(action==='zoom-compare'){const zoomed=$('.tsb2-compare-viewer-image').classList.toggle('zoomed');el.textContent=zoomed?'适应窗口':'查看原始尺寸';return}
    if(action==='close-compare'){$('#tsb2CompareViewer')?.classList.add('hidden');state.compareFocus?.focus();return}
    if(action==='start')openDossier(1);
    else if(action==='hub')window.openCourseHub?.();
    else if(action==='logout')window.logout?.();
    else if(action==='open-task')openDrawer('task');
    else if(action==='open-evidence')openDrawer('evidence');
    else if(action==='open-resources')openDrawer('resources');
    else if(action==='open-ai')openDrawer('ai');
    else if(action==='close-drawer')closeDrawers();
    else if(action==='skip-opening')$('#tsb2Opening')?.classList.add('skipped');
    else if(action==='finish-stage1')finishStage1();
    else if(action==='finish-stage2')finishStage2();
    else if(action==='cite')citeFigure(el.dataset.tsb2Figure);
    else if(action==='remove-citation')removeCitation(el.dataset.tsb2Figure);
    else if(action==='save-evidence')submitEvidence();
    else if(action==='finish-hearing'||action==='save-hearing')finishHearing();
    else if(action==='view-figure')window.openT1L2Image?.(Number(el.dataset.tsb2Figure));
    else if(action==='open-pdf')window.openT1L2Pdf?.(el.dataset.tsb2Pdf,Number(el.dataset.tsb2Page||1));
    else if(action==='open-paper-page'){state.returnPage=state.page==='t1l2-papers'?state.returnPage:state.page;closeDrawers();showPage('t1l2-papers')}
    else if(action==='back-from-papers')showPage(state.returnPage||'t1l2-home');
    else if(action==='join-group'){window.joinT1L2Group?.();setTimeout(()=>window.renderT1L2GroupMessages?.(),0)}
    else if(action==='send-group')window.sendT1L2GroupMessage?.();
    else if(action==='ask-ai')askAI();
    else if(action==='save-ai-decision')saveAiDecision();
    else if(action==='submit-review')submitReview();
    else if(action==='archive')archiveReport();
    else if(action==='replay-review')playReviewFinale();
    else if(action==='copy-report'){const r=lessonData().reviewReport;if(!r)return;const text=reportText(r);navigator.clipboard?.writeText(text).then(()=>notify('复核意见已复制')).catch(()=>notify('复制失败，请使用打印功能'))}
    else if(action==='print-report')window.print()
  }
  function bindEvents(){
    document.addEventListener('click',event=>{
      const action=event.target.closest('[data-tsb2-action]');if(action){event.preventDefault();handleAction(action.dataset.tsb2Action,action);return}
      const dossier=event.target.closest('[data-tsb2-dossier]');if(dossier){event.preventDefault();openDossier(Number(dossier.dataset.tsb2Dossier));return}
      const group=event.target.closest('[data-tsb2-group]');if(group){event.preventDefault();saveDraftFromDom();renderMaterials(group.dataset.tsb2Group);return}
      const year=event.target.closest('[data-tsb2-year]');if(year){event.preventDefault();renderTimeline(Number(year.dataset.tsb2Year),true);return}
      const aiChoice=event.target.closest('[data-tsb2-ai-choice]');if(aiChoice){const d=lessonData();d._pendingAiChoice=aiChoice.dataset.tsb2AiChoice;$$('[data-tsb2-ai-choice]').forEach(b=>b.classList.toggle('selected',b===aiChoice));queuePersist()}
    });
    document.addEventListener('input',event=>{
      const el=event.target;
      if(el.matches('[data-tsb2-save]')){setField(el.dataset.tsb2Save,el.value);if(reviewFields().includes(el.id))renderFinalChecklist()}
      if(el.id==='tsb2AiQuestion')setField('t1l2AiQuestionDraft',el.value);
      if(el.id==='t1l2AiDecisionReason')setField('t1l2AiDecisionReasonDraft',el.value);
      if(el.matches('[data-tsb2-card]'))saveDraftFromDom();
      if(el.id==='t1l2MapOpacity'){const opacity=Math.max(.25,Number(el.value)/100);if($('#tsb2Map2020'))$('#tsb2Map2020').style.opacity=opacity;if($('#tsb2OpacityValue'))$('#tsb2OpacityValue').textContent=Math.round(opacity*100)+'%'}
    });
    document.addEventListener('change',event=>{const el=event.target;if(el.matches('[data-tsb2-save]'))setField(el.dataset.tsb2Save,el.value)});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeDrawers();$('#tsb2CompareViewer')?.classList.add('hidden');if(!$('#t1l2ImageModal')?.classList.contains('hidden'))window.closeT1L2Image?.();if(!$('#t1l2PdfModal')?.classList.contains('hidden'))window.closeT1L2Pdf?.()}if(event.key==='Enter'&&event.target.id==='t1l2GroupMessage'){event.preventDefault();window.sendT1L2GroupMessage?.()}});
    GeoMindLocal.onChange(event=>{if(event.key?.startsWith('geomind_t1l2_evidence_v4_'))renderHearing();if(event.key==='geomindLessonGatesV11'&&state.active)refreshChrome()});
    window.addEventListener('geomind-gates-v11',()=>{if(state.active)refreshChrome()});
    window.addEventListener('pagehide',()=>{if(state.active)exitMode()});
  }

  function lessonSelected(){try{return Number(currentLesson)===4}catch(_){return false}}
  function enter(){if(state.active)return;state.active=true;const d=lessonData();state.year=d.timelineSeen.at(-1)||1990;state.group=d.selectedGroup||'A';try{window.TimeSpaceBureau?.exit?.()}catch(_){ }document.body.classList.remove('tsb-historical-mode');document.body.classList.add('tsb2-modern-mode');restoreInputs();showPage('t1l2-home')}
  function exitMode(){if(state.active)window.TimeSpaceFinale.close({restoreFocus:false,runCallback:false});if(state.saveTimer){clearTimeout(state.saveTimer);state.saveTimer=0;try{if(typeof save==='function')save()}catch(_){ }}closeDrawers();$('#tsb2CompareViewer')?.classList.add('hidden');document.body.classList.remove('tsb2-modern-mode');state.active=false}
  function wrapLegacy(){
    try{if(typeof FIELD_META_V49!=='undefined')reviewModel.YEARS.forEach(year=>FIELD_META_V49[reviewModel.fieldForYear(year)]=[COURSE,'追踪变化',`${year-10}—${year}年地图变化`])}catch(_){ }
    ['enterCourse','openCourseHub','logout','showT1L2Page','openT1L2Stage','restoreT1L2','renderT1L2Progress','renderT1L2Materials','selectT1L2Group','citeT1L2Figure','removeT1L2Citation','submitT1L2EvidenceCard','submitT1L2Conclusion','renderTeacher','collectStudentRowsV49'].forEach(key=>state.orig[key]=window[key]);
    if(typeof state.orig.enterCourse==='function')window.enterCourse=function(n){n=Number(n);if(n===4)document.body.classList.add('tsb2-modern-mode');else exitMode();try{const out=state.orig.enterCourse.call(this,n);if(n===4&&lessonSelected())enter();return out}catch(error){if(n===4)exitMode();throw error}};
    if(typeof state.orig.openCourseHub==='function')window.openCourseHub=function(){exitMode();return state.orig.openCourseHub.apply(this,arguments)};
    if(typeof state.orig.logout==='function')window.logout=function(){exitMode();return state.orig.logout.apply(this,arguments)};
    ['enterAgriLesson2','enterDefenseLesson'].forEach(key=>{if(typeof window[key]==='function'){const old=window[key];window[key]=function(){exitMode();return old.apply(this,arguments)}}});
    window.showT1L2Page=function(id){if(!state.active&&!lessonSelected())return;if(!state.active)enter();const stage=String(id).match(/^t1l2-stage([1-4])$/);if(stage&&!canOpen(Number(stage[1])))return;showPage(id)};
    window.openT1L2Stage=function(n){if(!state.active&&!lessonSelected())return;if(!state.active)enter();openDossier(Number(n))};
    window.restoreT1L2=function(){restoreInputs();if(state.active){if(state.page==='t1l2-stage1')renderRecap();if(state.page==='t1l2-stage2')renderTimeline(state.year);if(state.page==='t1l2-stage3')renderMaterials(state.group);if(state.page==='t1l2-stage4'){renderInitialRecall();renderArchive()}refreshChrome()}};
    window.renderT1L2Progress=refreshChrome;
    window.renderT1L2Materials=()=>renderMaterials(state.group);
    window.selectT1L2Group=group=>{saveDraftFromDom();renderMaterials(group)};
    window.citeT1L2Figure=citeFigure;window.removeT1L2Citation=removeCitation;window.submitT1L2EvidenceCard=submitEvidence;window.submitT1L2Conclusion=submitReview;
    if(typeof state.orig.collectStudentRowsV49==='function'){
      const before=state.orig.collectStudentRowsV49;
      const collect=function(student){const rows=before(student),d=student.topic1Lesson2;if(!d)return rows;const f=d.fields||{},add=(step,task,answer,time)=>{if(answer!=null&&String(answer).trim())rows.push({student:student.name||'',course:COURSE,step,task,answer:typeof answer==='string'?answer:JSON.stringify(answer,null,2),time:time||student.updatedAt||''})};add('案卷一','延续格局',f.t1l2Continuity);add('案卷一','变化地区',f.t1l2ChangedAreas);add('案卷一','人口分布变化观察',f.t1l2InitialReason);reviewModel.comparisons(f).forEach(row=>add('案卷二',`${row.from}—${row.to}年地图变化`,row.answer));add('案卷二','旧版时空调查卡',{研究对象:f.t1l2InvestigationObject,空间范围:f.t1l2InvestigationScope,指标:f.t1l2InvestigationIndicator,年份:f.t1l2InvestigationYears,发现:f.t1l2CurrentFinding,尚不能回答:f.t1l2CannotShow});Object.entries(d.evidenceCards||{}).forEach(([g,c])=>add('案卷三',`${g}组证据研究`,c,c.updatedAt));add('案卷三','旧版同伴质询',d.peerReview,d.peerReview?.time);add('案卷三','AI建议处理',d.aiDecision,d.aiDecision?.time);add('案卷四','时空复核意见',d.reviewReport,d.archivedAt||d.reviewReport?.createdAt);return rows};collect.__tsb2V4=true;window.collectStudentRowsV49=collect;try{collectStudentRowsV49=collect}catch(_){ }
    }
    if(typeof state.orig.renderTeacher==='function')window.renderTeacher=function(){const out=state.orig.renderTeacher.apply(this,arguments);setTimeout(renderTeacherPanel,0);return out}
  }
  function renderTeacherPanel(){
    if(!isTeacher())return;const page=$('#page-teacher');if(!page)return;let panel=$('#tsb2TeacherPanel');if(!panel){panel=document.createElement('section');panel.id='tsb2TeacherPanel';panel.className='tsb-teacher-panel';page.prepend(panel)}const selected=$('#teacherCourseFilter')?.value||'';panel.classList.toggle('hidden',selected!==COURSE);$('#tsbTeacherPanel')?.classList.toggle('hidden',selected===COURSE);if(selected!==COURSE)return;
    let students=[];try{students=typeof getAllStudents==='function'?getAllStudents():[]}catch(_){ }
    const rows=students.filter(s=>s.topic1Lesson2).map(s=>{const d=s.topic1Lesson2,f=d.fields||{};return{name:s.name||'',d1:f.t1l2InitialReason||'—',d2:reviewModel.summary(reviewModel.comparisons(f).filter(row=>row.answer.trim()))||f.t1l2CurrentFinding||'—',cards:Object.keys(d.evidenceCards||{}).join('、')||'—',ai:d.aiDecision?.choice||`${d.aiHistory?.length||0}次校对`,final:d.archiveCompleted?'复核完成':'进行中',report:d.reviewReport}});
    panel.innerHTML=`<h3>CASE 002 · 第二课时时空复核进度</h3><p>查看四份案卷的关键产出；原有课程筛选、关卡控制、学生详情和导出继续保留。</p><div style="overflow:auto"><table class="tsb-teacher-table"><thead><tr><th>调查员</th><th>案卷一初判</th><th>逐十年地图观察</th><th>证据组</th><th>AI处理</th><th>归档</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.d1)}</td><td>${esc(r.d2)}</td><td>${esc(r.cards)}</td><td>${esc(r.ai)}</td><td>${esc(r.final)}</td></tr>`).join('')}</tbody></table></div>${rows.length?'<div class="tsb-teacher-details">'+rows.map(r=>`<details><summary>${esc(r.name)} · ${esc(r.final)}</summary><p>${r.report?esc(reportText(r.report)):'尚未生成复核意见'}</p></details>`).join('')+'</div>':'<p>暂时没有学生进入第二课时。</p>'}`
  }

  function init(){
    if(state.mounted)return;state.mounted=true;
    try{captureMaps();mountPages();mountChrome();bindEvents();wrapLegacy();installFigureViewports();renderPapers();restoreInputs();state.group=lessonData().selectedGroup||'A';renderMaterials(state.group);renderRecap();renderTimeline(lessonData().timelineSeen.at(-1)||1990);renderArchive();refreshChrome();document.documentElement.classList.add('tsb2-v4-ready')}
    catch(error){console.error('CASE 002 增强层启动失败',error);document.documentElement.classList.add('tsb2-v4-failed')}
  }
  window.Topic1Lesson2UI={init,enter,exit:exitMode,showPage,openDossier,refresh:refreshChrome,renderMaterials,renderArchive,version:'4.3.0'};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
