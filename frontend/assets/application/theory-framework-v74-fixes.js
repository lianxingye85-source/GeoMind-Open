// terminology + teacher export compatibility
(function(){
  function tuneV74Labels(){
    const nav=byId('nav-stage2');
    if(currentLesson===4 && nav)nav.innerHTML='🔬 <span>环节2 · 时空审证</span>';
    const home=document.querySelector('#page-t1l2-home .t1l2-path button:nth-child(2) span');if(home)home.textContent='时空证据审查';
    const status=byId('t1l2FourQStatus');if(status&&status.textContent==='证据四问已保存')status.textContent='时空证据审查已保存';
  }
  document.addEventListener('DOMContentLoaded',tuneV74Labels);
  const oldShow=window.showT1L2Page;
  if(typeof oldShow==='function') window.showT1L2Page=function(id,btn){oldShow(id,btn);if(id==='t1l2-stage2'&&byId('pageTitle'))byId('pageTitle').textContent='时空证据审查';tuneV74Labels()};
  try{
    if(typeof FIELD_META_V49==='object'){
      FIELD_META_V49.scope=['第1节课','关卡二·研究问题检查','现象与研究对象'];
      FIELD_META_V49.factors=['第1节课','关卡二·研究问题检查','时空尺度'];
      FIELD_META_V49.core=['第1节课','关卡二·研究问题检查','关系或过程'];
      FIELD_META_V49.need=['第1节课','关卡二·研究问题检查','证据与方法'];
      FIELD_META_V49.optimizedQuestion=['第1节课','关卡二·研究问题检查','最终研究问题'];
    }
    if(typeof AGRI_FIELD_META==='object'){
      AGRI_FIELD_META.agriZoningLevel=['专题二·第一课时','关卡三','区划等级/空间尺度'];
      AGRI_FIELD_META.agriBoundaryTypePlan=['专题二·第一课时','关卡三','边界表达预案'];
      AGRI_FIELD_META.agriMainIndicator=['专题二·第一课时','关卡三','主导指标组合'];
      AGRI_FIELD_META.agriAuxIndicator=['专题二·第一课时','关卡三','辅助/校正指标'];
    }
  }catch(e){}
})();

renderStage2DebugHistory=function(scroll=false){const host=byId('stage2DebugHistory');if(!host)return;const arr=data.fields?.stage2DebugHistory||[];if(!arr.length){host.innerHTML='<div class="debug-empty">还没有调试记录。每次点击“请AI整理成研究问题”都会保留本轮研究检查内容和AI结果。</div>';return}host.innerHTML=arr.slice().reverse().map((x,i)=>`<div class="debug-entry"><div class="debug-meta"><span>第 ${arr.length-i} 次调试</span><span>${formatTime(x.time)}</span></div><div class="debug-prompt"><b>研究检查：</b>${escapeHtml([`现象/对象：${x.scope||''}`,`时空尺度：${x.factors||''}`,`关系/过程：${x.core||''}`,`证据/方法：${x.need||''}`].filter(Boolean).join('｜'))}</div><div class="debug-answer"><b>形成的问题：</b><br>${formatAIText(x.answer)}</div></div>`).join('');if(scroll)host.scrollIntoView({behavior:'smooth',block:'center'})};

const _fieldDisplayV49Theory=typeof fieldDisplayV49==='function'?fieldDisplayV49:null;
fieldDisplayV49=function(k,v){if(k==='stage2DebugHistory'&&Array.isArray(v))return v.map((x,i)=>`第${i+1}次调试\n现象与研究对象：${x.scope||''}\n时空尺度：${x.factors||''}\n关系或过程：${x.core||''}\n证据与方法：${x.need||''}\nAI形成问题：${x.answer||''}`).join('\n\n');return _fieldDisplayV49Theory?_fieldDisplayV49Theory(k,v):(typeof v==='object'?JSON.stringify(v,null,2):String(v??''))};

submitT1L2FourQ=function(){const ids=['t1l2AObject','t1l2AScale','t1l2AIndicator','t1l2ATime','t1l2BObject','t1l2BScale','t1l2BIndicator','t1l2BTime'];if(ids.some(id=>(byId(id)?.value||'').trim().length<2))return toast('请完整填写两则材料的研究对象/总体、空间单元、指标和时间');for(const [id,n] of [['t1l2LimitedRewrite',20],['t1l2CanShow',12],['t1l2CannotShow',12]])if(!t1l2Valid(id,n))return;ids.concat(['t1l2LimitedRewrite','t1l2CanShow','t1l2CannotShow']).forEach(id=>saveT1L2Field(id,byId(id).value.trim()));markT1L2('fourq');byId('t1l2FourQStatus').textContent='时空证据审查已保存';toast('时空证据审查已保存')};
