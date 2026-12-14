(function(){
'use strict';
const $=id=>document.getElementById(id),mode=()=>Number(typeof currentLesson!=='undefined'?currentLesson:0),record=()=>typeof data!=='undefined'?data:null;
const courses={2:'专题二·第一课时',6:'专题四·第一课时'};
const supported=()=>Boolean(courses[mode()]);
const state={open:false,mounted:false,shell:null,home:null,focus:null,owner:null,drag:null,course:null,cancelMount:null};
const store=(course=mode())=>{const d=record();if(!d)return null;d.lessonAI??={};return d.lessonAI[courses[course]]??={history:[],offlineContinues:0}};
function persistDraft(){if(!state.open||state.owner!==record())return;const s=store(state.course);if(s)s.floatingDraftV45=$('chatInput')?.value||'';if(typeof currentRole!=='undefined'&&currentRole==='student')window.save?.()}
function focusWithoutScroll(el){if(el?.isConnected&&!el.closest('.hidden,[hidden]'))el.focus({preventScroll:true})}
function clampPosition(){const panel=$('case45FloatingAI');if(!panel||!panel.style.left)return;const rect=panel.getBoundingClientRect();panel.style.left=Math.max(8,Math.min(parseFloat(panel.style.left)||8,window.innerWidth-rect.width-8))+'px';panel.style.top=Math.max(8,Math.min(parseFloat(panel.style.top)||8,window.innerHeight-rect.height-8))+'px'}
function open(){
 if(!supported()||!window.GeoMindV45?.guard(mode()))return false;mount();const panel=$('case45FloatingAI');if(!panel)return false;
 window.GeoMindReadingDrawer?.close(false);
 if(state.open){focusWithoutScroll($('chatInput'));return true}
 const shell=document.querySelector('#page-ai .ai-shell');if(!shell)return false;
 state.course=mode();state.owner=record();state.focus=document.activeElement;state.home=document.createComment('case45-floating-ai-home');shell.before(state.home);state.shell=shell;
 $('case45FloatingAIBody').append(shell);panel.dataset.course=String(mode());panel.hidden=false;state.open=true;
 window.seedChat?.();window.GeoMindV44?.teacherLabels?.();
 const input=$('chatInput');if(input){input.value=store()?.floatingDraftV45||'';window.autoGrow?.(input)}
 if($('mainSendBtn')?.disabled&&!$('aiTyping'))window.setTyping?.();
 clampPosition();
 // Older Chromium may keep the native editor hidden after the lesson pane moves.
 // Finish mounting it in the visible panel before focusing. Keep the actual input.
 if(input){
  const display=input.style.display;
  input.style.display='none';
  const restore=()=>{input.style.display=display;state.cancelMount=null};
  const frame=requestAnimationFrame(()=>{
   restore();
   if(state.open&&state.shell===shell&&(document.activeElement===state.focus||document.activeElement===document.body))focusWithoutScroll(input);
  });
  state.cancelMount=()=>{cancelAnimationFrame(frame);restore()};
 }
 return true;
}
function close(options={}){
 if(!state.open)return;state.cancelMount?.();persistDraft();state.open=false;
 const panel=$('case45FloatingAI');panel.hidden=true;
 if(state.shell){if(state.home?.parentNode)state.home.parentNode.insertBefore(state.shell,state.home.nextSibling);else $('page-ai')?.append(state.shell)}
 state.home?.remove();state.home=null;state.shell=null;state.drag=null;
 if(options.restoreFocus!==false&&state.owner===record())focusWithoutScroll(state.focus);
 state.focus=null;
}
function leave(){
 if(state.open)close({restoreFocus:false});
 // The shared conversation elements must be ready before another lesson moves them.
 if(state.owner){if($('chatInput'))$('chatInput').value='';if($('mainSendBtn'))$('mainSendBtn').disabled=false;window.clearTyping?.();state.owner=null}
}
function canFocus(input){if(supported())return state.open&&state.owner===record()&&$('case45FloatingAI')?.contains(document.activeElement);return !!input?.isConnected&&!input.closest('.hidden,[hidden]')}
function mount(){
 if(state.mounted)return;if(!$('page-ai'))return;state.mounted=true;
 document.body.insertAdjacentHTML('beforeend','<aside id="case45FloatingAI" role="dialog" aria-modal="false" aria-labelledby="case45FloatingAITitle" hidden><header id="case45FloatingAIHeader"><div><h2 id="case45FloatingAITitle">案卷调查助手</h2><p>边看材料，边问问题</p></div><button type="button" id="case45CloseAI" aria-label="关闭案卷调查助手，继续当前页面">关闭 ×</button></header><div id="case45FloatingAIBody"></div></aside>');
 $('case45CloseAI').addEventListener('click',()=>close());
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.open){e.preventDefault();e.stopImmediatePropagation();close()}},true);
 document.addEventListener('click',e=>{if(!supported())return;const trigger=e.target.closest('[data-case43-action="ai"],.nav-btn[data-page="ai"]');if(trigger){e.preventDefault();e.stopImmediatePropagation();open()}},true);
 document.addEventListener('input',e=>{if(e.target.id==='chatInput'&&state.open)persistDraft()});
 const show=window.showPage;if(show)window.showPage=function(page,...args){if(page==='ai'&&supported())return open();if(page==='teacher')leave();return show.call(this,page,...args)};
 for(const name of ['enterCourse','enterAgriLesson2','enterDefenseLesson','openCourseHub','logout','enterPlatform','teacherReturnDashboardV11']){const old=window[name];if(old)window[name]=function(...args){leave();return old.apply(this,args)}}
 const setMode=window.setLessonMode;if(setMode)window.setLessonMode=function(n,...args){if(state.course!==Number(n))leave();return setMode.call(this,n,...args)};
 const send=window.sendChat;if(send)window.sendChat=function(...args){const owner=record(),s=supported()?store():null;if(s)s.floatingDraftV45='';const result=send.apply(this,args);if(record()===owner&&s&&typeof currentRole!=='undefined'&&currentRole==='student')window.save?.();return result};
 const head=$('case45FloatingAIHeader');
 head.addEventListener('pointerdown',e=>{if(e.button!==0||mode()===6||e.target.closest('button')||window.innerWidth<650)return;const r=$('case45FloatingAI').getBoundingClientRect();state.drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};head.setPointerCapture?.(e.pointerId);e.preventDefault()});
 head.addEventListener('pointermove',e=>{if(!state.drag)return;const panel=$('case45FloatingAI');panel.style.right='auto';panel.style.bottom='auto';panel.style.left=state.drag.left+e.clientX-state.drag.x+'px';panel.style.top=state.drag.top+e.clientY-state.drag.y+'px';clampPosition()});
 const endDrag=()=>{state.drag=null};head.addEventListener('pointerup',endDrag);head.addEventListener('pointercancel',endDrag);
 window.addEventListener('resize',()=>{if(window.innerWidth<650){const panel=$('case45FloatingAI');for(const p of ['left','right','top','bottom'])panel.style[p]=''}else clampPosition()});
 new MutationObserver(()=>{if(state.open&&(state.course!==mode()||state.owner!==record()||!$('courseHub')?.classList.contains('hidden')||$('platform')?.classList.contains('hidden')))leave()}).observe($('platform'),{attributes:true,subtree:true,attributeFilter:['class']});
}
window.GeoMindFloatingAIV45={open,close,mount,isOpen:()=>state.open,canFocus};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
