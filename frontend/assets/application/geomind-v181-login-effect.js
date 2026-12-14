(function(){
  'use strict';
  const heading=document.querySelector('.hero-heading-v46');
  const screen=document.getElementById('loginScreen');
  if(!heading||!screen)return;

  let frame=0,targetNear=0,targetX=0,targetY=0,currentNear=0,currentX=0,currentY=0;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function paint(){
    frame=0;
    currentNear+=(targetNear-currentNear)*.22;
    currentX+=(targetX-currentX)*.18;
    currentY+=(targetY-currentY)*.18;
    heading.style.setProperty('--ink-near',currentNear.toFixed(3));
    heading.style.setProperty('--ink-x',currentX.toFixed(3));
    heading.style.setProperty('--ink-y',currentY.toFixed(3));
    if(Math.abs(targetNear-currentNear)>.006||Math.abs(targetX-currentX)>.02||Math.abs(targetY-currentY)>.02)frame=requestAnimationFrame(paint);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  function reset(){targetNear=targetX=targetY=0;schedule()}
  function move(event){
    if(reduced?.matches||screen.classList.contains('hidden'))return reset();
    const rect=heading.getBoundingClientRect();
    const cx=Math.max(rect.left,Math.min(event.clientX,rect.right));
    const cy=Math.max(rect.top,Math.min(event.clientY,rect.bottom));
    const distance=Math.hypot(event.clientX-cx,event.clientY-cy);
    targetNear=Math.max(0,Math.min(1,1-distance/210));
    targetX=Math.max(-1,Math.min(1,(event.clientX-(rect.left+rect.width/2))/(rect.width*.58)))*targetNear;
    targetY=Math.max(-1,Math.min(1,(event.clientY-(rect.top+rect.height/2))/(rect.height*.76)))*targetNear;
    schedule();
  }
  screen.addEventListener('pointermove',move,{passive:true});
  screen.addEventListener('pointerleave',reset,{passive:true});
  window.addEventListener('blur',reset,{passive:true});
  reduced?.addEventListener?.('change',reset);

  window.geomindV181LoginAudit=function(){
    const title=heading.querySelector('.ink-title-v181');
    const background=getComputedStyle(screen).backgroundImage;
    return{
      version:'18.1',
      criticalStyleInHead:!!document.head.querySelector('#geomind-v181-login-critical'),
      titleCharacters:title?.querySelectorAll('.ink-char-v181').length||0,
      mainSubtitle:heading.querySelector('.ink-subtitle-main-v181')?.textContent.trim()||'',
      noteSubtitle:heading.querySelector('.ink-subtitle-note-v181')?.textContent.trim()||'',
      backgroundReady:background.includes('data:image/jpeg;base64,')||getComputedStyle(document.documentElement).getPropertyValue('--geomind-login-image-v181').includes('data:image/jpeg;base64,'),
      interactionReady:true
    };
  };
})();
