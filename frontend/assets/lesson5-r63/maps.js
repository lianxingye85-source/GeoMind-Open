/* Fixed-basemap normalized vectors. No image data is transmitted by this module. */
(() => {
  'use strict';
  const BASE = 'jiangsu-terrain-r60-2048x921';
  const SRC = '/assets/lesson5-r63/jiangsu-hd.jpg';
  const W = 2048, H = 921, NS = 'http://www.w3.org/2000/svg';
  const clone = x => JSON.parse(JSON.stringify(x));
  const blank = () => ({base:BASE, strokes:[]});
  function svgNode(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
    return n;
  }
  function strokeNode(s) {
    const points = s.points.map(([x,y]) => [x*W,y*H]);
    if (s.kind === 'point') return svgNode('circle',{cx:points[0][0],cy:points[0][1],r:7,fill:s.color,stroke:'#fff','stroke-width':2});
    return svgNode('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:s.color,'stroke-width':s.width||4,'stroke-linejoin':'round','stroke-linecap':'round','stroke-dasharray':s.kind==='dashed'?'14 10':'none'});
  }
  class Board {
    constructor(host, value, onChange, readonly=false) {
      this.host=host; this.value=clone(value||blank()); this.onChange=onChange;
      this.readonly=readonly; this.tool='solid';this.width=4; this.redoStack=[]; this.zoom=1; this.pan=[0,0];
      host.classList.add('l5-board');
      host.innerHTML=`<div class="l5-map-tools" role="toolbar" aria-label="地图工具">${readonly?'':`<button type="button" data-tool="solid" aria-pressed="true">实线</button><button type="button" data-tool="dashed" aria-pressed="false">虚线</button><button type="button" data-tool="point" aria-pressed="false">标点</button>`}<button type="button" data-tool="pan" aria-pressed="${readonly}">拖动画布</button><button type="button" data-map="out" aria-label="缩小地图">−</button><button type="button" data-map="in" aria-label="放大地图">＋</button><button type="button" data-map="fit">查看全图</button>${readonly?'':`<label class="l63-pen-width">粗细 <input type="range" min="1" max="18" value="4" data-map-width aria-label="画笔粗细"><b>4</b></label><button type="button" data-map="undo">撤销上一步</button><button type="button" data-map="redo">恢复上一步</button><button type="button" data-map="clear">清空此图</button>`}<span class="l5-map-scale"></span></div><div class="l5-map-viewport" tabindex="0" aria-label="江苏地势图；滚轮缩放，选择拖动画布可平移"><div class="l5-map-layer"><img src="${SRC}" alt="江苏高清地势图，学生在同一底图上标注路线" draggable="false"><svg viewBox="0 0 ${W} ${H}" aria-label="学生作图层"></svg></div></div><div class="l5-map-help">${readonly?'滚轮缩放，拖动查看，点“查看全图”复位。':'按住鼠标拖动绘线；滚轮缩放；选“拖动画布”移动地图。'}<span class="l5-map-error" role="status"></span></div>`;
      const width=host.querySelector('[data-map-width]');if(width)width.oninput=()=>{this.width=+width.value;width.nextElementSibling.textContent=width.value};this.viewport=host.querySelector('.l5-map-viewport'); this.layer=host.querySelector('.l5-map-layer'); this.svg=host.querySelector('svg');
      this.layer.style.width=W+'px'; this.layer.style.height=H+'px';
      if(readonly)this.tool='pan';
      host.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
        this.tool=b.dataset.tool;
        host.querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
        this.viewport.style.cursor=this.tool==='pan'?'grab':'crosshair';
      });
      host.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>{
        const a=b.dataset.map;
        if(a==='fit'){this.zoom=1;this.pan=[0,0];this.layout()}
        if(a==='in'||a==='out')this.scale(a==='in'?1.25:.8);
        if(a==='undo'&&this.value.strokes.length){this.redoStack.push(this.value.strokes.pop());this.commit(false)}
        if(a==='redo'&&this.redoStack.length){this.value.strokes.push(this.redoStack.pop());this.commit(false)}
        if(a==='clear'&&this.value.strokes.length&&confirm('清空当前图？其他方案和已提交的历史图仍会保留。')){this.redoStack.push(...this.value.strokes);this.value.strokes=[];this.commit(false)}
      });
      this.viewport.addEventListener('wheel',e=>{e.preventDefault();this.scale(e.deltaY<0?1.14:1/1.14,e.clientX,e.clientY)},{passive:false});
      this.viewport.addEventListener('pointerdown',e=>this.down(e));
      this.viewport.addEventListener('pointermove',e=>this.move(e));
      this.viewport.addEventListener('pointerup',e=>this.up(e));
      this.viewport.addEventListener('pointercancel',e=>this.up(e));
      this.viewport.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();this.scale(1.25)}if(e.key==='-'){e.preventDefault();this.scale(.8)}if(e.key==='0'){this.zoom=1;this.pan=[0,0];this.layout()}});
      this.observer=new ResizeObserver(()=>this.layout());this.observer.observe(this.viewport);
      this.paint();this.layout();
    }
    layout(){
      const w=this.viewport.clientWidth,h=this.viewport.clientHeight;if(!w||!h)return;
      this.fit=Math.min((w-16)/W,(h-16)/H);this.s=this.fit*this.zoom;
      this.x=(w-W*this.s)/2+this.pan[0];this.y=(h-H*this.s)/2+this.pan[1];
      this.layer.style.transform=`translate(${this.x}px,${this.y}px) scale(${this.s})`;
      this.host.querySelector('.l5-map-scale').textContent=Math.round(this.zoom*100)+'%';
    }
    scale(f,clientX,clientY){
      const r=this.viewport.getBoundingClientRect(),px=clientX===undefined?r.width/2:clientX-r.left,py=clientY===undefined?r.height/2:clientY-r.top;
      const old=this.zoom,next=Math.min(8,Math.max(.25,old*f)),actual=next/old;
      this.pan=[(this.pan[0]+r.width/2-px)*actual-r.width/2+px,(this.pan[1]+r.height/2-py)*actual-r.height/2+py];this.zoom=next;this.layout();
    }
    point(e){const r=this.layer.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(v=>+Math.max(0,Math.min(1,v)).toFixed(6))}
    down(e){
      if(e.button!==0||this.pointer!==undefined)return;
      const r=this.layer.getBoundingClientRect();if(this.tool!=='pan'&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))return;
      e.preventDefault();this.pointer=e.pointerId;this.viewport.setPointerCapture(e.pointerId);this.start=[e.clientX,e.clientY];this.startPan=[...this.pan];
      if(this.tool==='pan')return;
      if(this.value.strokes.length>=160){this.host.querySelector('.l5-map-error').textContent='笔画较多，请撤销不需要的标记。';this.pointer=undefined;return}
      this.draft={kind:this.tool,width:this.width,color:this.tool==='solid'?'#c52b30':this.tool==='dashed'?'#176d9b':'#106847',points:[this.point(e)]};this.draftNode=strokeNode(this.draft);this.svg.append(this.draftNode);
    }
    move(e){
      if(e.pointerId!==this.pointer)return;
      if(this.tool==='pan'){this.pan=[this.startPan[0]+e.clientX-this.start[0],this.startPan[1]+e.clientY-this.start[1]];this.layout();return}
      if(!this.draft||this.tool==='point')return;
      const p=this.point(e),q=this.draft.points.at(-1);
      if(Math.hypot((p[0]-q[0])*W,(p[1]-q[1])*H)<3)return;
      if(this.draft.points.length>=2000)return;
      this.draft.points.push(p);this.draftNode.setAttribute('points',this.draft.points.map(([x,y])=>`${x*W},${y*H}`).join(' '));
    }
    up(e){
      if(e.pointerId!==this.pointer)return;this.pointer=undefined;
      if(this.draft){if(this.draft.kind==='point'||this.draft.points.length>1){const count=this.value.strokes.reduce((n,s)=>n+s.points.length,0)+this.draft.points.length;if(count<=10000){this.value.strokes.push(this.draft);this.commit()}else this.host.querySelector('.l5-map-error').textContent='图形过密，请简化不必要的笔画。'}this.draft=null;this.paint()}
    }
    paint(){
      this.svg.replaceChildren(...this.value.strokes.map(strokeNode));
      if(this.readonly)return;
      this.host.querySelector('[data-map=undo]').disabled=!this.value.strokes.length;
      this.host.querySelector('[data-map=clear]').disabled=!this.value.strokes.length;
      this.host.querySelector('[data-map=redo]').disabled=!this.redoStack.length;
    }
    commit(clear=true){if(clear)this.redoStack=[];this.paint();this.onChange?.(clone(this.value))}
    set(value){this.value=clone(value||blank());this.redoStack=[];this.paint()}
    destroy(){this.observer.disconnect()}
  }
  let imagePromise;
  function thumbnail(value){
    const host=document.createElement('div');host.className='l5-thumbnail';
    const image=document.createElement('img');image.src=SRC;image.alt='共享地势底图与路线';image.loading='lazy';
    const svg=svgNode('svg',{viewBox:`0 0 ${W} ${H}`,'aria-hidden':'true'});
    svg.append(...value.strokes.map(strokeNode));host.append(image,svg);return host;
  }
  function loadImage(){return imagePromise??=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>{imagePromise=null;reject(Error('高清底图未加载，请检查网络后重试'))};img.src=SRC})}
  async function png(value){
    if(value?.base!==BASE)throw Error('底图版本不匹配，不能套用新图');
    const img=await loadImage(),c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,W,H);
    for(const s of value.strokes){ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.width||4;ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(s.kind==='dashed'?[14,10]:[]);ctx.beginPath();if(s.kind==='point'){ctx.arc(s.points[0][0]*W,s.points[0][1]*H,7,0,Math.PI*2);ctx.fill()}else{s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*W,y*H):ctx.moveTo(x*W,y*H));ctx.stroke()}}
    return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('图片生成失败')),'image/png'));
  }
  function zoom(value,title='作图预览'){
    const d=document.createElement('dialog');d.className='l5-dialog l5-image-dialog';const h=document.createElement('h2');h.textContent=title;const b=document.createElement('button');b.textContent='关闭 ×';b.onclick=()=>d.close();const host=document.createElement('div');d.append(b,h,host);document.body.append(d);d.showModal();const board=new Board(host,value,null,true);d.addEventListener('close',()=>{board.destroy();d.remove()},{once:true});
  }
  window.GeoMindLesson5Maps={BASE,SRC,W,H,Board,blank,png,thumbnail,zoom};
})();
