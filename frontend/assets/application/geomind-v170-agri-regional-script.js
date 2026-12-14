const AGRI_REGIONAL_V17=Object.freeze({
 jiangsu_population:'/assets/28d754bf2ae5e284b56b.jpg',
 jiangsu_regions:'/assets/6c129221e23da123bf57.jpg',
 anhui_regions:'/assets/6a57883316780ff5db1d.jpg'
});
function installAgriRegionalSourcesV17(){
 const js=byId('agriJiangsuReveal')?.querySelector('img[data-agri-v17-asset="jiangsu_regions"]');if(js){js.src=AGRI_REGIONAL_V17.jiangsu_regions;js.loading='eager';js.onerror=()=>js.closest('.agri-image-stage')?.classList.add('inline-image-error-v12')}
 const ah=byId('agriAnhuiReveal')?.querySelector('img[data-agri-v17-asset="anhui_regions"]');if(ah){ah.src=AGRI_REGIONAL_V17.anhui_regions;ah.loading='eager';ah.onerror=()=>ah.closest('.agri-image-stage')?.classList.add('inline-image-error-v12')}
  // Original population-density tab remains in the source desk.
}
const showAgriImageV17=window.showAgriImage||showAgriImage;window.showAgriImage=function(group,page,btn){const r=showAgriImageV17(group,page,btn);const card=byId('agriJiangsuPopulationSourceV17');if(card)card.classList.toggle('hidden',!(group==='method'&&Number(page)===10));return r};
const loadAgriImagesV17=window.loadAgriImages||loadAgriImages;window.loadAgriImages=function(root=document){const r=loadAgriImagesV17(root);root.querySelectorAll('img[data-agri-v17-asset]').forEach(img=>{const key=img.dataset.agriV17Asset;if(AGRI_REGIONAL_V17[key]&&img.getAttribute('src')!==AGRI_REGIONAL_V17[key])img.src=AGRI_REGIONAL_V17[key]});installAgriRegionalSourcesV17();return r};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installAgriRegionalSourcesV17,{once:true});else setTimeout(installAgriRegionalSourcesV17,0);
