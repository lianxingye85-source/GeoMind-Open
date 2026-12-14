/* CASE 002 · decade observations and signed-review snapshots, without UI state. */
(function(){
  'use strict';
  const YEARS=Object.freeze([2000,2010,2020]);
  function fieldForYear(year){return YEARS.includes(Number(year))?'t1l2Change'+Number(year):''}
  function comparisons(fields={}){return YEARS.map(year=>({from:year-10,to:year,field:fieldForYear(year),answer:String(fields[fieldForYear(year)]??'')}))}
  function missingComparison(fields={}){return comparisons(fields).find(row=>row.answer.trim().length<6)||null}
  function summary(rows){return (rows||[]).map(row=>`${row.from}—${row.to}年：${row.answer}`).join('\n\n')}
  function reportText(report){
    return `《CASE 002 胡焕庸线时空复核意见》\n\n全国人口分布\n${report.national||''}\n\n界线两侧内部变化\n${report.internal||''}\n\n下一步证据\n${report.nextEvidence||''}`+(report.factors?`\n\n补充：变化原因\n${report.factors}`:'')+(report.methodChange?`\n\n调查便签\n${report.methodChange}`:'')+(report.timelineComparisons?.length?`\n\n逐十年地图观察\n${summary(report.timelineComparisons)}`:'');
  }
  function documentFor(report,investigator){return {caseId:'CASE 002',heading:'字句落纸，复核留档',title:'胡焕庸线时空复核意见',text:reportText(report)+'\n\n调查员：'+String(investigator||'未署名'),stamp:'复核完成',status:'复核意见已签发。每一条发现，都有你的观察与思考。',backLabel:'回到已签发档案 →'}}
  function signedReviewRecord(current,report,archivedAt){
    if(!current||!current.topic1Lesson2||!report)throw Error('未找到待签发的复核意见。');
    if(['national','internal','nextEvidence'].some(key=>String(report[key]||'').trim().length<12))throw Error('请先生成完整的复核意见，再签发。');
    const next=JSON.parse(JSON.stringify(current)),d=next.topic1Lesson2,snapshot=JSON.parse(JSON.stringify(report));
    snapshot.signedAt=archivedAt;snapshot.schemaVersion='3.8';d.reviewReport=snapshot;d.signedReviewReport=snapshot;d.archiveCompleted=true;d.archivedAt=archivedAt;d.fields??={};d.fields.t1l2SubmittedAt=archivedAt;
    d.completed=Array.isArray(d.completed)?d.completed:[];if(!d.completed.includes('conclusion'))d.completed.push('conclusion');
    d.logs=Array.isArray(d.logs)?d.logs:[];d.logs.push({time:archivedAt,type:'review_signed',caseId:'CASE 002'});d.logs=d.logs.slice(-400);next.updatedAt=archivedAt;
    return {record:next,report:snapshot};
  }
  window.TimeSpaceReviewModel=Object.freeze({YEARS,fieldForYear,comparisons,missingComparison,summary,reportText,documentFor,signedReviewRecord,version:'3.8.0'});
})();
