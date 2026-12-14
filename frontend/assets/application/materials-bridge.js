window.geomindV14ImageAudit=function(){
  const expected={
    'ag2-map-initial':'admin','ag2-map-revision':'admin','ag2-map-zoning':'admin',
    'ag2-stage2-map':'natural','ag2-stage3-map':'natural',
    'ag2-history-map':'agriculture','ag2-check-agri-map':'agriculture',
    'ag2-check-pop-map':'population'
  };
  const items=Object.entries(expected).map(([id,asset])=>{
    const img=document.querySelector('#'+id+' img');
    return {id,asset,found:!!img,embedded:!!img?.src?.startsWith('data:image/jpeg;base64,'),
      mapped:img?.dataset?.ag2Asset===asset,sha256:img?.dataset?.ag2SourceSha256||''};
  });
  return {version:'14.0',items,passed:items.every(x=>x.found&&x.embedded&&x.mapped),
    uniqueAssets:[...new Set(items.map(x=>x.asset))]};
};
window.geomindV13ImageAudit=window.geomindV14ImageAudit;
