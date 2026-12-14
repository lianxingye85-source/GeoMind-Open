/* GeoMind · 地理时空调查局 v3.2
 * 独立增强层：不清空旧记录，不复制接口密钥，不替换其余课时实现。
 */
(function(){
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const INLINE_ASSETS=Object.freeze({"archive_stamp_completed.svg":"/assets/2c6a865db90d04ebca6e.svg","archive_stamp_urgent.svg":"/assets/cfbf5487a8efe22380d0.svg","avatar_assistant_female.webp":"/assets/7a12212767ddde417597.webp","avatar_assistant_male.webp":"/assets/6f0c54be01bceb574341.webp","compass_mark.svg":"/assets/68f6ff8d9bafa9507fa6.svg","hu_huanyong_1926_cutout.png":"/assets/0acf0f2977384472c392.png","hu_huanyong_1926_original.jpg":"/assets/0c9b3b522a47787351fb.jpg","evidence_transport_1935.jpg":"/assets/51fec7c3710ca33a3289.jpg","evidence_terrain_reference.jpg":"/assets/30c6733e86e1900efc75.jpg","evidence_rainfall_reference.jpg":"/assets/3ea8e51fbfbd0620f3a3.jpg"});
  function asset(name){return INLINE_ASSETS[name]||''}
  const RECORD_PREFIX='geomindStudentV3:';
  const DIRECTIONS=window.TimeSpaceFinale.DIRECTIONS;
  const normalizeChoice=window.TimeSpaceFinale.normalizeChoice;
  const state={active:false,stage:0,drawer:'',choice:'',evidenceType:'population',drawTool:'pen',drawings:[],finalDrawings:[],drawing:null,drawingTarget:'main',view:{scale:1,x:0,y:0},navHomes:[],aiHome:null,groupHome:null,orig:{},mounted:false};

  function notify(msg){if(typeof window.toast==='function')window.toast(msg);else console.info('[地理时空调查局]',msg)}
  function isTeacher(){try{if(typeof currentRole!=='undefined')return currentRole==='teacher'}catch(_){}return ($('#roleText')?.textContent||'').includes('教师')}
  function username(){return ($('#displayName')?.textContent||$('#username')?.value||'').trim()}
  function record(){
    try{
      if(typeof currentUser!=='undefined'&&!currentUser)return {fields:{},completed:[],xp:0,chatCount:0};
      if(typeof currentUser!=='undefined'&&currentUser&&typeof data!=='undefined'&&data&&data.fields)return data;
    }catch(_){ }
    const direct=username();
    if(direct&&direct!=='教师'){
      try{const d=JSON.parse(GeoMindLocal.getItem(RECORD_PREFIX+direct)||'null');if(d&&d.fields)return d}catch(_){ }
    }
    return {fields:{},completed:[],xp:0,chatCount:0};
  }
  function field(k,fallback=''){const v=record()?.fields?.[k];return v===undefined||v===null?fallback:v}
  function jsonField(k,fallback){try{const v=field(k,'');return v?JSON.parse(v):fallback}catch(_){return fallback}}
  function saveValue(k,v){
    try{if(typeof currentUser!=='undefined'&&!currentUser)return}catch(_){}if(isTeacher())return;
    const out=typeof v==='string'?v:JSON.stringify(v);
    if(['tsbInitialChoice','tsbFinalChoice','tsbMigrationDirection','tsbGroupDirection'].includes(k)){const old=field(k,'');if(old&&old!==out&&!DIRECTIONS.includes(old)){const legacy=jsonField('tsbLegacyDirections',{});if(!Object.hasOwn(legacy,k)){legacy[k]=old;saveValue('tsbLegacyDirections',legacy)}}}
    if(typeof window.saveField==='function'&&!isTeacher()){try{window.saveField(k,out);return}catch(e){console.warn(e)}}
    const u=username();if(!u||u==='教师')return;
    try{const key=RECORD_PREFIX+u,d=JSON.parse(GeoMindLocal.getItem(key)||'{}');d.fields=d.fields||{};d.fields[k]=out;d.updatedAt=new Date().toISOString();GeoMindLocal.setItem(key,JSON.stringify(d))}catch(e){console.warn(e)}
  }
  function completed(){const d=record();return Array.isArray(d.completed)?d.completed:[]}
  function evidenceReviews(){return jsonField('tsbEvidenceReviews',jsonField('tsbEvidenceRecords',[]))}
  function evidence(){return evidenceReviews().filter(r=>r&&r.hasMap===true)}
  function avatarSrc(){return asset(field('tsbRoleGender','male')==='female'?'avatar_assistant_female.webp':'avatar_assistant_male.webp')}

  function decorateLogin(){
    const main=$('.ink-subtitle-main-v181'),note=$('.ink-subtitle-note-v181');
    if(main)main.textContent='地理时空调查局';
    if(note)note.textContent='一台电脑，就是你的时空调查终端';
    const brand=$('.geomind-brand strong');if(brand)brand.textContent='地理时空调查局';
    const brandSmall=$('.geomind-brand small');if(brandSmall)brandSmall.textContent='GeoMind · 时空调查终端';
    const intro=$('.course-intro-v46');if(intro)intro.innerHTML='<span class="tsb-intro-file">调查员招募令 · CASE FILE</span><p>欢迎加入地理时空调查局。每周，一份来自历史或现实的待解档案将在计算机教室开启：何种未知力量推动人群奔赴远方？狂暴水势沿着哪些隐秘轨迹蔓延？土地之下潜藏着怎样的种植密码？你将搜集线索、操作图表，与专属AI助手并肩调查。它会回应你的独特问题，帮你发现联系、检验猜想。</p><p>档案已经送达，线索正在展开——即刻开启属于你的地理时空探秘之旅！</p>';
    const card=$('.login-card-v46');if(card){
      const h=card.querySelector('h2');if(h)h.textContent='调查员档案登记';
      const hint=card.querySelector('.hint');if(hint)hint.textContent='输入调查员账号，调取你的个人案卷';
      const primary=card.querySelector('.primary-btn');if(primary)primary.textContent='调取我的案卷';
      const secondary=card.querySelector('.secondary-btn');if(secondary)secondary.textContent='建立调查员档案';
      const demo=card.querySelector('.demo');if(demo)demo.textContent='首次报到请先建立档案；线索、判断与作品会按账号归档。';
      const teacher=card.querySelector('.teacher-entry');if(teacher)teacher.textContent='进入总署调度台';
    }
    const hero=$('.login-hero-v46');if(hero&&!$('.tsb-login-kit',hero))hero.insertAdjacentHTML('beforeend','<div class="tsb-login-kit" aria-hidden="true"><i class="tsb-prop-magnifier"></i><i class="tsb-prop-thread"></i><span class="tsb-prop-tag">CASE 001<br>待启封</span><span class="tsb-prop-coordinate">32°03′N<br>118°47′E</span></div>');
    const qlabel=$('.quote-label');if(qlabel)qlabel.textContent='调查局馆藏摘记';
  }

  function decorateHub(){
    const hub=$('#courseHub');if(!hub)return;
    const brand=$('.course-hub-brand',hub);if(brand)brand.innerHTML='<span class="logo">⌖</span><span>地理时空调查局 · 案卷库</span>';
    const title=$('.course-hub-title b',hub);if(title)title.textContent='选择一份案卷，进入问题发生的现场';
    if(!$('#tsbCaseIntro')){
      const intro=document.createElement('div');intro.id='tsbCaseIntro';intro.className='tsb-case-intro';
      intro.innerHTML='<div><div class="tsb-kicker">TIME–SPACE CASE ARCHIVE</div><h1>案卷库</h1><p>历史案卷负责追问“当时该怎么办”，现代追踪负责调查“今天发生了什么”。每份结论都要经得起地图、资料和同伴的复核。</p></div><div class="tsb-paper-label">● 调查终端在线　● 记录自动归档</div>';
      hub.insertBefore(intro,hub.children[1]||null);
    }
    const scenes=$$('.course-scene',hub);
    scenes.forEach((s,i)=>{s.dataset.tsbCase='CASE '+String(i+1).padStart(2,'0');s.dataset.tsbIndex=String(i+1)});
    if(!$('.tsb-topic-divider',hub)){
      const topics=[['专题一 · 人口与发展','历史案卷＋现代追踪'],['专题二 · 农业与区域','历史案卷＋现代追踪'],['专题三 · 淮河与流域','历史案卷＋现代追踪'],['专题四 · 海洋与通道','地理调查＋现代诊断']];
      topics.forEach((t,i)=>{const first=scenes[i*2];if(!first)return;const d=document.createElement('div');d.className='tsb-topic-divider';d.innerHTML=`<div><b>${t[0]}</b><span>${t[1]}</span></div>`;hub.insertBefore(d,first)});
    }
    const intro=$('#tsbCaseIntro');if(intro&&!$('#tsbHubStats'))intro.insertAdjacentHTML('beforeend','<div class="tsb-hub-stats" id="tsbHubStats"><span>当前调查员 <b id="tsbHubUser">—</b></span><span>已归档 <b id="tsbHubArchived">0</b></span><span>调查经验 <b id="tsbHubXp">0</b></span></div>');
    if(scenes[0]){
      $('.course-number',scenes[0]).textContent='专题一 · 历史案卷 · 已开放';
      $('.course-name',scenes[0]).textContent='内迁何处？四地抉择';
      $('.course-desc',scenes[0]).textContent='一封来自1934年的加急电报正在等待签收。西北、西南、中部、两广，哪个方向更能接住迁来的人与产业？启封后，调查局会根据你的选择送来下一页。';
      const tags=$('.course-tags',scenes[0]);if(tags)tags.innerHTML='<span>历史现场</span><span>地图研究</span><span>决策复电</span>';
      const btn=$('.course-enter',scenes[0]);if(btn)btn.textContent='启封档案001 →';
    }
    if(scenes[1]){
      $('.course-number',scenes[1]).textContent='专题一 · 现代追踪 · 已开放';
      $('.course-name',scenes[1]).textContent='那条线，今天还在吗？';
      $('.course-desc',scenes[1]).textContent='旧案卷收起，数字地图亮起。追踪今天的人口流动，检查胡焕庸线的稳定、变化与结论边界。';
      const btn=$('.course-enter',scenes[1]);if(btn)btn.textContent='切换至现代追踪 →';
    }
  }

  function pageShell(id,html,classes=''){
    const page=$('#page-'+id);if(!page||$('.tsb-page',page))return;
    const node=document.createElement('div');node.className='tsb-page '+classes;node.innerHTML=html;page.replaceChildren(node);page.dataset.tsbLegacyCleared='true';
  }

  function preserveLegacyDependencies(){
    let repo=$('#tsbLegacyRepository');
    if(!repo){repo=document.createElement('div');repo.id='tsbLegacyRepository';repo.hidden=true;repo.setAttribute('aria-hidden','true');document.body.appendChild(repo)}
    [
      '#stage1EvidenceSection',
      '.historical-map-card[data-stage1-map="0"]',
      '.stage3-group-room',
      '#originalQ2',
      '#originalPaperFrame','#termPaperFrame','#conclusionPaperFrame',
      '#xp','#xpbar','#doneCount','#chatCount','#xpTaskGrid'
    ].forEach(selector=>{const node=$(selector);if(node&&!repo.contains(node))repo.appendChild(node)});
  }

  function mountPages(){
    preserveLegacyDependencies();
    pageShell('home',`
      <section class="tsb-sheet">
        <div class="tsb-kicker" style="color:#8f4437">CASE 001 · 绝密案卷</div>
        <div class="tsb-brief">
          <div><h1>内迁何处？四地抉择</h1><p class="tsb-lead">1934年，民族危机不断加深。一封加急电报落在桌上：如果人口、学校与工厂必须寻找更安全的落脚点，方向该往哪里？今天，你以胡焕庸先生研究助手的身份接案。</p>
            <div class="tsb-dossier-meta"><div><b>时间坐标</b>1934年 · 南京</div><div><b>任务代号</b>内迁方向研判</div><div><b>你的身份</b>地理调查员</div></div>
            <div class="tsb-case-note"><b>案卷注记</b><span>故事从1934年展开；1935年人口研究是后续线索。请结合图例和成图年代比较各地条件。</span></div>
          </div>
          <aside class="tsb-panel"><div class="tsb-kicker">调查员仪表</div><div class="tsb-stat-board"><div class="tsb-stat"><span>案卷经验</span><strong id="tsbXp">0</strong></div><div class="tsb-stat"><span>已结任务</span><strong id="tsbDone">0/4</strong></div><div class="tsb-stat"><span>有效证据</span><strong id="tsbEvidenceCount">0</strong></div></div><button class="tsb-btn" data-tsb-action="start" style="width:100%;margin-top:15px">接收加急电报 →</button><button class="tsb-btn secondary" data-tsb-action="change-role" style="width:100%;margin-top:9px">查看 / 更换角色</button></aside>
        </div>
        <div class="tsb-case-prologue"><span class="tsb-folder-tab">加急 · 未阅</span><div><b>桌面上只留下三件东西：</b><p>一封电报、一支红铅笔、一只封着资料的牛皮纸袋。先写下你的直觉，新的线索才会继续出现。你随时可以推翻刚才的判断，案卷会记住每一次改变。</p></div><div class="tsb-sealed-clue" aria-hidden="true"><i></i><i></i><i></i><span>线索待启封</span></div></div>
      </section>`, 'tsb-scene-home');

    pageShell('stage1',`
      <section class="tsb-sheet">
        <img loading="lazy" decoding="async" src="${asset('archive_stamp_urgent.svg')}" alt="加急印章" style="position:absolute;right:25px;top:23px;width:135px;opacity:.68">
        <div class="tsb-kicker" style="color:#8f4437">任务一 · 加急电报</div><h1 style="font-size:clamp(34px,5vw,58px)">方向必须尽快决定</h1>
        <div class="tsb-comic"><img loading="lazy" decoding="async" class="tsb-comic-avatar" data-tsb-avatar src="${asset('avatar_assistant_male.webp')}" alt="调查员档案头像"><div class="tsb-bubble"><b>值班记录</b>电报只给了问题，没有附答案。请先留下你的第一反应，调查结束后我们会把它和最终复电放在一起比较。</div></div>
        <div class="tsb-callout" style="background:#704036;color:#fff0cb"><b>电报摘要：</b>沿海与东部地区风险上升，人口、学校、工厂与技术力量若需向内地转移，西北地区、西南地区、中部地区、两广地区，四个方向的主张同时送到了桌上。请先作出判断，后续资料将由调查局陆续送达。</div>
        <h2>你的第一判断</h2><div class="tsb-choice-grid" id="tsbInitialChoices">
          <button class="tsb-choice" data-tsb-choice="西北地区"><b>西北地区</b>地域辽阔，补给与产业配套跟得上吗？</button>
          <button class="tsb-choice" data-tsb-choice="西南地区"><b>西南地区</b>山地与盆地相间，承接条件和运输代价如何？</button>
          <button class="tsb-choice" data-tsb-choice="中部地区"><b>中部地区</b>工业与水陆交通有基础，安全风险怎样权衡？</button>
          <button class="tsb-choice" data-tsb-choice="两广地区"><b>两广地区</b>港口商贸可供借力，海上风险需要怎样应对？</button>
        </div>
        <div class="tsb-grid"><div class="tsb-field"><label for="tsbInitialReason">你为什么这样选？</label><textarea id="tsbInitialReason" data-tsb-save="tsbInitialReason" placeholder="写下目前能说出的理由，也可以承认只是猜测……"></textarea></div><div class="tsb-field"><label for="tsbInitialMissingEvidence">你最想先看到哪类证据？</label><textarea id="tsbInitialMissingEvidence" data-tsb-save="tsbInitialMissingEvidence" placeholder="哪份资料能帮你验证这次选择？"></textarea></div></div>
        <div class="tsb-stage-submit"><div class="tsb-save-state" id="tsbInitialStatus" role="status">第一判断尚未封存</div><button class="tsb-btn" data-tsb-action="finish-stage1">封存第一判断，接受委托 →</button></div>
      </section>`, 'tsb-scene-telegram');

    pageShell('stage2',`
      <section style="width:min(1380px,100%);margin:0 auto">
        <div class="tsb-grid" style="align-items:start">
          <div class="tsb-panel tsb-hu-commission"><div class="tsb-kicker">任务二 · 胡先生的委托</div><h2>先别急着选方向，看看人口到底怎样分布</h2>
            <div class="tsb-hu-scene"><figure class="tsb-hu-portrait"><img loading="lazy" decoding="async" src="${asset('hu_huanyong_1926_cutout.png')}" alt="胡焕庸1926年照片"><figcaption>胡焕庸 · 1926年</figcaption></figure><div class="tsb-dialogue-stack"><div class="tsb-bubble"><b>胡先生</b>我先汇集各县人口资料，再把数字一笔一笔放回地图：分布图用一个点代表两万人，密度图按人口疏密分成八级。点逐渐聚成片，原本藏在表格里的空间规律才显出来。现在请沿着这种方法，先看清人口哪里密、哪里疏，再寻找疏密突然变化的位置。</div><div class="tsb-bubble tsb-bubble-task"><b>研究委托</b>请画出你看到的分界。线可以重画，判断可以改变，每次改变都要留下理由。</div></div></div>
            <div class="tsb-field"><label for="tsbMapObservation">你先看见了什么？</label><textarea id="tsbMapObservation" data-tsb-save="tsbMapObservation" placeholder="描述人口点的疏密、连续或突变；尽量写出方位。"></textarea></div>
          </div>
          <div class="tsb-panel"><div class="tsb-kicker">地图工具许可</div><div class="tsb-mission-list"><div class="tsb-mission"><span>1</span><div><b>观察</b><br><small>缩放、平移，寻找密度变化</small></div></div><div class="tsb-mission"><span>2</span><div><b>圈画</b><br><small>用画笔或圈选留下判断</small></div></div><div class="tsb-mission"><span>3</span><div><b>保存</b><br><small>保存后打开跨时段参考图</small></div></div></div></div>
        </div>
        <div class="tsb-panel paper" style="margin-top:18px"><div class="tsb-map-lab"><div><div class="tsb-map-tools"><button class="tsb-btn secondary" data-tsb-action="tool-pen">✎ 画线</button><button class="tsb-btn secondary" data-tsb-action="tool-circle">◯ 圈选</button><button class="tsb-btn secondary" data-tsb-action="undo">撤销</button><button class="tsb-btn secondary" data-tsb-action="clear-map">清空</button><button class="tsb-btn secondary" data-tsb-action="zoom-in">＋</button><button class="tsb-btn secondary" data-tsb-action="zoom-out">－</button><button class="tsb-btn secondary" data-tsb-action="pan-left">←</button><button class="tsb-btn secondary" data-tsb-action="pan-right">→</button><button class="tsb-btn secondary" data-tsb-action="reset-view">复位</button></div><div class="tsb-map-wrap" id="tsbMapWrap"><div class="tsb-map-transform" id="tsbMapTransform"><img loading="lazy" decoding="async" id="tsbBaseMap" alt="胡焕庸中国人口分布点图"><canvas id="tsbMapCanvas" aria-label="人口地图圈画画布"></canvas></div></div><div class="tsb-source"><b>资料身份：</b><span id="tsbMapSource">正在读取人口分布图……</span></div></div><aside class="tsb-map-note"><h3>绘线备忘</h3><div class="tsb-field"><label for="tsbMapReason">为什么画在这里？</label><textarea id="tsbMapReason" data-tsb-save="tsbMapReason" placeholder="我主要依据……；最犹豫的位置是……"></textarea></div><button class="tsb-btn" data-tsb-action="save-map">保存圈画并打开新线索</button><div class="tsb-callout" id="tsbMapSaveState">尚未保存。所有线条都可重画。</div></aside></div>
          <div class="tsb-reveal" id="tsbReveal"><h2>1935年的新发现</h2><p>拖动滑块比较你的圈画与胡焕庸的人口分布图。先找相似处，再找偏差；偏差常常能指出你忽略了什么。</p><div class="tsb-compare"><img loading="lazy" decoding="async" id="tsbCompareBase" alt="中国人口分布点图"><img loading="lazy" decoding="async" class="tsb-reveal-layer" id="tsbLineReference" alt="胡焕庸线参考图"></div><input id="tsbRevealSlider" type="range" min="0" max="100" value="50" style="width:100%;margin:12px 0"><div class="tsb-field"><label for="tsbLineReflection">新发现怎样改变了你的想法？</label><textarea id="tsbLineReflection" data-tsb-save="tsbLineReflection" placeholder="我原先以为……；对照后发现……；下一步需要……"></textarea></div><div style="display:flex;justify-content:flex-end"><button class="tsb-btn" data-tsb-action="finish-stage2">带着新问题进入深度研究 →</button></div></div>
        </div>
      </section>`, 'tsb-scene-study');

    pageShell('stage3',`
      <section style="width:min(1500px,100%);margin:0 auto"><div class="tsb-panel tsb-hearing-header"><div class="tsb-kicker">任务三 · 深度研究</div><h2>让地图证据逐一出庭</h2><p>先审查人口图，再打开其余资料。每份记录都要分清“看见了什么”“怎样解释”和“还有哪里拿不准”。</p><div class="tsb-evidence-tabs" id="tsbEvidenceTabs"></div></div>
        <div class="tsb-evidence-workspace" style="margin-top:18px"><div class="tsb-panel paper tsb-map-evidence-panel"><div class="tsb-evidence-view" id="tsbEvidenceView"></div><div class="tsb-evidence-caption" id="tsbEvidenceSource"></div></div><aside class="tsb-panel tsb-evidence-form"><div class="tsb-kicker" id="tsbEvidenceKicker">证据 1/4</div><h3 id="tsbEvidenceTitle">人口图</h3><div class="tsb-field"><label for="tsbEvidenceObservation">地图上最明显的现象</label><textarea id="tsbEvidenceObservation" placeholder="用方位与疏密变化描述……"></textarea></div><div class="tsb-field"><label for="tsbEvidenceInference">它让哪种判断更有力量？</label><textarea id="tsbEvidenceInference" placeholder="这份线索更支持……，因为……"></textarea></div><div class="tsb-field"><label for="tsbEvidenceLean">证据倾向</label><select id="tsbEvidenceLean"><option value="">请选择</option><option>更支持西北地区</option><option>更支持西南地区</option><option>更支持中部地区</option><option>更支持两广地区</option></select></div><button class="tsb-btn" data-tsb-action="record-evidence">收入证据篮，开启后续资料</button></aside></div>
        <div class="tsb-grid tsb-hearing-grid" style="margin-top:18px"><div class="tsb-panel tsb-comparison-board"><div class="tsb-board-label">方向研判板</div><h3>四地区对照板</h3><table class="tsb-compare-table"><tr><th>方向</th><th>目前优势</th><th>目前风险</th></tr><tr><th>西北地区</th><td><textarea data-tsb-save="tsbNorthwestPros" id="tsbNorthwestPros" placeholder="结合证据填写"></textarea></td><td><textarea data-tsb-save="tsbNorthwestRisks" id="tsbNorthwestRisks" placeholder="结合证据填写"></textarea></td></tr><tr><th>西南地区</th><td><textarea data-tsb-save="tsbSouthwestPros" id="tsbSouthwestPros" placeholder="结合证据填写"></textarea></td><td><textarea data-tsb-save="tsbSouthwestRisks" id="tsbSouthwestRisks" placeholder="结合证据填写"></textarea></td></tr><tr><th>中部地区</th><td><textarea data-tsb-save="tsbCentralPros" id="tsbCentralPros" placeholder="结合证据填写"></textarea></td><td><textarea data-tsb-save="tsbCentralRisks" id="tsbCentralRisks" placeholder="结合证据填写"></textarea></td></tr><tr><th>两广地区</th><td><textarea data-tsb-save="tsbLiangguangPros" id="tsbLiangguangPros" placeholder="结合证据填写"></textarea></td><td><textarea data-tsb-save="tsbLiangguangRisks" id="tsbLiangguangRisks" placeholder="结合证据填写"></textarea></td></tr></table><div class="tsb-callout" id="tsbAiGateNote">两份可靠证据进入案卷后，案卷调查助手接入研究。</div></div><div class="tsb-panel tsb-hearing-hall"><div class="tsb-board-label">GROUP HEARING</div><h3>研究大厅</h3><p>输入相同小组码，即可与同伴进入同一研究席。</p><div id="tsbGroupHost"><div class="tsb-callout">研究席正在准备……</div></div></div></div>
        <div class="tsb-panel" style="margin-top:18px"><h3>已收入的证据</h3><div class="tsb-evidence-list" id="tsbStageEvidenceList"></div><div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="tsb-btn" data-tsb-action="finish-stage3">结束研究，起草复电 →</button></div></div>
      </section>`, 'tsb-scene-evidence');

    pageShell('stage4',`
      <section class="tsb-sheet"><div class="tsb-kicker" style="color:#8f4437">任务四 · 发出复电</div><h1 style="font-size:clamp(35px,5vw,58px)">把决定写进案卷</h1><p class="tsb-lead">你可以坚持第一判断，也可以彻底改变方向。调查局会检查证据链是否完整：结论、证据、风险、修改过程和不确定性都要留下。</p>
        <div class="tsb-grid"><div><h2>最终建议</h2><div class="tsb-choice-grid" id="tsbFinalChoices" style="grid-template-columns:1fr 1fr">${DIRECTIONS.map(x=>`<button class="tsb-choice" data-tsb-final="${x}"><b>${x}</b></button>`).join('')}</div><div class="tsb-field"><label for="tsbFinalRecommendation">你的迁移建议</label><textarea id="tsbFinalRecommendation" data-tsb-save="tsbFinalRecommendation" placeholder="明确对象、方向、条件与先后顺序……"></textarea></div><div class="tsb-field"><label for="tsbRevisionReason">与最初想法相比，有什么不同？原因是什么？</label><textarea id="tsbRevisionReason" data-tsb-save="tsbRevisionReason" placeholder="最初我建议……；现在我建议……；保持或改变的原因是……"></textarea></div></div>
          <aside><h2>复电附件</h2><p><b>至少勾选 3 类不同证据：</b></p><div id="tsbFinalEvidenceChecks" class="tsb-mission-list"></div><p><b>至少标记 2 项风险：</b></p><div class="tsb-risk-grid" id="tsbRiskChecks"><label class="tsb-risk"><input type="checkbox" value="水资源与气候约束"> 水资源与气候约束</label><label class="tsb-risk"><input type="checkbox" value="山地交通与运输成本"> 山地交通与运输成本</label><label class="tsb-risk"><input type="checkbox" value="人口与公共服务承载"> 人口与公共服务承载</label><label class="tsb-risk"><input type="checkbox" value="产业配套与能源条件"> 产业配套与能源条件</label><label class="tsb-risk"><input type="checkbox" value="数据年份和统计口径"> 数据年份和统计口径</label><label class="tsb-risk"><input type="checkbox" value="局势变化带来的不确定性"> 局势变化带来的不确定性</label></div><div class="tsb-callout" id="tsbFinalCheckState" style="margin-top:14px">复电尚未达到归档条件。</div><button class="tsb-btn" data-tsb-action="archive" style="width:100%;margin-top:12px">署名并发出复电</button></aside></div>
        <div id="tsbArchiveHost"></div>
      </section>`, 'tsb-scene-reply');
  }

  function enhancePages(){
    document.title='地理时空调查局｜GeoMind AI';
    const sideBrand=$('.side-brand span');if(sideBrand)sideBrand.textContent='地理时空调查局';
    $$('.footer,.site-footer').forEach(el=>{if(/GeoMind/i.test(el.textContent||''))el.textContent=(el.textContent||'').replace(/GeoMind AI/g,'地理时空调查局')});

    const missing=$('#tsbInitialMissingEvidence');
    if(missing){missing.id='tsbInitialMissingEvidence';missing.dataset.tsbSave='tsbInitialMissingEvidence';const label=missing.closest('.tsb-field')?.querySelector('label');if(label)label.htmlFor=missing.id}

    const observation=$('#tsbMapObservation');
    if(observation){
      observation.id='tsbPopulationObservation';observation.dataset.tsbSave='tsbPopulationObservation';
      const label=observation.closest('.tsb-field')?.querySelector('label');if(label){label.htmlFor=observation.id;label.textContent='这张图上最先吸引你的现象是什么？'}
      observation.closest('.tsb-field')?.insertAdjacentHTML('afterend',`<div class="tsb-grid"><div class="tsb-field"><label for="tsbPopulationDenseArea">人口主要密集在哪里？</label><textarea id="tsbPopulationDenseArea" data-tsb-save="tsbPopulationDenseArea" placeholder="用方位和区域描述……"></textarea></div><div class="tsb-field"><label for="tsbPopulationSparseArea">人口主要稀疏在哪里？</label><textarea id="tsbPopulationSparseArea" data-tsb-save="tsbPopulationSparseArea" placeholder="用方位和区域描述……"></textarea></div></div>`);
    }
    const reason=$('#tsbMapReason');
    if(reason){
      reason.id='tsbPopulationBoundaryReason';reason.dataset.tsbSave='tsbPopulationBoundaryReason';const label=reason.closest('.tsb-field')?.querySelector('label');if(label){label.htmlFor=reason.id;label.textContent='请你在右图中画出一条人口分界线，并说明为什么这样画'}
      reason.closest('.tsb-field')?.insertAdjacentHTML('afterend',`<div class="tsb-field"><label for="tsbPopulationLimitation">这张图可以支持什么，又不能证明什么？</label><textarea id="tsbPopulationLimitation" data-tsb-save="tsbPopulationLimitation" placeholder="它能支持……；但仅凭这张图还不能证明……"></textarea></div>`);
    }
    const firstStage2Grid=$('#page-stage2 .tsb-page section>.tsb-grid');
    if(firstStage2Grid&&!$('#tsbStudentQuestion'))firstStage2Grid.insertAdjacentHTML('afterend',`<div class="tsb-comic" id="tsbStudentQuestion" style="width:min(760px,92vw);margin:16px 0"><img loading="lazy" decoding="async" class="tsb-comic-avatar" data-tsb-avatar src="${avatarSrc()}" alt="当前调查员头像"><div class="tsb-bubble"><b>调查员</b>人口分布会影响迁移方向吗？我先把“人住在哪里”和“哪里适合承接”分开调查。</div></div>`);
    const compare=$('#tsbReveal .tsb-compare');
    if(compare){compare.className='tsb-grid tsb-year-compare';compare.innerHTML='<figure><img loading="lazy" decoding="async" id="tsbCompareBase" alt="胡焕庸中国人口分布图（1935年研究）"><figcaption><b>胡焕庸中国人口分布图（1935年研究）</b><br>观察人口密集区与稀疏区的位置。</figcaption></figure><figure><img loading="lazy" decoding="async" id="tsbLineReference" alt="2020年中国人口分布图"><figcaption><b>2020年中国人口分布图</b><br>比较人口疏密的整体格局与空间位置。</figcaption></figure>'}
    const revealTitle=$('#tsbReveal h2');if(revealTitle)revealTitle.textContent='图件送达：比较两张人口分布图';
    const revealText=$('#tsbReveal p');if(revealText)revealText.innerHTML='胡焕庸线把中国人口“东南密、西北疏”的宏观格局一下子显影出来。沿着它继续追查，你还需要把人口、地形、气候、交通与发展条件放到同一张调查桌上。';
    $('#tsbRevealSlider')?.remove();
    const toolbar=$('#page-stage2 .tsb-map-tools');
    if(toolbar&&!$('[data-tsb-action="tool-arrow"]',toolbar))toolbar.insertAdjacentHTML('beforeend','<button class="tsb-btn secondary" data-tsb-action="tool-arrow">➜ 箭头</button><button class="tsb-btn secondary" data-tsb-action="tool-text">T 标注</button><button class="tsb-btn secondary" data-tsb-action="tool-pan">✥ 拖动</button>');

    const lean=$('#tsbEvidenceLean');if(lean&&!$('#tsbEvidenceLimitation'))lean.closest('.tsb-field')?.insertAdjacentHTML('afterend','<div class="tsb-field"><label for="tsbEvidenceLimitation">这条证据有什么局限？</label><textarea id="tsbEvidenceLimitation" placeholder="年份、范围、图例、精度或资料缺失会怎样影响判断？"></textarea></div>');
    const groupHost=$('#tsbGroupHost');if(groupHost&&!$('#tsbGroupPosition'))groupHost.insertAdjacentHTML('afterend',`<div class="tsb-grid" style="margin-top:14px"><div class="tsb-field"><label for="tsbGroupPosition">本组目前倾向</label><textarea id="tsbGroupPosition" data-tsb-save="tsbGroupPosition"></textarea></div><div class="tsb-field"><label for="tsbStrongestEvidence">最强支持证据</label><textarea id="tsbStrongestEvidence" data-tsb-save="tsbStrongestEvidence"></textarea></div><div class="tsb-field"><label for="tsbCounterEvidence">最需要面对的反证</label><textarea id="tsbCounterEvidence" data-tsb-save="tsbCounterEvidence"></textarea></div><div class="tsb-field"><label for="tsbUnresolvedQuestion">仍然缺少的信息</label><textarea id="tsbUnresolvedQuestion" data-tsb-save="tsbUnresolvedQuestion"></textarea></div></div>`);

    const revision=$('#tsbRevisionReason');if(revision){revision.id='tsbRevisionReason';revision.dataset.tsbSave='tsbRevisionReason';const l=revision.closest('.tsb-field')?.querySelector('label');if(l)l.htmlFor=revision.id}
    const uncertainty=$('#tsbFinalUncertainty');if(uncertainty){uncertainty.id='tsbFinalUncertainty';uncertainty.dataset.tsbSave='tsbFinalUncertainty';const l=uncertainty.closest('.tsb-field')?.querySelector('label');if(l)l.htmlFor=uncertainty.id}
    const archiveHost=$('#tsbArchiveHost');if(archiveHost&&!$('#tsbFinalMapCanvas'))archiveHost.insertAdjacentHTML('beforebegin',`<section class="tsb-panel paper" style="margin-top:18px"><h2>最终地图表达</h2><p>在同一张中国人口底图上补画建议优先承接的区域、谨慎承接区域或方向箭头。此处表达决策思路，不要求精确迁移路线。</p><div class="tsb-map-tools"><button class="tsb-btn secondary" data-tsb-action="tool-pen">✎ 画线</button><button class="tsb-btn secondary" data-tsb-action="tool-circle">◯ 圈选</button><button class="tsb-btn secondary" data-tsb-action="tool-arrow">➜ 箭头</button><button class="tsb-btn secondary" data-tsb-action="tool-text">T 标注</button><button class="tsb-btn secondary" data-tsb-action="undo">撤销</button><button class="tsb-btn secondary" data-tsb-action="clear-map">清空</button></div><div class="tsb-map-wrap" style="min-height:330px"><div class="tsb-map-transform"><img loading="lazy" decoding="async" id="tsbFinalBaseMap" alt="最终建议地图底图"><canvas id="tsbFinalMapCanvas" aria-label="最终迁移建议地图画布"></canvas></div></div><button class="tsb-btn" data-tsb-action="save-final-map" style="margin-top:12px">保存最终地图</button><span class="tsb-source" id="tsbFinalMapStatus" style="margin-left:10px">等待保存</span></section>`);
  }

  function applyLessonRevision(){
    // Move existing controls so IDs, drawings and legacy records remain attached.
    const page=$('#page-stage2 .tsb-page>section'),top=$(':scope>.tsb-grid',page),commission=$('.tsb-hu-commission',page),lab=$('.tsb-map-lab',page),paper=lab?.parentElement;
    if(top&&commission&&lab){
      const mapColumn=lab.firstElementChild,notes=$('.tsb-map-note',lab),portrait=$('.tsb-hu-portrait',commission),dialogue=$('.tsb-dialogue-stack .tsb-bubble',commission);
      const intro=document.createElement('header');intro.className='tsb-study-heading';intro.innerHTML='<div class="tsb-kicker">任务二 · 胡先生的委托</div><h1>先看看，人口怎样分布</h1>';page.prepend(intro);
      commission.querySelector(':scope>.tsb-kicker')?.remove();commission.querySelector(':scope>h2')?.remove();
      $('.tsb-bubble-task',commission)?.remove();
      const scene=$('.tsb-hu-scene',commission);if(portrait){$('img',portrait).src=asset('hu_huanyong_1926_original.jpg');portrait.classList.add('tsb-full-portrait')}
      notes?.querySelector('h3')?.remove();if(dialogue&&notes)notes.prepend(dialogue);if(portrait&&notes)notes.prepend(portrait);
      scene?.remove();top.lastElementChild?.remove();top.className='tsb-study-columns';
      const left=document.createElement('div');left.className='tsb-study-left';top.replaceChildren(left,mapColumn);left.append(notes,commission);mapColumn.classList.add('tsb-study-map');
      $('#tsbStudentQuestion')?.remove();const reveal=$('#tsbReveal');if(reveal){page.append(reveal);reveal.classList.add('tsb-panel','paper')}paper?.remove();
      const l=$('label[for="tsbPopulationLimitation"]');if(l)l.textContent='你画出的这条线支持你的迁移方向吗？为什么？';if($('#tsbPopulationLimitation'))$('#tsbPopulationLimitation').placeholder='联系你选择的方向，说明这条线提供了怎样的支持或疑问。';
    }
    const header=$('#page-stage3 .tsb-hearing-header p');if(header)header.textContent='人口、交通、地形、降水，想先看哪张就点哪张。记下图上最明显的现象，再带着方向建议进入小组讨论。';
    ['tsbEvidenceInference','tsbEvidenceLean','tsbEvidenceLimitation'].forEach(id=>$('#'+id)?.closest('.tsb-field')?.remove());
    const board=$('.tsb-comparison-board');if(board){board.className='tsb-panel tsb-direction-board';board.innerHTML='<div class="tsb-kicker">先亮出你的方案</div><h2>你建议向哪里迁移？</h2><div class="tsb-choice-grid">'+DIRECTIONS.map(x=>`<button class="tsb-choice" data-tsb-direction="${x}"><b>${x}</b></button>`).join('')+'</div><div class="tsb-field"><label for="tsbMigrationReason">你的建议理由</label><textarea id="tsbMigrationReason" data-tsb-save="tsbMigrationReason" placeholder="结合刚才的地图观察，说说你的理由。"></textarea></div>'}
    const hall=$('.tsb-hearing-hall');if(hall){const h=$('h3',hall),p=$(':scope>p',hall);if(h)h.textContent='交换建议，形成小组方向';if(p)p.textContent='每个人说出自己的方向建议和理由，再一起商量一个较统一的方案。';const extra=$('#tsbGroupPosition')?.closest('.tsb-grid');extra?.remove();hall.insertAdjacentHTML('beforeend','<div class="tsb-group-consensus"><div class="tsb-kicker">讨论后 · 每位成员分别记录</div><div class="tsb-field"><label for="tsbGroupDirection">我们小组最后选择的迁移方向</label><select id="tsbGroupDirection" data-tsb-save="tsbGroupDirection"><option value="">请选择</option><option>西北地区</option><option>西南地区</option><option>中部地区</option><option>两广地区</option></select></div><p class="tsb-source">从四个地区中形成一份当前方案。有不同意见时，保留各自证据，并把条件与风险写进理由。</p></div>')}
    const stage4=$('#page-stage4 .tsb-sheet'),attachment=$(':scope>.tsb-grid>aside',stage4);if(attachment){attachment.remove();$(':scope>.tsb-grid',stage4)?.classList.add('tsb-final-advice-only')}
    if(stage4){const lead=$('.tsb-lead',stage4);if(lead)lead.textContent='综合地图观察和小组讨论，写下最终建议，再用箭头表达迁移方向。';const finalPanel=$('#tsbFinalMapCanvas')?.closest('section');if(finalPanel){$('p',finalPanel).textContent='在同一张中国人口底图上补画迁移方向的箭头。';finalPanel.classList.add('tsb-final-map-panel');$('.tsb-map-wrap',finalPanel).insertAdjacentHTML('beforeend','<span class="tsb-origin-caption">虚线框：长三角迁出区域示意</span>');finalPanel.insertAdjacentHTML('afterend','<div class="tsb-final-submit"><span id="tsbFinalCheckState" class="tsb-source">保存地图后，即可署名归档。</span><button class="tsb-btn" data-tsb-action="archive">署名并发出复电 →</button></div>')}}
    const modal=document.createElement('div');modal.id='tsbEvidenceViewer';modal.className='tsb-map-viewer hidden';modal.setAttribute('role','dialog');modal.setAttribute('aria-label','地图高清查看');modal.innerHTML='<div class="tsb-map-viewer-head"><b id="tsbEvidenceViewerTitle"></b><span class="tsb-source">滚动查看 · 点击放大后可拖动滚动条</span><button class="tsb-btn" data-tsb-action="close-map-viewer">关闭 ×</button></div><div class="tsb-map-viewer-body"><img loading="lazy" decoding="async" id="tsbEvidenceViewerImage" alt="地图高清图"></div>';document.body.append(modal);
  }
  function mountChrome(){
    const platform=$('#platform');if(!platform||$('#tsbCommandbar'))return;
    const bar=document.createElement('header');bar.id='tsbCommandbar';bar.className='tsb-commandbar';bar.innerHTML=`<img loading="lazy" decoding="async" class="tsb-mark" src="${asset('compass_mark.svg')}" alt="调查局罗盘"><div class="tsb-title"><b>CASE 001 · 内迁何处？四地抉择</b><small>1934年中国人口与产业内迁的地理抉择</small></div><div class="tsb-status"><i></i><span id="tsbCommandStatus">1934 · 南京　｜　线索 <b id="tsbCommandClues">0</b></span></div><img loading="lazy" decoding="async" class="tsb-avatar" data-tsb-avatar src="${asset('avatar_assistant_male.webp')}" alt="调查员头像"><span id="tsbCommandUser" style="font-size:12px;color:#e2cca0"></span><button class="tsb-icon-button" data-tsb-action="open-task" title="任务清单">☷</button><button class="tsb-icon-button" data-tsb-action="open-evidence" title="证据篮">⌗</button><button class="tsb-btn ghost" data-tsb-action="hub">返回案卷库</button><button class="tsb-btn ghost" data-tsb-action="logout">退出</button>`;
    const axis=document.createElement('nav');axis.id='tsbBottomAxis';axis.className='tsb-bottom-axis';axis.setAttribute('aria-label','案卷任务进度');
    const rail=document.createElement('div');rail.className='tsb-drawer-rail';rail.innerHTML='<button class="tsb-drawer-tab" data-tsb-action="open-task">任务清单</button><button class="tsb-drawer-tab" data-tsb-action="open-evidence">证据篮</button><button class="tsb-drawer-tab" data-tsb-action="open-ai" id="tsbAiTab" aria-label="案卷调查助手">调查助手</button>';
    platform.append(bar,axis,rail);
    ['task','evidence','ai'].forEach(k=>{const d=document.createElement('aside');d.id='tsbDrawer-'+k;d.className='tsb-drawer';d.innerHTML=`<div class="tsb-drawer-head"><h2>${k==='task'?'任务清单':k==='evidence'?'证据篮':'案卷调查助手'}</h2><button class="tsb-drawer-close" data-tsb-action="close-drawer" aria-label="关闭">×</button></div><div id="tsbDrawerBody-${k}" style="margin-top:15px"></div>`;platform.appendChild(d)});
    $('#tsbDrawerBody-task').innerHTML='<div id="tsbTaskList"></div><div class="tsb-callout" style="margin-top:14px"><b>调查原则</b><br>每次判断都要留下理由；新证据出现后，欢迎修改答案。</div>';
    $('#tsbDrawerBody-evidence').innerHTML='<div class="tsb-source">这里收好你保存的地图观察，讨论和写建议时可以随时回来查阅。</div><div class="tsb-evidence-list" id="tsbDrawerEvidenceList"></div>';
    $('#tsbDrawerBody-ai').innerHTML='<div class="tsb-ai-welcome"><span>⌕</span><div><b>案卷调查助手已接入</b><p>你好，我是案卷调查助手。无论是课堂里的疑问，还是你突然想到的新问题，都可以尽情问我。我们可以一起读图、查证、比较想法，也可以聊聊你感兴趣的其他问题。</p></div></div><div id="tsbAIHost"><div class="tsb-callout">正在接入案卷对话……</div></div><div class="tsb-ai-verdicts"><button class="tsb-btn secondary" data-tsb-ai-verdict="采用">采用建议</button><button class="tsb-btn secondary" data-tsb-ai-verdict="修改后采用">修改后采用</button><button class="tsb-btn danger" data-tsb-ai-verdict="驳回">驳回建议</button></div><p class="tsb-ai-rule">带着好奇提问，也欢迎继续追问和核对。</p>';
    $('#tsbDrawerBody-ai').insertAdjacentHTML('beforeend','<div class="tsb-field"><label for="tsbAIVerdictReason">处理说明（驳回时必填）</label><textarea id="tsbAIVerdictReason" placeholder="我采用／修改／驳回这条建议，因为……"></textarea></div>');
  }

  function mountRoleModal(){
    if($('#tsbRoleModal'))return;
    const modal=document.createElement('div');modal.id='tsbRoleModal';modal.className='tsb-role-modal hidden';modal.innerHTML=`<section class="tsb-role-card"><div class="tsb-kicker" style="color:#8d4135">INVESTIGATOR REGISTRATION</div><h1>建立你的调查员档案</h1><p>你将以胡焕庸研究助手的身份进入1934年的历史现场。选择一个档案形象，带上地图工具出发。</p><div class="tsb-role-options"><button class="tsb-role-option" data-tsb-role="male"><img loading="lazy" decoding="async" src="${asset('avatar_assistant_male.webp')}" alt="男生研究助手档案形象"><span><b>男生研究助手</b><small>携带地图夹与罗盘，准备接收加急电报。</small></span></button><button class="tsb-role-option" data-tsb-role="female"><img loading="lazy" decoding="async" src="${asset('avatar_assistant_female.webp')}" alt="女生研究助手档案形象"><span><b>女生研究助手</b><small>携带记录簿与铅笔，准备接收加急电报。</small></span></button></div><div style="display:flex;justify-content:flex-end;margin-top:20px"><button class="tsb-btn" data-tsb-action="confirm-role">确认档案，进入现场 →</button></div></section>`;document.body.appendChild(modal);
  }

  function setRole(gender){
    state.role=gender;$$('[data-tsb-role]').forEach(x=>x.classList.toggle('selected',x.dataset.tsbRole===gender));
  }
  function confirmRole(){
    const gender=state.role||field('tsbRoleGender','');if(!gender){notify('请先选择一份调查员档案');return}
    const avatarName=gender==='female'?'avatar_assistant_female.webp':'avatar_assistant_male.webp';
    saveValue('tsbRoleGender',gender);saveValue('tsbRoleAvatar',avatarName);saveValue('tsbRoleSelectedAt',field('tsbRoleSelectedAt','')||new Date().toISOString());
    $('#tsbRoleModal')?.classList.add('hidden');refresh();
  }
  function showRole(force=false){
    if(isTeacher())return;
    const existing=field('tsbRoleGender','');state.role=existing||'';if(existing)setRole(existing);
    if(force||!existing)$('#tsbRoleModal')?.classList.remove('hidden');
  }

  function moveNav(inward){
    const axis=$('#tsbBottomAxis');if(!axis)return;
    const labels=['案卷01 · 加急电报','案卷02 · 胡先生委托','案卷03 · 深度研究','案卷04 · 发出复电'];
    [1,2,3,4].forEach((n,i)=>{
      const el=$('#nav-stage'+n);if(!el)return;
      if(inward){
        if(!state.navHomes[i]){const marker=document.createComment('tsb-nav-'+n);el.parentNode.insertBefore(marker,el);state.navHomes[i]=marker}
        const span=el.querySelector('span');if(span){if(!el.dataset.tsbOldLabel)el.dataset.tsbOldLabel=span.textContent;span.textContent=labels[i]}
        axis.appendChild(el);
      }else if(state.navHomes[i]?.parentNode){
        state.navHomes[i].parentNode.insertBefore(el,state.navHomes[i].nextSibling);const span=el.querySelector('span');if(span&&el.dataset.tsbOldLabel)span.textContent=el.dataset.tsbOldLabel;
      }
    });
  }

  function moveShared(inward){
    const ai=$('#page-ai .ai-shell')||$('#tsbAIHost .ai-shell');
    if(inward&&ai){if(!state.aiHome){state.aiHome=document.createComment('tsb-ai-home');ai.parentNode.insertBefore(state.aiHome,ai)}$('#tsbAIHost')?.replaceChildren(ai);const h=$('#aiLessonTitleV11');if(h)h.textContent='案卷调查助手';const c=$('#aiLessonContextV11');if(c)c.textContent='自由提问 · 一起探索 · 查证与思考';}
    if(!inward&&ai&&state.aiHome?.parentNode)state.aiHome.parentNode.insertBefore(ai,state.aiHome.nextSibling);
    const group=$('.stage3-group-room')||$('#tsbGroupHost .stage3-group-room');
    if(inward&&group){if(!state.groupHome){state.groupHome=document.createComment('tsb-group-home');group.parentNode.insertBefore(state.groupHome,group)}$('#tsbGroupHost')?.replaceChildren(group);group.classList.add('tsb-reused');const title=group.querySelector(':scope>.split h3');if(title)title.textContent='本组席位';const briefTitle=group.querySelector('.group-research-brief b');if(briefTitle)briefTitle.textContent='先亮出本组的调查主张';const briefText=group.querySelector('.group-research-brief .muted');if(briefText)briefText.textContent='确定要解决的核心问题，再说明准备调取哪些证据、怎样检查彼此的推理。';const system=group.querySelector('#groupChat .bubble');if(system)system.textContent='值班员：确认加入后，按顺序每四人组成一个小组。请带着自己的读图结论和AI意见交流。'}
    if(inward&&group){$('.group-research-brief',group)?.remove();const input=$('#groupInput',group);if(input)input.placeholder='交流你的迁移方向与理由，回应同伴的建议';}
    if(!inward&&group&&state.groupHome?.parentNode){state.groupHome.parentNode.insertBefore(group,state.groupHome.nextSibling);group.classList.remove('tsb-reused')}
  }

  function enterHistorical(){
    state.active=true;state.evidenceLoaded=false;state.drawings=jsonField('tsbMapDrawing',[]);state.finalDrawings=jsonField('tsbFinalMap',[]);state.view={scale:1,x:0,y:0};state.panStart=null;state.drawing=null;document.body.classList.add('tsb-historical-mode');moveNav(true);moveShared(true);refresh();showRole(false);syncMapRecordState();updateMapView();renderMap();
    const visible=$$('.content>.page').find(p=>!p.classList.contains('hidden'));const n=visible?.id?.match(/stage(\d)/);state.stage=n?Number(n[1]):0;updateTaskDrawer();
  }
  function exitHistorical(){
    window.TimeSpaceFinale.close({restoreFocus:false});
    if(state.active)saveEvidenceDraft();closeDrawer();moveShared(false);moveNav(false);document.body.classList.remove('tsb-historical-mode');state.active=false;state.stage=0;state.evidenceLoaded=false;$('#tsbRoleModal')?.classList.add('hidden');$('#tsbEvidenceViewer')?.classList.add('hidden');
  }

  function openDrawer(name){
    $$('.tsb-drawer').forEach(d=>d.classList.toggle('open',d.id==='tsbDrawer-'+name));state.drawer=name;refreshEvidence();
  }
  function closeDrawer(){$$('.tsb-drawer').forEach(d=>d.classList.remove('open'));state.drawer=''}

  function setChoice(value,final=false,persist=true){
    value=normalizeChoice(value);if(!final)state.choice=value;
    if(persist&&value)saveValue(final?'tsbFinalChoice':'tsbInitialChoice',value);(final?$$('[data-tsb-final]'):$$('[data-tsb-choice]')).forEach(b=>{const selected=(final?b.dataset.tsbFinal:b.dataset.tsbChoice)===value;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});
    if(!final)updateInitialStatus();
  }
  function updateInitialStatus(){
    const host=$('#tsbInitialStatus');if(!host)return;const choice=state.choice||field('tsbInitialChoice',''),reason=($('#tsbInitialReason')?.value||field('tsbInitialReason','')).trim(),missing=($('#tsbInitialMissingEvidence')?.value||field('tsbInitialMissingEvidence','')).trim(),sealed=completed().includes(1);
    host.classList.toggle('done',sealed);
    if(choice&&!normalizeChoice(choice)){host.innerHTML=`<b>旧版判断：${esc(choice)}</b><span>历史记录已保留，请从四个地区中重新选择。</span>`;return}
    if(sealed)host.innerHTML=`<b>✓ 已封存</b><span>${esc(choice||'第一判断')}已写入个人案卷</span>`;
    else if(choice&&reason.length>=8)host.innerHTML=`<b>✓ 内容已记录</b><span>点击右侧按钮，为“${esc(choice)}”盖章封存</span>`;
    else if(choice)host.innerHTML=`<b>已记录选择：${esc(choice)}</b><span>补齐判断理由后即可封存</span>`;
    else host.innerHTML='<b>等待第一判断</b><span>先选择一个方向，调查局会自动保存</span>';
  }
  function openStageSafe(n){if(typeof window.openStage==='function')window.openStage(n)}
  function finishStage1(){
    const c=field('tsbInitialChoice',''),r=($('#tsbInitialReason')?.value||'').trim(),m=($('#tsbInitialMissingEvidence')?.value||'').trim(),cl=classroom();
    if(!normalizeChoice(c)){notify('请从四个地区中留下第一判断；旧版记录不会被删除');return}
    if(r.length<8){notify('请用一句话说明当前理由（至少8字）');return}
    saveValue('tsbInitialReason',r);saveValue('tsbInitialMissingEvidence',m);
    if(!cl.firstSnapshot)saveClassroom({firstSnapshot:{choice:c,reason:r,missing:m,sealedAt:new Date().toISOString()}});
    complete(1);
  }

  function finishStage2(){
    const drawing=jsonField('tsbMapDrawing',[]);
    if(!Array.isArray(drawing)||!drawing.some(s=>Array.isArray(s.pts)&&s.pts.length>=2)){notify('请先绘线或圈选并保存；可以先保存图，再补答案');return}
    const required=['tsbPopulationObservation','tsbPopulationDenseArea','tsbPopulationSparseArea','tsbPopulationBoundaryReason'];
    if(required.some(id=>(($('#'+id)?.value||'').trim().length<2))){notify('请用短语补全人口现象、密集区、稀疏区和绘线依据');return}
    const c=classroom();if(c.boundaryVerdict!=='还缺条件'){notify('请完成“证词够不够”，判断仅凭人口图是否足以决定迁移。');return}
    required.forEach(id=>saveValue(id,$('#'+id).value.trim()));writeBoundarySummary();complete(2);
  }

  function finishStage3(){
    saveEvidenceDraft();const error=classroomStage3Error();if(error){notify(error);return}
    if(!normalizeChoice(field('tsbMigrationDirection',''))||!normalizeChoice(field('tsbGroupDirection',''))){notify('请留下个人方向与小组讨论后的方向');return}
    if(String(field('tsbMigrationReason','')).trim().length<8){notify('请用一句话说明个人方向建议');return}
    if(String(field('tsbGroupDirectionReason','')).trim().length<8){notify('请记录小组理由，也可写明自己的异议');return}
    complete(3);
  }

  function complete(n){
    try{
      if(typeof data==='undefined'||!data)throw new Error('未找到当前学生记录');
      data.completed=Array.isArray(data.completed)?data.completed:[];data.logs=Array.isArray(data.logs)?data.logs:[];
      if(!data.completed.includes(n)){data.completed.push(n);data.logs.push({time:new Date().toISOString(),type:'tsb_case_stage_complete',stage:n})}
      if(typeof save==='function'){save();save()}else if(typeof renderStats==='function')renderStats();
      refresh();
      if(n<4)setTimeout(()=>window.openStage?.(n+1),40);
    }catch(e){console.error(e);notify('关卡记录保存失败，请刷新后重试')}
  }

  function initMap(){
    const canvas=$('#tsbMapCanvas'),wrap=$('#tsbMapWrap'),img=$('#tsbBaseMap');if(!canvas||!wrap||!img)return;
    if(!img.src){
      const source=$('.historical-map-card[data-stage1-map="0"] img');
      if(source?.src){img.src=source.src;$('#tsbCompareBase').src=source.src;$('#tsbMapSource').textContent='胡焕庸中国人口分布图（1935年研究）'}
      else{$('#tsbMapSource').textContent='待补充可信图件：当前未能读取1935年人口图';}
      const line=$('#stage1EvidenceSection .true-line-map img');
      if(line?.src)$('#tsbLineReference').src=line.src;else{$('#tsbLineReference').removeAttribute('src');$('#tsbLineReference').alt='待补充可信的胡焕庸线参考图'}
    }
    if(!canvas.dataset.ready){
      canvas.dataset.ready='1';state.drawings=jsonField('tsbMapDrawing',[]);
      canvas.addEventListener('pointerdown',mapDown);canvas.addEventListener('pointermove',mapMove);canvas.addEventListener('pointerup',mapUp);canvas.addEventListener('pointercancel',mapUp);
      new ResizeObserver(sizeCanvas).observe(wrap);sizeCanvas();
    }
    updateMapView();syncMapRecordState();
  }
  function sizeCanvas(){const c=$('#tsbMapCanvas'),w=$('#tsbMapWrap');if(!c||!w)return;const r=w.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);c.width=Math.max(1,Math.round(r.width*d));c.height=Math.max(1,Math.round(r.height*d));c.style.width=r.width+'px';c.style.height=r.height+'px';renderMap()}
  function initFinalMap(){
    const c=$('#tsbFinalMapCanvas'),img=$('#tsbFinalBaseMap');if(!c||!img)return;const wrap=c.closest('.tsb-map-wrap');
    const source=$('.historical-map-card[data-stage1-map="0"] img');if(!img.src&&source?.src)img.src=source.src;
    if(!c.dataset.ready){c.dataset.ready='1';state.drawTool='arrow';c.addEventListener('pointerdown',mapDown);c.addEventListener('pointermove',mapMove);c.addEventListener('pointerup',mapUp);c.addEventListener('pointercancel',mapUp);new ResizeObserver(sizeFinalCanvas).observe(wrap)}
    const saved=jsonField('tsbFinalMap',[]);if(Array.isArray(saved)&&!state.finalDrawings.length)state.finalDrawings=saved;sizeFinalCanvas();syncMapRecordState();
  }
  function syncMapRecordState(){
    const main=jsonField('tsbMapDrawing',[]),final=jsonField('tsbFinalMap',[]),mainSaved=Array.isArray(main)&&main.length>0,finalSaved=Array.isArray(final)&&final.length>0;
    $('#tsbReveal')?.classList.toggle('open',mainSaved);
    const mainStatus=$('#tsbMapSaveState');if(mainStatus)mainStatus.textContent=mainSaved?'圈画已保存，可继续修改并再次保存。':'尚未保存。所有线条都可重画。';
    const finalStatus=$('#tsbFinalMapStatus');if(finalStatus)finalStatus.textContent=finalSaved?'已读取当前案卷保存的最终地图':'等待保存';
  }
  function sizeFinalCanvas(){const c=$('#tsbFinalMapCanvas'),w=c?.closest('.tsb-map-wrap');if(!c||!w)return;const r=w.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);c.width=Math.max(1,Math.round(r.width*d));c.height=Math.max(1,Math.round(r.height*d));c.style.width=r.width+'px';c.style.height=r.height+'px';renderMap()}
  function saveFinalMap(){if(!state.finalDrawings.length){notify('请先完成地图表达');return}saveValue('tsbFinalMap',state.finalDrawings);saveValue('tsbFinalMapMeta54',{src:'/assets/e6146e7d1c1d0bd2a564.png',width:$('#tsbFinalMapCanvas').clientWidth,height:$('#tsbFinalMapCanvas').clientHeight});const s=$('#tsbFinalMapStatus');if(s)s.textContent='最终地图已保存 · '+new Date().toLocaleTimeString();notify('最终地图已归档')}
  function mapPoint(e,canvas=e.currentTarget){const r=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}}
  function mapDown(e){
    e.currentTarget.setPointerCapture(e.pointerId);
    state.drawingTarget=e.currentTarget.id==='tsbFinalMapCanvas'?'final':'main';
    if(state.drawTool==='pan'){state.panStart={x:e.clientX,y:e.clientY,ox:state.view.x,oy:state.view.y};return}
    const p=mapPoint(e);
    if(state.drawTool==='text'){const label=window.prompt('输入简短地图标注（建议10字以内）','');if(label?.trim())(state.drawingTarget==='final'?state.finalDrawings:state.drawings).push({tool:'text',pts:[p],text:label.trim().slice(0,16)});renderMap();return}
    state.drawing={tool:state.drawTool,pts:[p]};renderMap()
  }
  function mapMove(e){if(state.panStart){state.view.x=state.panStart.ox+(e.clientX-state.panStart.x);state.view.y=state.panStart.oy+(e.clientY-state.panStart.y);updateMapView();return}if(!state.drawing)return;const p=mapPoint(e);if(['circle','arrow'].includes(state.drawing.tool))state.drawing.pts=[state.drawing.pts[0],p];else state.drawing.pts.push(p);renderMap()}
  function mapUp(){if(state.panStart){state.panStart=null;return}if(!state.drawing)return;if(state.drawing.pts.length>1)(state.drawingTarget==='final'?state.finalDrawings:state.drawings).push(state.drawing);state.drawing=null;renderMap()}
  function drawShape(ctx,s,w,h){const pts=s.pts||[];if(!pts.length)return;ctx.beginPath();ctx.strokeStyle='#bd2f28';ctx.fillStyle='#822b26';ctx.lineWidth=Math.max(3,w/260);ctx.lineCap='round';ctx.lineJoin='round';if(s.tool==='text'){ctx.font=`bold ${Math.max(15,w/35)}px Microsoft YaHei`;ctx.fillText(s.text||'标注',pts[0].x*w,pts[0].y*h);return}if(s.tool==='circle'&&pts[1]){const a=pts[0],b=pts[1],cx=(a.x+b.x)*w/2,cy=(a.y+b.y)*h/2;ctx.ellipse(cx,cy,Math.abs(b.x-a.x)*w/2,Math.abs(b.y-a.y)*h/2,0,0,Math.PI*2)}else{ctx.moveTo(pts[0].x*w,pts[0].y*h);pts.slice(1).forEach(p=>ctx.lineTo(p.x*w,p.y*h))}ctx.stroke();if(s.tool==='arrow'&&pts.length>1){const a=pts[pts.length-2],b=pts[pts.length-1],ang=Math.atan2((b.y-a.y)*h,(b.x-a.x)*w),len=Math.max(15,w/35),bx=b.x*w,by=b.y*h;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx-len*Math.cos(ang-.5),by-len*Math.sin(ang-.5));ctx.lineTo(bx-len*Math.cos(ang+.5),by-len*Math.sin(ang+.5));ctx.closePath();ctx.fill()}}
  function drawOriginFrame(ctx,w,h){
    // 课堂迁出区域示意框；坐标随原人口底图等比例缩放，非行政边界。
    ctx.save();ctx.strokeStyle='#07576b';ctx.lineWidth=Math.max(2,w/320);ctx.setLineDash([w/110,w/160]);ctx.strokeRect(w*.728,h*.535,w*.108,h*.14);ctx.setLineDash([]);ctx.font=`bold ${Math.max(11,w/58)}px Microsoft YaHei`;const label='长三角 · 迁出区示意',x=w*.57,y=h*.705,pad=w*.007;const width=ctx.measureText(label).width;ctx.fillStyle='rgba(249,243,218,.96)';ctx.fillRect(x-pad,y-h*.026,width+pad*2,h*.04);ctx.fillStyle='#07576b';ctx.fillText(label,x,y);ctx.restore();
  }
  function renderCanvas(c){if(!c||!c.width)return;const ctx=c.getContext('2d'),d=Math.min(2,window.devicePixelRatio||1),w=c.width/d,h=c.height/d,isFinal=c.id==='tsbFinalMapCanvas',set=isFinal?state.finalDrawings:state.drawings;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);if(isFinal)drawOriginFrame(ctx,w,h);set.forEach(s=>drawShape(ctx,s,w,h));if(state.drawing&&(isFinal===(state.drawingTarget==='final')))drawShape(ctx,state.drawing,w,h)}
  function renderMap(){renderCanvas($('#tsbMapCanvas'));renderCanvas($('#tsbFinalMapCanvas'))}
  function updateMapView(){const t=$('#tsbMapTransform');if(t)t.style.transform=`translate(${state.view.x}px,${state.view.y}px) scale(${state.view.scale})`}
  function mapAction(a,target='main'){const set=target==='final'?state.finalDrawings:state.drawings;if(a.startsWith('tool-')){state.drawTool=a.slice(5);notify('地图工具：'+({pen:'自由画线',circle:'圈选',arrow:'箭头',text:'文字标注',pan:'拖动地图'}[state.drawTool]||state.drawTool))}if(a==='undo'){set.pop();renderMap()}if(a==='clear-map'){set.length=0;renderMap()}if(a==='zoom-in')state.view.scale=Math.min(2.4,state.view.scale+.2);if(a==='zoom-out')state.view.scale=Math.max(.7,state.view.scale-.2);if(a==='pan-left')state.view.x-=35;if(a==='pan-right')state.view.x+=35;if(a==='reset-view')state.view={scale:1,x:0,y:0};updateMapView()}
  function saveMap(){
    if(!state.drawings.length){notify('请先在地图上画线或圈选');return}const reason=($('#tsbPopulationBoundaryReason')?.value||'').trim(),obs=($('#tsbPopulationObservation')?.value||'').trim();
    saveValue('tsbPopulationObservation',obs);saveValue('tsbPopulationBoundaryReason',reason);saveValue('tsbMapDrawing',state.drawings);saveValue('tsbMapDrawingMeta54',{src:'/assets/e6146e7d1c1d0bd2a564.png',width:$('#tsbMapCanvas').clientWidth,height:$('#tsbMapCanvas').clientHeight});
    $('#tsbReveal')?.classList.add('open');$('#tsbMapSaveState').textContent='圈画已保存。请比较早期与2020年的人口分布图，记录共性规律。';$('#tsbReveal')?.scrollIntoView({behavior:'smooth',block:'start'});notify('地图圈画已归档');refresh();
  }

  const evidenceMeta={
    population:{code:'P-01',title:'中国人口分布点状图',short:'人口',year:'1935年研究',source:'胡焕庸《中国人口之分布》，1935年，原课堂图件',legend:'观察人口点的疏密，具体点值以图例为准',supports:'比较人口分布的宏观疏密格局',cannot:'不能直接规定迁移方向，也不能代表1937年后的实际迁移',truth:'历史人口图',verified:true},
    transport:{code:'T-02',title:'中华民国公路路线图',short:'交通',year:'1935年历史图',file:'evidence_transport_1935.jpg',source:'全国经济委员会公路处编制，1935年；教师提供扫描图',legend:'道路类别请参照原图左下角图例',supports:'比较线路、节点与可达性',cannot:'图件晚于情境起点一年；线路不能直接代表实际运力',truth:'教师提供历史扫描图',verified:true},
    rainfall:{code:'C-03',title:'中国年降水量分布图',short:'降水',year:'自然条件参考图',file:'evidence_rainfall_reference.jpg',source:'教师提供教学图；按图例观察年降水量，统计时段未标注',legend:'年降水量，单位毫米；50、200、400、800、1600等值线',supports:'比较水分条件的空间差异',cannot:'不能用常年分布推定1934年某次旱涝或供水能力',truth:'自然条件教学参考',verified:true},
    terrain:{code:'R-04',title:'中国地形分布图',short:'地形',year:'自然条件参考图',file:'evidence_terrain_reference.jpg',source:'教师提供教学图，图2-8《中国地形分布》',legend:'陆高（米）与主要地形区',supports:'比较山地、高原、盆地及平原的位置',cannot:'现代教学底图用于辨认自然格局，地名与边界依原图',truth:'自然条件教学参考',verified:true}
  };
  const evidenceOrder=['population','transport','rainfall','terrain'];
  function evidenceImage(type){
    // 图件使用用户提供的专属材料，保留各图的年代和用途说明。
    if(type==='population')return $('.historical-map-card[data-stage1-map="0"] img')?.src||'';
    const meta=evidenceMeta[type];return meta?.verified&&meta.file?asset(meta.file):'';
  }
  function renderEvidenceTabs(){
    const host=$('#tsbEvidenceTabs');if(!host)return;const rec=evidenceReviews();host.innerHTML='';
    evidenceOrder.forEach((t,i)=>{const reviewed=rec.some(r=>r.type===t&&r.hasMap),b=document.createElement('button');b.className='tsb-evidence-tab'+(t===state.evidenceType?' active':'')+(reviewed?' reviewed':'');b.dataset.tsbEvidence=t;b.setAttribute('aria-disabled','false');b.innerHTML=`<span>${String(i+1).padStart(2,'0')}</span>${evidenceMeta[t].short}<small>${reviewed?'已记录':'自由查看'}</small>`;host.appendChild(b)});
  }
  function saveEvidenceDraft(){
    const input=$('#tsbEvidenceObservation');if(!input||!state.evidenceLoaded)return;
    const drafts=jsonField('tsbEvidenceDrafts',{});if(drafts[state.evidenceType]!==input.value){drafts[state.evidenceType]=input.value;saveValue('tsbEvidenceDrafts',drafts)}
  }
  function selectEvidence(type){
    if(!evidenceMeta[type])return;saveEvidenceDraft();
    const rec=evidenceReviews(),idx=evidenceOrder.indexOf(type);state.evidenceType=type;const meta=evidenceMeta[type],src=evidenceImage(type);renderEvidenceTabs();
    $('#tsbEvidenceKicker').textContent=meta.code+' · '+(idx+1)+'/4';$('#tsbEvidenceTitle').textContent=meta.title;
    $('#tsbEvidenceView').innerHTML=src?`<button class="tsb-map-preview" data-tsb-action="view-evidence" aria-label="放大${esc(meta.title)}"><img loading="lazy" decoding="async" src="${src}" alt="${esc(meta.title)}"><span>点击放大 · 查看图例</span></button>`:'<div class="tsb-callout">图件暂未加载</div>';
    $('#tsbEvidenceSource').innerHTML=`<span>${esc(meta.year)}</span><b>${esc(meta.title)}</b><small>${esc(meta.source)}</small>`;
    const old=rec.find(r=>r.type===type),draft=jsonField('tsbEvidenceDrafts',{});$('#tsbEvidenceObservation').value=draft[type]??old?.observation??'';state.evidenceLoaded=true;
    $('#tsbEvidenceObservation').disabled=!src;const btn=$('[data-tsb-action="record-evidence"]');if(btn)btn.textContent=old?'更新这张图的观察':'保存这张图的观察';
  }
  function recordEvidence(){
    const type=state.evidenceType,meta=evidenceMeta[type],src=evidenceImage(type),ob=($('#tsbEvidenceObservation')?.value||'').trim();
    if(!src){notify('请等待图件加载');return}if(ob.length<8){notify('请用至少8个字记录地图上最明显的现象');return}
    saveEvidenceDraft();saveClassroom({primaryEvidence:type});const rec=evidenceReviews(),old=rec.find(r=>r.type===type)||{};
    const updated={...old,type,title:meta.title,observation:ob,hasMap:true,source:meta.source,recordedAt:new Date().toISOString()};
    const next=rec.filter(r=>r.type!==type);next.push(updated);next.sort((a,b)=>evidenceOrder.indexOf(a.type)-evidenceOrder.indexOf(b.type));saveValue('tsbEvidenceReviews',next);saveValue('tsbEvidenceRecords',next);refreshEvidence();notify('这张图的观察已保存，你可以自由切换其他地图');
  }
  function evidenceCards(){const rec=evidenceReviews();if(!rec.length)return '<div class="tsb-callout">选择任意地图，保存你的观察。</div>';return rec.map((r,i)=>`<article class="tsb-evidence-card"><b>${i+1}. ${esc(r.title)}</b><p>${esc(r.observation)}</p></article>`).join('')}
  function refreshEvidence(){const html=evidenceCards();if($('#tsbStageEvidenceList'))$('#tsbStageEvidenceList').innerHTML=html;if($('#tsbDrawerEvidenceList'))$('#tsbDrawerEvidenceList').innerHTML=html;renderEvidenceTabs();const ai=$('#tsbAiTab');if(ai)ai.style.opacity='1';renderFinalChecks()}

  function renderFinalChecks(){
    const host=$('#tsbFinalEvidenceChecks');if(!host)return;const selected=jsonField('tsbFinalEvidence',[]);host.innerHTML=evidence().map(r=>`<label class="tsb-mission"><input type="checkbox" data-tsb-final-evidence value="${esc(r.type)}" ${selected.includes(r.type)?'checked':''}><div><b>${esc(r.title)}</b><br><small>${esc(r.lean)}${r.hasMap?'':' · 图件缺失限制'}</small></div></label>`).join('')||'<div class="tsb-callout">先去深度研究收集证据。</div>';
    const savedRisks=jsonField('tsbFinalRisks',[]);$$('#tsbRiskChecks input').forEach(x=>x.checked=savedRisks.includes(x.value));
  }
  function archiveReport(){
    if(isTeacher()){notify('请使用学生账号签发个人复电。教师可在总署查看学生的结局记录。');return}
    const owner=record(),investigator=username();let report;
    try{report=window.TimeSpaceFinale.createReport({choice:field('tsbFinalChoice',''),recommendation:$('#tsbFinalRecommendation')?.value||'',revision:$('#tsbRevisionReason')?.value||'',uncertainty:$('#tsbFinalUncertainty')?.value||'',initialChoice:classroom().firstSnapshot?.choice||field('tsbInitialChoice',''),classroom:classroom(),evidence:classroomEvidence().map(x=>x.type),evidenceSnapshot:classroomEvidence(),risks:jsonField('tsbFinalRisks',[]),map:jsonField('tsbFinalMap',[]),aiVerdicts:jsonField('tsbAIVerdicts',[]),investigator})}catch(error){notify(error.message);return}
    let signed;
    window.TimeSpaceFinale.confirm(report,async snapshot=>{
      if(isTeacher()||username()!==investigator||record()!==owner||!state.active||state.stage!==4)throw Error('当前账号或课时已变化，请返回后重新提交。');
      signed ??= window.TimeSpaceFinale.signedRecord(owner,snapshot,new Date().toISOString());
      await window.GeoMindServerBridge.commitReport(owner,signed.record);
      try{window.renderStats?.();refresh()}catch(error){console.warn('复电已保存，视图刷新稍后重试',error)}
      return signed.report;
    },()=>$('#tsbArchiveHost')?.scrollIntoView({block:'start',behavior:'auto'}));
  }
  function renderArchive(report=jsonField('tsbFinalReport',null)){
    const host=$('#tsbArchiveHost');if(!host)return;if(!report){host.replaceChildren();return}const ev=report.evidenceSnapshot||evidence().filter(r=>(report.evidence||[]).includes(r.type)),ai=report.aiVerdicts||[],ending=window.TimeSpaceFinale.getEnding(report.choice)||report.endingSnapshot;
    host.innerHTML=`<article class="tsb-archive-card" id="tsbArchiveCard"><img loading="lazy" decoding="async" class="tsb-stamp" src="${asset('archive_stamp_completed.svg')}" alt="归档完成"><div class="tsb-kicker" style="color:#7f3d33">档案001 · 已归档</div><h2 style="font-size:32px;margin:9px 0">${esc(report.choice)} · 调查员建议</h2><p>${esc(report.recommendation)}</p><div class="tsb-archive-grid"><div style="grid-column:1/-1"><b>最终迁移地图</b><canvas id="tsbArchiveMap" width="900" height="699" style="display:block;width:100%;height:auto;aspect-ratio:681/529;margin-top:8px;border:1px solid #9b7746;background:#efe4c9"></canvas></div></div><p class="tsb-source">调查员：${esc(report.investigator||'未署名')}　归档时间：${new Date(report.createdAt).toLocaleString()}</p><div style="display:flex;gap:9px;flex-wrap:wrap"><button class="tsb-btn" data-tsb-action="export">导出地图与案卷 PNG</button><button class="tsb-btn secondary" data-tsb-action="print">打印 / 保存PDF</button><button class="tsb-btn secondary" data-tsb-action="hub">返回案卷库</button><button class="tsb-btn secondary" data-tsb-action="modern">接收新地图，进入CASE002 →</button></div></article>`;
    if(ending){const card=$('#tsbArchiveCard');card.querySelector(':scope>p')?.insertAdjacentHTML('afterend',`<div class="tsb-callout"><b>路线故事 · ${esc(ending.title)}</b><p>${esc(ending.encourage)}</p><button class="tsb-btn secondary" data-tsb-action="replay-ending">重看复电与路线结局</button></div>`)}
    setTimeout(()=>renderArchiveMap(report),30);if(state.active&&state.stage===4&&document.activeElement?.dataset?.tsbAction==='archive')host.scrollIntoView({behavior:'smooth',block:'start'})
  }
  function renderArchiveMap(report,canvasId='tsbArchiveMap'){const c=$('#'+canvasId);if(!c)return;const ctx=c.getContext('2d'),src=$('.historical-map-card[data-stage1-map="0"] img')?.src;ctx.fillStyle='#efe4c9';ctx.fillRect(0,0,c.width,c.height);const draw=()=>{drawOriginFrame(ctx,c.width,c.height);(report.map||[]).forEach(s=>drawShape(ctx,s,c.width,c.height))};if(src){const img=new Image();img.onload=()=>{ctx.drawImage(img,0,0,c.width,c.height);draw()};img.src=src}else draw()}
  async function exportArchive(){
    const r=jsonField('tsbFinalReport',null);if(!r){notify('请先完成归档');return}
    const c=document.createElement('canvas');c.width=1600;const x=c.getContext('2d');
    // Measure every paragraph before choosing the image height; saved answers remain unabridged.
    x.font='30px Microsoft YaHei';
    const recommendation=canvasLines(x,r.recommendation,700);
    let nextY=Math.max(805,278+recommendation.length*46)+45;
    const sections=[];
    const footerY=nextY+35;c.height=Math.max(1100,Math.ceil(footerY+80));
    x.fillStyle='#ead9b1';x.fillRect(0,0,c.width,c.height);x.strokeStyle='#8d6737';x.lineWidth=12;x.strokeRect(20,20,c.width-40,c.height-40);
    x.fillStyle='#3c2b18';x.font='bold 52px Microsoft YaHei';x.fillText('地理时空调查局 · 档案001',70,95);
    x.fillStyle='#8f4034';x.font='bold 60px Microsoft YaHei';x.fillText(r.choice+' · 决策复电',70,178);
    x.fillStyle='#3c2b18';x.font='bold 28px Microsoft YaHei';x.fillText('最终建议',70,234);x.fillText('迁移方向表达',850,234);
    x.font='30px Microsoft YaHei';recommendation.forEach((line,i)=>x.fillText(line,70,278+i*46));
    x.fillStyle='#f4ead1';x.fillRect(850,263,660,513);const src=$('.historical-map-card[data-stage1-map="0"] img')?.src;
    if(src)await new Promise(resolve=>{const img=new Image();img.onload=()=>{x.drawImage(img,850,263,660,513);resolve()};img.onerror=resolve;img.src=src});
    x.save();x.translate(850,263);drawOriginFrame(x,660,513);(r.map||[]).forEach(s=>drawShape(x,s,660,513));x.restore();
    sections.forEach(block=>{x.strokeStyle='#b79765';x.lineWidth=1;x.beginPath();x.moveTo(70,block.y-18);x.lineTo(1530,block.y-18);x.stroke();x.fillStyle='#855137';x.font='bold 28px Microsoft YaHei';x.fillText(block.title,70,block.y+13);x.fillStyle='#3c2b18';x.font='30px Microsoft YaHei';block.lines.forEach((line,i)=>x.fillText(line,70,block.y+61+i*46))});
    x.fillStyle='#6c5638';x.font='25px Microsoft YaHei';x.fillText('调查员：'+(r.investigator||'未署名'),70,footerY);x.fillText(new Date(r.createdAt).toLocaleString(),1050,footerY);
    const a=document.createElement('a');a.download=window.GeoMindExportName('CASE-001_迁移建议书.png');a.href=c.toDataURL('image/png');a.click();
  }
  function canvasLines(ctx,text,maxWidth){
    const lines=[];String(text||'').replace(/\r\n?/g,'\n').split('\n').forEach(paragraph=>{let row='';for(const ch of paragraph){if(row&&ctx.measureText(row+ch).width>maxWidth){lines.push(row);row=ch}else row+=ch}lines.push(row)});return lines.length?lines:[''];
  }

  function saveFinalSelection(){saveValue('tsbFinalEvidence',$$('[data-tsb-final-evidence]:checked').map(x=>x.value));saveValue('tsbFinalRisks',$$('#tsbRiskChecks input:checked').map(x=>x.value));updateFinalState()}
  function updateFinalState(){const s=$('#tsbFinalCheckState');if(s)s.textContent=jsonField('tsbFinalMap',[]).length?'最终地图已保存，完成建议后即可署名归档。':'在地图上补画迁移箭头，保存后署名归档。'}

  function updateTaskDrawer(){
    const host=$('#tsbTaskList');if(!host)return;const done=completed();const defs=[['加急电报','留下第一判断并封存'],['胡先生委托','观察人口图，画出你的界线'],['深度研究','审查证据并接受同伴质疑'],['发出复电','修订判断，署名归档']];host.innerHTML='<div class="tsb-mission-list">'+defs.map((d,i)=>`<div class="tsb-mission ${done.includes(i+1)?'done':''}"><span>${done.includes(i+1)?'✓':i+1}</span><div><b>${d[0]}</b><br><small>${d[1]}</small>${done.includes(i+1)?'<br><em class="tsb-mission-state">已阅</em>':''}</div></div>`).join('')+'</div>';
  }
  function syncGateAxis(){
    const done=completed();[1,2,3,4].forEach(n=>{const el=$('#nav-stage'+n);if(!el)return;let open=true;try{if(!isTeacher()&&typeof lessonGateV11==='function')open=lessonGateV11('专题一·第一课时',n)}catch(_){ }const complete=done.includes(n);el.classList.toggle('locked',!open);el.classList.toggle('done',complete);el.dataset.tsbStatus=complete?'已阅':open?'可进入':'待开放';el.setAttribute('aria-disabled',open?'false':'true');el.title=complete?'本任务已阅，可再次进入':open?'进入任务':'等待教师开放'})
  }
  function syncInputs(){
    $$('[data-tsb-save]').forEach(el=>{const v=field(el.dataset.tsbSave,'');if(document.activeElement!==el)el.value=el.id==='tsbGroupDirection'?normalizeChoice(v):v});state.choice=normalizeChoice(field('tsbInitialChoice',''));setChoice(state.choice,false,false);setChoice(field('tsbFinalChoice',''),true,false);const g=field('tsbRoleGender','');if(g)setRole(g);updateInitialStatus();renderFinalChecks();renderArchive();
    $$('[data-tsb-direction]').forEach(b=>{const selected=b.dataset.tsbDirection===normalizeChoice(field('tsbMigrationDirection',''));b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});
    syncMapRecordState();
  }
  function refresh(){
    syncClassroom();
    const d=record(),ev=evidence();$$('[data-tsb-avatar]').forEach(i=>i.src=avatarSrc());if($('#tsbXp'))$('#tsbXp').textContent=(d.xp||0)+' XP';if($('#tsbDone'))$('#tsbDone').textContent=(d.completed?.length||0)+'/4';if($('#tsbEvidenceCount'))$('#tsbEvidenceCount').textContent=ev.length;if($('#tsbCommandClues'))$('#tsbCommandClues').textContent=String(ev.length);if($('#tsbCommandUser'))$('#tsbCommandUser').textContent=username()||'未署名';if($('#tsbHubUser'))$('#tsbHubUser').textContent=username()||'—';if($('#tsbHubArchived'))$('#tsbHubArchived').textContent=field('tsbFinalReport','')?'1':'0';if($('#tsbHubXp'))$('#tsbHubXp').textContent=(d.xp||0)+' XP';syncInputs();refreshEvidence();updateTaskDrawer();updateFinalState();syncGateAxis();if(state.active&&state.stage===2)setTimeout(initMap,30);if(state.active&&state.stage===3)setTimeout(()=>selectEvidence(state.evidenceType),30);if(state.active&&state.stage===4)setTimeout(initFinalMap,30)
  }

  function aiVerdict(v){
    const reason=($('#tsbAIVerdictReason')?.value||'').trim();if(v==='驳回'&&reason.length<6){notify('驳回建议时，请先说明理由');return}
    const msgs=$$('#messages .message, #messages .msg, #messages>div');const last=msgs.reverse().find(x=>/ai|assistant|bot/i.test(x.className))||msgs[0];const note=(last?.innerText||'').slice(0,800);const history=jsonField('tsbAIVerdicts',[]);history.push({verdict:v,reason,note,time:new Date().toISOString()});saveValue('tsbAIVerdicts',history);if(v==='修改后采用'){const input=$('#chatInput');if(input){input.value='我准备修改这条建议。请指出其中最需要核验的一处，并说明应回到哪类证据：\n'+note.slice(0,260);input.focus()}}if($('#tsbAIVerdictReason'))$('#tsbAIVerdictReason').value='';notify('已记录：'+v)}

  function teacherRows(){
    const parse=(v,fallback)=>{try{return v?JSON.parse(v):fallback}catch(_){return fallback}};
    const rows=[];for(let i=0;i<GeoMindLocal.length;i++){
      const k=GeoMindLocal.key(i);if(!k?.startsWith(RECORD_PREFIX))continue;
      try{
        const d=JSON.parse(GeoMindLocal.getItem(k)||'{}'),f=d.fields||{},reviews=parse(f.tsbEvidenceReviews,[]),report=parse(f.tsbFinalReport,null),ai=parse(f.tsbAIVerdicts,[]);
        rows.push({
          name:d.name||k.slice(RECORD_PREFIX.length),role:f.tsbRoleGender==='female'?'女调查员':f.tsbRoleGender==='male'?'男调查员':'未选择',
          initial:f.tsbInitialChoice||'—',initialReason:f.tsbInitialReason||'—',missing:f.tsbInitialMissingEvidence||'—',
          population:f.tsbPopulationObservation||'—',boundary:f.tsbPopulationBoundaryReason||'—',
          group:f.tsbGroupDirection||f.tsbGroupPosition||'—',direction:f.tsbMigrationDirection||'—',directionReason:f.tsbMigrationReason||'—',
          evidence:reviews.filter(x=>x?.hasMap===true).length,reviews,final:f.tsbFinalChoice||'—',recommendation:f.tsbFinalRecommendation||report?.recommendation||'—',revision:f.tsbRevisionReason||report?.revision||'—',uncertainty:f.tsbFinalUncertainty||report?.uncertainty||'—',
          ending:report?.endingSnapshot?.title||f.tsbEndingTitle||'旧版案卷 / 尚未签发',aiCount:ai.length,archive:f.tsbFinalReport?'已归档':'进行中'
        });
      }catch(_){ }
    }
    return rows
  }
  function renderTeacherPanel(){
    if(document.getElementById('teacherCourseFilter')?.value!=='专题一·第一课时'){document.getElementById('tsbTeacherPanel')?.remove();return}
    const page=$('#page-teacher');if(!page)return;let panel=$('#tsbTeacherPanel');if(!panel){panel=document.createElement('section');panel.id='tsbTeacherPanel';panel.className='tsb-teacher-panel';page.prepend(panel)}const rows=teacherRows();panel.innerHTML='<h3>CASE-001 · 时空调查局进度</h3><p>沿用原账号与本地记录。点击调查员姓名，可查看初始判断、证据审查、小组记录、最终建议和AI处理次数；教师关卡控制仍使用下方原面板。</p><div style="overflow:auto"><table class="tsb-teacher-table"><thead><tr><th>调查员</th><th>角色</th><th>第一判断</th><th>有效证据</th><th>最终建议</th><th>归档</th></tr></thead><tbody>'+rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.role)}</td><td>${esc(r.initial)}</td><td>${r.evidence}</td><td>${esc(r.final)}</td><td>${r.archive}</td></tr>`).join('')+'</tbody></table></div><div class="tsb-teacher-details">'+rows.map(r=>`<details><summary>${esc(r.name)} · ${esc(r.archive)}</summary><div class="tsb-teacher-detail-grid"><div><b>初始判断</b><p>${esc(r.initial)}｜${esc(r.initialReason)}</p><b>最缺证据</b><p>${esc(r.missing)}</p><b>人口图记录</b><p>${esc(r.population)}</p><b>绘线依据</b><p>${esc(r.boundary)}</p></div><div><b>小组研究</b><p>${esc(r.group)}</p><b>个人迁移方向</b><p>${esc(r.direction)}</p><b>建议理由</b><p>${esc(r.directionReason)}</p><b>AI处理记录</b><p>${r.aiCount} 条</p></div><div><b>最终建议</b><p>${esc(r.recommendation)}</p><b>判断修订</b><p>${esc(r.revision)}</p><b>不确定性</b><p>${esc(r.uncertainty)}</p><b>已签发的路线结局</b><p>${esc(r.ending)}</p></div></div><div class="tsb-teacher-evidence"><b>证据审查</b>${r.reviews.length?r.reviews.map(e=>`<p><strong>${esc(e.title||e.type)}</strong> · ${e.hasMap?'有效图件':'资料缺口'}<br>现象：${esc(e.observation||'—')}</p>`).join(''):'<p>尚无记录。</p>'}</div></details>`).join('')+'</div>'
  }

  function handleAction(a,source){
    if(a==='replay-ending'){const report=jsonField('tsbFinalReport',null);if(!window.TimeSpaceFinale.show(report,()=>$('#tsbArchiveHost')?.scrollIntoView({block:'start'})))notify('这份旧版复电未使用四地区选项，请重新选择方向并签发复电。');return}
    if(a==='view-evidence'){saveEvidenceDraft();const viewer=$('#tsbEvidenceViewer');$('#tsbEvidenceViewerImage').src=evidenceImage(state.evidenceType);$('#tsbEvidenceViewerTitle').textContent=evidenceMeta[state.evidenceType].title;viewer.classList.remove('hidden');state.viewerFocus=source;viewer.querySelector('button').focus();return}
    if(a==='close-map-viewer'){$('#tsbEvidenceViewer')?.classList.add('hidden');state.viewerFocus?.focus();return}
    if(a==='start')openStageSafe(1);else if(a==='change-role')showRole(true);else if(a==='confirm-role')confirmRole();else if(a==='hub')window.openCourseHub?.();else if(a==='logout')window.logout?.();else if(a==='open-task')openDrawer('task');else if(a==='open-evidence')openDrawer('evidence');else if(a==='open-ai')openDrawer('ai');else if(a==='close-drawer')closeDrawer();else if(a==='finish-stage1')finishStage1();else if(a==='finish-stage2')finishStage2();else if(a==='finish-stage3')finishStage3();else if(a==='save-map')saveMap();else if(a==='save-final-map')saveFinalMap();else if(a.startsWith('tool-')||['undo','clear-map','zoom-in','zoom-out','pan-left','pan-right','reset-view'].includes(a))mapAction(a,source?.closest('#page-stage4')?'final':'main');else if(a==='record-evidence')recordEvidence();else if(a==='archive')archiveReport();else if(a==='export')exportArchive();else if(a==='print')window.print();else if(a==='modern'){window.enterCourse?.(4)}
  }
  function bindEvents(){
    document.addEventListener('click',e=>{const direction=e.target.closest('[data-tsb-direction]');if(direction){saveValue('tsbMigrationDirection',direction.dataset.tsbDirection);$$('[data-tsb-direction]').forEach(b=>{const chosen=b===direction;b.classList.toggle('selected',chosen);b.setAttribute('aria-pressed',String(chosen))})}if(e.target.id==='tsbEvidenceViewer')handleAction('close-map-viewer')});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#tsbEvidenceViewer')?.classList.contains('hidden'))handleAction('close-map-viewer')});
    document.addEventListener('change',e=>{if(e.target.id==='tsbGroupDirection'){saveValue('tsbGroupDirection',e.target.value);saveValue('tsbGroupPosition',e.target.value)}});
    window.addEventListener('pagehide',()=>{saveEvidenceDraft();window.TimeSpaceFinale.close({restoreFocus:false})});
    document.addEventListener('click',e=>{const action=e.target.closest('[data-tsb-action]');if(action){e.preventDefault();handleAction(action.dataset.tsbAction,action);return}const role=e.target.closest('[data-tsb-role]');if(role){setRole(role.dataset.tsbRole);return}const choice=e.target.closest('[data-tsb-choice]');if(choice){setChoice(choice.dataset.tsbChoice,false);return}const final=e.target.closest('[data-tsb-final]');if(final){setChoice(final.dataset.tsbFinal,true);return}const tab=e.target.closest('[data-tsb-evidence]');if(tab){selectEvidence(tab.dataset.tsbEvidence);return}const verdict=e.target.closest('[data-tsb-ai-verdict]');if(verdict){aiVerdict(verdict.dataset.tsbAiVerdict);return}});
    document.addEventListener('input',e=>{const el=e.target.closest('[data-tsb-save]');if(el)saveValue(el.dataset.tsbSave,el.value);if(['tsbInitialReason','tsbInitialMissingEvidence'].includes(e.target.id))updateInitialStatus();if(e.target.id==='tsbRevealSlider'){const layer=$('#tsbLineReference');if(layer)layer.style.clipPath=`inset(0 ${100-Number(e.target.value)}% 0 0)`}if(e.target.matches('[data-tsb-final-evidence],#tsbRiskChecks input'))saveFinalSelection()});
    window.addEventListener('resize',()=>{if(state.active&&state.stage===2)sizeCanvas();if(state.active&&state.stage===4)sizeFinalCanvas()});
    window.addEventListener('geomind-gates-v11',syncGateAxis);
  }

  function wrapLegacy(){
    try{if(typeof FIELD_META_V49!=='undefined')Object.assign(FIELD_META_V49,{tsbEndingChoice:['专题一·第一课时','复电结局','已签发路线'],tsbEndingTitle:['专题一·第一课时','复电结局','课堂推演结局']})}catch(_){ }
    try{if(typeof FIELD_META_V49!=='undefined')Object.assign(FIELD_META_V49,{tsbMigrationDirection:['专题一·第一课时','深度研究','个人迁移方向'],tsbMigrationReason:['专题一·第一课时','深度研究','个人建议理由'],tsbGroupDirection:['专题一·第一课时','小组讨论','讨论后的统一迁移方向'],tsbEvidenceReviews:['专题一·第一课时','深度研究','地图观察记录'],tsbPopulationLimitation:['专题一·第一课时','人口绘线','界线是否支持迁移方向']})}catch(_){ }
    ['enterCourse','openCourseHub','openStage','showPage','completeStage','logout','callAI','renderTeacher'].forEach(k=>state.orig[k]=window[k]);
    try{if(typeof AI_LESSON_V16!=='undefined'&&AI_LESSON_V16[1]){AI_LESSON_V16[1].name='案卷调查助手';AI_LESSON_V16[1].context='CASE-001：1934年民族危机持续加深，全面抗战始于1937年；胡焕庸1935年人口分布研究仅作空间证据。委托和对白为教学情境。只整理学生已选证据、追问遗漏、区分事实解释与推测、提出反例并检查结论边界；不得替学生选择西北地区、西南地区、中部地区或两广地区，不得虚构史料、历史人物原话或地图数据，不得把现代数据伪装成1930年代材料。'}}catch(e){console.warn('AI课时语境更新失败',e)}
    if(typeof state.orig.enterCourse==='function')window.enterCourse=function(n){
      if(n!==1)exitHistorical();
      if(n===1)document.body.classList.add('tsb-historical-mode');
      const r=state.orig.enterCourse.apply(this,arguments);
      if(n===1){$('#courseHub')?.classList.add('hidden');$('#courseReturnBtn')?.classList.remove('hidden');enterHistorical()}
      return r
    };
    if(typeof state.orig.openCourseHub==='function')window.openCourseHub=function(){exitHistorical();const r=state.orig.openCourseHub.apply(this,arguments);setTimeout(()=>{decorateHub();refresh()},0);return r};
    if(typeof state.orig.openStage==='function')window.openStage=function(n,btn){window.TimeSpaceFinale.close({restoreFocus:false});const r=state.orig.openStage.apply(this,arguments);setTimeout(()=>{const p=$('#page-stage'+n);if(state.active&&p&&!p.classList.contains('hidden')){state.stage=Number(n);refresh();if(n===2)initMap();if(n===3)selectEvidence(state.evidenceType)}},0);return r};
    if(typeof state.orig.showPage==='function')window.showPage=function(name,btn){window.TimeSpaceFinale.close({restoreFocus:false});if(state.active&&name==='ai'){openDrawer('ai');return}const r=state.orig.showPage.apply(this,arguments);if(state.active){const n=String(name).match(/^stage(\d)$/);state.stage=n?Number(n[1]):name==='home'?0:state.stage;setTimeout(refresh,0)}return r};
    if(typeof state.orig.logout==='function')window.logout=function(){exitHistorical();return state.orig.logout.apply(this,arguments)};
    ['enterAgriLesson2','enterDefenseLesson'].forEach(k=>{if(typeof window[k]==='function'){const fn=window[k];window[k]=function(){exitHistorical();return fn.apply(this,arguments)}}});
    if(typeof state.orig.callAI==='function')window.callAI=async function(prompt,context=[],task='general'){
      if(!state.active||!String(task).startsWith('case001_'))return state.orig.callAI.apply(this,arguments);
      const prefix='【本次方案审查背景】1934年内迁为教学情境。以下只有学生文字记录，不代表已看过原图。逐条检验理由和证据的联系；缺少资料时列出待查事项，不虚构已经完成的联网查证。\n\n';
      return state.orig.callAI.call(this,prefix+prompt,context,task)
    };
    if(typeof state.orig.renderTeacher==='function')window.renderTeacher=function(){const r=state.orig.renderTeacher.apply(this,arguments);setTimeout(renderTeacherPanel,0);return r};
  }

  // CASE 001 classroom adaptation. Uses the existing record and AI transports.
  const CLASSROOM_KEY='tsbLesson1V42';
  const classroomRuntime={mounted:false,owner:null,request:0,pending:false};
  const clueLabels=['人口分布','水分条件','地形条件','交通线路','接收点的生活与生产条件'];
  function classroom(){const value=jsonField(CLASSROOM_KEY,{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
  function saveClassroom(patch){saveValue(CLASSROOM_KEY,{...classroom(),...patch,version:'4.2',updatedAt:new Date().toISOString()})}
  function classroomEvent(type,detail={}){const d=record();if(!isTeacher()&&state.active&&d.fields){d.logs=d.logs||[];d.logs.push({time:new Date().toISOString(),type:'tsb42_'+type,...detail});window.save?.()}}
  function classroomChips(group,values){return '<div class="tsb42-chips">'+values.map((value,i)=>'<button type="button" class="tsb-btn secondary" data-tsb42-chip="'+group+'" data-value="'+esc(value)+'" aria-pressed="false">'+esc(value)+'</button>').join('')+'</div>'}
  function setClassroomField(id,value){const node=$('#'+id);if(node){node.value=value;saveValue(node.dataset.tsbSave||id,value)}}
  function mountClassroom(){
    if(classroomRuntime.mounted||!$('#tsb35Decision')||!$('#tsbGroupDirectionReason'))return;
    classroomRuntime.mounted=true;
    const telegram=$('#tsb35Story .tsb35-telegram');
    telegram?.querySelector('h2')?.insertAdjacentHTML('afterend','<div class="tsb-callout tsb42-card"><b>具体任务</b><p>你本次受托组织迁移一家工厂，跟随大部队撤离，你认为要向哪里迁移有助于保存力量，长期备战呢？</p><button type="button" class="tsb-btn secondary" data-tsb42-action="accept" id="tsb42Accept">核对任务，接收委托</button></div>');
    const missing=$('#tsbInitialMissingEvidence'),missingBox=missing.closest('.tsb-field');
    // fix33: keep historical field for saved records; remove the retired exercise.
    missingBox.hidden=true;missingBox.parentElement.style.gridTemplateColumns='minmax(0,1fr)';
    const position={'西北地区':'中国西北部','西南地区':'四川、云南、贵州等地','中部地区':'中国中部的内陆地区','两广地区':'广东、广西'};
    $$('#tsbInitialChoices [data-tsb-choice]').forEach(b=>{const tip=document.createElement('small');tip.textContent=position[b.dataset.tsbChoice]||'';b.append(tip)});
    $('#tsb35Decision').insertAdjacentHTML('beforeend','<p class="tsb-source" id="tsb42FirstSnapshot"></p>');

    const title=$('#tsbReveal h2');if(title)title.textContent='图件送达：比较两张人口分布图';
    const text=$('#tsbReveal p');if(text)text.textContent='把胡焕庸中国人口分布图（1935年研究）与2020年中国人口分布图放在一起，找出两张图共同呈现的空间规律，再回看自己最初建议的迁移方向。';
    const modern=$('#tsbLineReference')?.closest('figure');
    if(modern)modern.classList.add('case44-modern-map');
    const reflection=$('#tsbLineReflection')?.closest('.tsb-field');
    if(reflection)reflection.classList.add('case44-comparison-reflection');
    const limitLabel=$('label[for="tsbPopulationLimitation"]');if(limitLabel)limitLabel.textContent='你画出来的这条分界线对你选择迁移方向有没有帮助呢？为什么？';
    const limit=$('#tsbPopulationLimitation');if(limit)limit.placeholder='可简要补充；说明人口图能支持什么、还不能支持什么。';
    const finish2=$('[data-tsb-action="finish-stage2"]');
    finish2?.insertAdjacentHTML('beforebegin','<div class="tsb-callout tsb42-card" id="tsb42Boundary"><b>证词够不够？</b><p>有人说：“人口少，空地就多，所以一定适合大量迁入。”仅凭人口图，能这样下结论吗？</p>'+classroomChips('boundaryVerdict',['证据足够','还缺条件'])+'<p id="tsb42BoundaryFeedback" role="status"></p><p class="tsb-source">你已查明人口住在哪里。下一份案卷要核对：人和设备能否到达、生活并安顿下来。</p></div>');
    $('#tsbEvidenceObservation').placeholder='图上看到……，这可能影响……。先说现象，再说明与迁移的联系。';
    const evidence=$('#tsbEvidenceTabs');
    evidence?.insertAdjacentHTML('beforebegin','<div class="tsb-callout tsb42-card"><b>个人查案 · 先读地图，再修订判断</b><p>独立查看人口、交通、地形和降水材料，保存自己的地图观察。随后重新明确迁移方向，用人口以外的证据说明理由，并请调查助手检查自己的论证。人口记录可以从上一案卷调入。</p><p id="tsb42CarriedClues" class="tsb-source"></p><button type="button" class="tsb-btn secondary" data-tsb42-action="inherit-population">调出我在案卷二的人口记录</button></div>');
    const reason=$('#tsbMigrationReason');
    reason.closest('.tsb-field').insertAdjacentHTML('beforebegin','<div class="tsb-field tsb42-card"><label for="tsb42ReferenceType">再引用一类证据</label><div class="tsb42-row"><select id="tsb42ReferenceType" data-tsb42-save="referenceType"><option value="">选择与本人主审不同的类型</option>'+evidenceOrder.map(t=>'<option value="'+t+'">'+evidenceMeta[t].short+'</option>').join('')+'</select><button type="button" class="tsb-btn secondary" data-tsb42-action="open-reference">查看这份材料</button></div><label for="tsb42ReferenceNote">一句引用（自己回图核查，或写明同伴的发现）</label><textarea id="tsb42ReferenceNote" data-tsb42-save="referenceNote" rows="2" placeholder="例如：同伴从交通图看到……；我据此需要核查……。已亲自保存两类观察时可不重复填写。"></textarea></div>');
    reason.placeholder='结合本人观察和另一类证据，先说方向，再说明可能的影响。';
    const board=$('.tsb-direction-board');
    board?.insertAdjacentHTML('afterend','<section class="tsb-panel tsb42-card" id="tsb42AI"><div class="tsb-kicker">个人协查 · 建议2分钟</div><h2>请AI帮我继续查</h2><p>保存自己的观察后，选择一次协查任务。AI等待时照常读图、讨论；没有网络，也可以使用教师线索卡。</p><label for="tsb42AIFocus">协查任务</label><select id="tsb42AIFocus" data-tsb42-save="aiFocus"><option>找遗漏条件</option><option>解释图例</option><option>连接两条证据</option></select><div class="tsb42-row"><button type="button" class="tsb-btn secondary" data-tsb42-action="compose-ai">用我的记录准备提问</button><button type="button" class="tsb-btn secondary" data-tsb42-action="local-hint">使用教师线索卡</button></div><div class="tsb-field"><label for="tsb42AIQuestion">我的问题（可以改）</label><textarea id="tsb42AIQuestion" data-tsb42-save="aiQuestion" rows="3" placeholder="先保存一条观察，再点击准备提问。"></textarea></div><button type="button" class="tsb-btn" id="tsb42AISend" data-tsb42-action="send-ai">发送给AI协查</button><p id="tsb42AIStatus" class="tsb-source" role="status"></p><div class="tsb-callout" id="tsb42AIAnswer" style="white-space:pre-wrap" aria-live="polite"></div><p class="tsb-source">本次协查记录将随个人案卷保存。星评与额外追问为选做，不影响通关。</p></section>');
    const groupHost=$('#tsbGroupHost');if(groupHost){const details=document.createElement('details');details.className='tsb42-optional';details.innerHTML='<summary>展开线上讨论区（选用；课堂优先同座口头交流）</summary>';groupHost.before(details);details.append(groupHost)}
    $('#tsbGroupDirectionReason').placeholder='小组选择……。依据一……；依据二……；还要解决……。有异议可以写在这里。';
    const final=$('#tsbFinalRecommendation').closest('.tsb-field');
    // CASE001 final form begins directly with the final recommendation.
    const revisionLabel=$('label[for="tsbRevisionReason"]');if(revisionLabel)revisionLabel.textContent='与第一判断相比，为什么坚持或调整？';
    document.addEventListener('click',classroomClick);
    document.addEventListener('input',event=>{const el=event.target.closest('[data-tsb42-save]');if(el&&!isTeacher()&&state.active)saveClassroom({[el.dataset.tsb42Save]:el.value})});
    document.addEventListener('change',event=>{const el=event.target.closest('[data-tsb42-save]');if(el&&!isTeacher()&&state.active)saveClassroom({[el.dataset.tsb42Save]:el.value})});
    syncClassroom();
  }
  function validReference(records,c){return ['transport','terrain','rainfall'].includes(c.referenceType)&&String(c.referenceNote||'').trim().length>=8&&records.some(r=>r.type===c.referenceType&&String(r.observation||'').trim().length>=4)}
  function inquiryDone(c){return !!(c.aiResponse&&((c.aiMode==='ai'&&c.aiAnswer)||(c.aiMode==='local'&&c.localHint)))}
  function classroomStage3Error(){return window.GeoMindV44?.stage3Error()||''}
  function emergencyFor(c=classroom()){
    const direction=normalizeChoice(field('tsbFinalChoice',''))||normalizeChoice(field('tsbGroupDirection',''));
    const risk=String(field('tsbMigrationReason',''))+' '+String(field('tsbGroupDirectionReason',''));
    if(/水|旱/.test(risk))return {id:'water',text:'接收方来电：现有生活用水能否满足新增人员，还需要现场核查。队伍应该怎样安排？',check:'接收点可用水源与日常用水需求'};
    if(direction==='西南地区'||/山|运输|道路/.test(risk))return {id:'transport',text:'接收方来电：通往接收点的一段道路暂时无法运送大型设备。人员与设备必须一起到达吗？',check:'可用线路、转运方式与设备运输条件'};
    return {id:'settlement',text:'接收方来电：学校与工厂的安置场地还未全部准备好。是否让所有人员和设备同时抵达？',check:'住宿、教学与生产场地的实际准备情况'};
  }
  function syncClassroom(){
    if(!classroomRuntime.mounted)return;
    const owner=record(),c=classroom();
    if(classroomRuntime.owner!==owner){classroomRuntime.request++;classroomRuntime.pending=false;classroomRuntime.owner=owner}
    $$('[data-tsb42-save]').forEach(el=>{if(document.activeElement!==el)el.value=c[el.dataset.tsb42Save]|| (el.id==='tsb42AIFocus'?'找遗漏条件':'')});
    $$('[data-tsb42-chip]').forEach(b=>{const value=c[b.dataset.tsb42Chip],on=Array.isArray(value)?value.includes(b.dataset.value):value===b.dataset.value;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))});
    $('#tsb42Accept').textContent=c.taskAccepted?'✓ 已接收委托':'核对任务，接收委托';
    $('#tsb42FirstSnapshot').textContent=c.firstSnapshot?'首份封存：'+c.firstSnapshot.choice+'；'+c.firstSnapshot.reason+'（后续修改不覆盖这份记录）':'';
    $('#tsb42BoundaryFeedback').textContent=c.boundaryVerdict==='证据足够'?'再想一步：人口少不等于水源、道路和安置条件充足。请选“还缺条件”，再调取一类材料。':c.boundaryVerdict?'人口图告诉你疏密分布，能否迁入还要结合自然条件、交通和接收点资料。':'';
    $('#tsb42CarriedClues').textContent='上一案卷待查：'+(c.boundaryClues||c.initialClues||[]).join('、');
    $('#tsb42AIAnswer').textContent=c.aiMode==='local'?'教师线索卡（本地预写提示）\n'+(c.localHint||''):c.aiAnswer?'AI协查意见\n'+c.aiAnswer:'';
    $('#tsb42AISend').disabled=classroomRuntime.pending;
    $('#tsb42AIStatus').textContent=classroomRuntime.pending?'AI正在协查，等待时可以继续读图或讨论。':c.aiError?'AI暂未完成，可用教师线索卡继续。':c.aiResponse?'已记录下一步：'+c.aiResponse:c.aiMode?'阅读后点选下一步行动。':'';
    window.GeoMindV44?.sync();
  }
  function inheritPopulation(){
    const parts=['tsbPopulationObservation','tsbPopulationDenseArea','tsbPopulationSparseArea'].map(id=>String(field(id,'')).trim());
    if(parts.some(x=>x.length<2)){notify('请先在案卷二留下人口概况，再调入你的记录。');return}
    selectEvidence('population');$('#tsbEvidenceObservation').value='案卷二本人记录：'+parts.join('；');saveEvidenceDraft();notify('已调入本人记录，核对后点击“保存这张图的观察”。');
  }
  function composeInquiry(){return window.GeoMindV44?.composeInquiry()||false}
  async function sendInquiry(){return window.GeoMindV44?.sendInquiry()}
  function useLocalHint(){
    const signature=window.GeoMindV44?.signature(),c=classroom();
    if(!signature||c.personalSignature!==signature||c.aiFailedSignature!==signature||!c.aiError){notify('请先核验当前方案。');return}
    if(!evidence().length){notify('请先保存一条自己的观察。');return}
    classroomRuntime.request++;classroomRuntime.pending=false;
    saveClassroom({aiMode:'local',aiAnswer:'',aiResponse:'',aiAction44:'',aiReviewSignature:signature,aiReviewedAt:new Date().toISOString(),localHint:'把“图上看到”与“可能影响”分开：道路表示线路，不等于实际运力；降水表示水分格局，不等于接收点供水。挑一条与你方向有关的现象，再用另一类材料检查它，并留下一个现场待查条件。'});
    window.closeAIDockV16?.();
    classroomEvent('local_hint');syncClassroom();window.GeoMindV44?.sync();
  }
  function writeBoundarySummary(){
    const c=classroom();if(c.boundaryVerdict!=='还缺条件'||!(c.boundaryClues||[]).length)return;
    const old=String(field('tsbPopulationLimitation','')),clean=old.split('\n').filter(line=>!line.startsWith('【证词核对】')).join('\n').trim();
    setClassroomField('tsbPopulationLimitation',[clean,'【证词核对】人口疏密不足以单独决定迁移；还需核查：'+c.boundaryClues.join('、')+'。'].filter(Boolean).join('\n'));
  }
  function classroomClick(event){
    if(!state.active||isTeacher())return;
    const action=event.target.closest('[data-tsb42-action]')?.dataset.tsb42Action;
    if(action){
      event.preventDefault();
      if(action==='accept')saveClassroom({taskAccepted:true});
      if(action==='inherit-population')inheritPopulation();
      if(action==='open-reference'){const type=$('#tsb42ReferenceType').value;if(type)selectEvidence(type);else notify('先选择想引用的材料类型。')}
      if(action==='compose-ai')composeInquiry();
      if(action==='send-ai'){sendInquiry();return}
      if(action==='local-hint')useLocalHint();
      if(action==='reuse-group'){
        const el=$('#tsbFinalRecommendation');if(el.value.trim())notify('复电已有内容，已保留；可自行补充小组理由。');
        else{const reason=String(field('tsbGroupDirectionReason','')).trim();if(reason)setClassroomField(el.id,reason);else notify('先在案卷三留下小组理由。')}
      }
      syncClassroom();return;
    }
    const chip=event.target.closest('[data-tsb42-chip]');if(!chip)return;
    const group=chip.dataset.tsb42Chip,value=chip.dataset.value,c=classroom();
    if(group==='initialClues'||group==='boundaryClues'){
      const values=new Set(c[group]||[]);values.has(value)?values.delete(value):values.add(value);saveClassroom({[group]:[...values]});
      if(group==='initialClues'){
        const old=String(field('tsbInitialMissingEvidence','')),clean=old.split('\n').filter(l=>!l.startsWith('【待查线索】')).join('\n').trim();
        setClassroomField('tsbInitialMissingEvidence',[clean,values.size?'【待查线索】'+[...values].join('、'):''].filter(Boolean).join('\n'));updateInitialStatus();
      }else writeBoundarySummary();
    }else if(group==='aiResponse'){
      if(!(c.aiMode==='ai'&&c.aiAnswer)&&!(c.aiMode==='local'&&c.localHint)){notify('先阅读AI协查或教师线索卡，再选下一步行动。');return}
      saveClassroom({aiResponse:value});const history=jsonField('tsbAIVerdicts',[]).filter(v=>v.source!=='classroom-v42');history.push({verdict:c.aiMode==='local'?'教师线索卡回应':'采用协查线索',reason:value,note:c.aiMode==='local'?c.localHint:c.aiAnswer,source:'classroom-v42',mode:c.aiMode,time:new Date().toISOString()});saveValue('tsbAIVerdicts',history);classroomEvent('inquiry_response',{mode:c.aiMode});
    }else if(group==='responseChoice'){
      const emergency=c.emergency||emergencyFor(c);saveClassroom({emergency,responseChoice:value});
      const old=$('#tsbFinalRecommendation').value,clean=old.split('\n').filter(l=>!l.startsWith('【急报应对】')).join('\n').trim();
      setClassroomField('tsbFinalRecommendation',[clean,'【急报应对】'+value+'，并核实'+emergency.check+'。'].filter(Boolean).join('\n'));classroomEvent('emergency_response',{card:emergency.id});
    }else{saveClassroom({[group]:value});writeBoundarySummary()}
    syncClassroom();
  }
  function classroomEvidence(){
    const own=evidence(),c=classroom();
    if(evidenceMeta[c.referenceType]&&String(c.referenceNote||'').trim().length>=4&&!own.some(x=>x.type===c.referenceType))return [...own,{type:c.referenceType,title:evidenceMeta[c.referenceType].title,observation:c.referenceNote,hasMap:true,source:'学生引用另一类材料（含同伴发现，需回图核查）',isReference:true}];
    return own;
  }
  window.GeoMindClassroomV42={mount:mountClassroom,sync:syncClassroom,validReference,inquiryDone,stage3Error:classroomStage3Error};


  function init(){
    if(state.mounted)return;state.mounted=true;
    try{
      document.documentElement.classList.add('tsb-v3');decorateLogin();decorateHub();mountPages();enhancePages();applyLessonRevision();mountChrome();mountRoleModal();bindEvents();wrapLegacy();setTimeout(mountClassroom,240);
      const saved=jsonField('tsbMapDrawing',[]);if(Array.isArray(saved))state.drawings=saved;syncInputs();refreshEvidence();renderTeacherPanel();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{const root=document.documentElement;const stylesReady=getComputedStyle(root).getPropertyValue('--tsb-ui-ready').trim()==='1';if(!stylesReady){root.classList.add('tsb-boot-failed');console.error('地理时空调查局主样式未就绪');return}if(window.__tsbBootGuard)clearTimeout(window.__tsbBootGuard);root.classList.remove('tsb-booting','tsb-boot-failed');root.classList.add('tsb-ready')}));
    }catch(error){
      document.documentElement.classList.add('tsb-boot-failed');console.error('地理时空调查局启动失败',error)
    }
  }
  window.TimeSpaceBureau={init,enter:enterHistorical,exit:exitHistorical,openDrawer,refresh,selectEvidence,saveMap,archiveReport,renderReportMap:renderArchiveMap,version:'3.7.0'};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
