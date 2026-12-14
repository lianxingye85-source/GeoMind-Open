/* Display-only formatter: original student records remain unchanged. */
(function(root){
'use strict';
const labels={choice:'迁移方向',reason:'判断理由',missing:'待查证据',sealedAt:'封存时间',recordedAt:'记录时间',createdAt:'创建时间',updatedAt:'更新时间',submittedAt:'提交时间',type:'证据类型',title:'材料名称',observation:'观察记录',hasMap:'地图保存状态',source:'资料来源',note:'补充说明',notes:'证据说明',text:'记录内容',answer:'回答',question:'问题',prompt:'提问',user:'学生提问',ai:'助手回答',name:'姓名或名称',direction:'迁移方向',relation:'证据关系',badge:'调查员身份',sealed:'封存状态',selected:'所选证据',feedback:'核验反馈',evidence:'证据',conclusion:'结论',judgment:'判断',time:'记录时间',date:'日期',score:'得分',status:'状态',value:'记录值',label:'项目',year:'年份',cited:'引用材料',explanation:'解释',support:'支持依据',risk:'风险',limitations:'适用范围',next:'下一步查证',confidence:'判断把握',isRead:'阅读状态',completed:'完成状态'};
const enums={population:'人口',traffic:'交通',transport:'交通',precipitation:'降水',rainfall:'降水',rain:'降水',terrain:'地形',topography:'地形',support:'相互支持',supportive:'相互支持',risk:'提示风险',conflict:'彼此矛盾',contradiction:'彼此矛盾',done:'已完成',completed:'已完成',pending:'待完成',draft:'草稿',sealed:'已封存'};
Object.assign(labels,{population:'人口图',transport:'交通图',terrain:'地形图',rainfall:'降水图',national:'全国尺度',internal:'两侧内部变化',factors:'原因解释',nextEvidence:'继续调查的证据',methodChange:'调查经验',initialChoice:'最初判断',recommendation:'迁移建议',revision:'判断修订',uncertainty:'仍待核验',referenceType:'引用地图',referenceNote:'引用说明',aiAnswer:'助手建议',aiQuestion:'学生问题',aiAction44:'补证计划',aiResponse:'下一步查证',firstSnapshot:'首份封存记录',boundaryVerdict:'证词是否充分',boundaryClues:'待查要素',personalConfirmedAt:'方案保存时间',aiReviewedAt:'协查时间',investigator:'调查员',signedAt:'签发时间',confirmedAt:'确认时间',inference:'解释与推断',lean:'证据倾向',nickname:'昵称',code:'组别',order:'入组顺序',joinedAt:'入组时间',mode:'协查方式',aiMode:'协查方式',initialObservation:'初始观察',initialReason:'初始理由',timelineComparisons:'时间对比记录',period:'时间范围',from:'起始年份',to:'结束年份',evidenceCard:'证据卡',aiDecision:'对助手建议的判断',decision:'处理意见',verdict:'判断',rating:'评价',evidenceSnapshot:'已引用地图的观察'});
const internal=/^(?:.*Signature|signature|token|session|schemaVersion|version|requestId|generatedQuestion44|aiReviewSignature|personalSignature|eventId|mapId|assetId)$/;
function parsed(value){if(typeof value!=='string')return value;let t=value.trim().replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i,'$1');for(let i=0;i<3;i++){if(!/^[\[{\"]/.test(t))break;try{const x=JSON.parse(t);if(typeof x==='string'){t=x;continue}if(x&&typeof x==='object')return x;break}catch(_){break}}return value;}
function label(key,index){return labels[key]||(/[\u3400-\u9fff]/.test(key)?key:'补充记录'+(index+1));}
function scalar(v,key){
 if(v===null||v===undefined||v==='')return '';
 if(typeof v==='boolean'){if(key==='hasMap')return v?'已保存地图':'未保存地图';if(key==='sealed')return v?'已封存':'未封存';return v?'是':'否'}
 let t=String(v);
 if(key==='aiQuestion')t=t.split('\n\n请用高中地理范围内的知识回答')[0];
 if(key==='source'&&/^(classroom-v\d+|local-v\d+|case\d+.*)$/.test(t))return '课堂调查记录';
 if(['mode','aiMode'].includes(key))return ({ai:'调查助手建议',local:'课堂线索提示',classroom:'课堂协作',manual:'自主记录'})[t]||'调查记录';
 if(/^(?:sealedAt|recordedAt|createdAt|updatedAt|submittedAt|time|date)$/.test(key)&&/^\d{4}-\d\d-\d\dT/.test(t)&&!Number.isNaN(Date.parse(t)))return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(t))+'（北京时间）';
 if(['type','relation','status','selected','referenceType'].includes(key)||(!key&&Object.hasOwn(enums,t)))return enums[t]||t;
 return t;
}
function format(value,key='',depth=0){
 const v=parsed(value);
 if(v===null||v===undefined)return '';
 if(typeof v!=='object')return scalar(v,key);
 if(depth>24)return '记录内容层级较多，请展开原始记录查看。';
 if(Array.isArray(v)){
  if(v.length&&v.every(x=>x&&typeof x==='object'&&(Array.isArray(x.pts)||Array.isArray(x.points))))return '已保存'+v.length+'项绘图记录';
  return v.map((x,i)=>{const out=format(x,key,depth+1);return out&&(x&&typeof parsed(x)==='object'?'第'+(i+1)+'条记录\n'+out:out)}).filter(Boolean).join(v.some(x=>x&&typeof parsed(x)==='object')?'\n\n':'、');
 }
 return Object.entries(v).filter(([k])=>!internal.test(k)).map(([k,x],i)=>{const out=format(x,k,depth+1);return out?label(k,i)+'：'+(out.includes('\n')?'\n':'')+out:''}).filter(Boolean).join('\n');
}
const api={format,parsed};if(typeof module==='object'&&module.exports)module.exports=api;else root.GeoMindAnswerText32=api;
})(typeof window==='undefined'?this:window);
