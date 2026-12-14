/* v4.5：历史地图大图切换 + 稳定的左键两点连线 */
function switchHistoricalMap(index, button){
  document.querySelectorAll('[data-stage1-map]').forEach((card,i)=>card.classList.toggle('active',i===index));
  document.querySelectorAll('.stage1-map-tab').forEach((tab,i)=>tab.classList.toggle('active',i===index));
  const active=document.querySelector('[data-stage1-map="'+index+'"]');
  if(active) active.scrollIntoView({behavior:'smooth',block:'nearest'});
}
const simpleStage1Pending={1935:null,1990:null};
function resizeSimpleStage1Canvas(canvas){
  if(!canvas)return;
  const rect=canvas.getBoundingClientRect();
  const dpr=Math.max(1,window.devicePixelRatio||1);
  const width=Math.max(1,Math.round(rect.width*dpr)),height=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;renderStage1Canvas(canvas.id.replace('canvas',''));}
}
function installSimpleStage1Canvas(id){
  const old=document.getElementById('canvas'+id);if(!old)return;
  const canvas=old.cloneNode(false);old.replaceWith(canvas);
  canvas.dataset.bound='simple-v45';
  const wrap=canvas.closest('.canvas-map-wrap');
  if(wrap){
    const ro=new ResizeObserver(()=>resizeSimpleStage1Canvas(canvas));ro.observe(wrap);
  }
  canvas.addEventListener('click',function(e){
    setActiveDrawing(id);
    stage1DrawState.mode='two-point';stage1DrawState.active=id;
    const r=canvas.getBoundingClientRect();
    const point={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
    if(!simpleStage1Pending[id]){
      simpleStage1Pending[id]=point;stage1DrawState.pending=point;
      document.getElementById('drawStatus').textContent=id+'年地图：第一个端点已设置，请在另一处左键单击第二个端点。';
    }else{
      stage1DrawState.maps[id]=[{mode:'two-point',color:'#e43f3f',points:[simpleStage1Pending[id],point]}];
      simpleStage1Pending[id]=null;stage1DrawState.pending=null;
      document.getElementById('drawStatus').textContent=id+'年地图：红色分界线已生成。满意后请点击“保存”，不满意可点击“重置”。';
    }
    renderStage1Canvas(id);
  });
  requestAnimationFrame(()=>resizeSimpleStage1Canvas(canvas));
}
function resetStage1Line(id){
  setActiveDrawing(id);
  simpleStage1Pending[id]=null;stage1DrawState.pending=null;stage1DrawState.maps[id]=[];
  saveField('stage1Drawing'+id,'');
  renderStage1Canvas(id);updateStage1DrawingButtons();
  const status=document.getElementById('drawStatus');if(status)status.textContent=id+'年地图已重置，请重新设置第一个端点。';
  toast(id+'年分界线已重置');
}
window.addEventListener('DOMContentLoaded',()=>{
  switchHistoricalMap(0,document.querySelector('.stage1-map-tab'));
  ['1935','1990'].forEach(installSimpleStage1Canvas);
});
