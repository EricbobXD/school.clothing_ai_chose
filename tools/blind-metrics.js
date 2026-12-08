export const GARMENT_LABELS=['Bottom','Shoes','Outer','Top','Accessory'];
export const EXPECTED_LABELS=[...GARMENT_LABELS,'NonGarment','MultiGarment'];
export function validateBlindItems(items,knownHashes=new Set()){
 const errors=[],ids=new Set(),hashes=new Set(),groups=new Map();
 for(const item of items){
  if(!item.id||ids.has(item.id))errors.push('Missing/duplicate id: '+item.id);ids.add(item.id);
  if(!EXPECTED_LABELS.includes(item.expected))errors.push('Invalid label: '+item.id);
  if(!['calibration','holdout'].includes(item.split))errors.push('Invalid split: '+item.id);
  if(item.reviewed!==true||typeof item.source!=='string'||!item.source.trim()||typeof item.sourceGroup!=='string'||!item.sourceGroup.trim())errors.push('Unreviewed provenance: '+item.id);
  if(!Array.isArray(item.conditions)||!item.conditions.length||item.conditions.some(c=>!['flat','hanging','worn','complexBackground','nonGarment','multiGarment'].includes(c)))errors.push('Missing/invalid conditions: '+item.id);
  const count=item.expected==='NonGarment'?item.targetCount===0:item.expected==='MultiGarment'?Number.isInteger(item.targetCount)&&item.targetCount>=2:item.targetCount===1;
  if(!count)errors.push('Invalid targetCount: '+item.id);
  if(item.expected==='NonGarment'&&!item.conditions?.includes('nonGarment')||item.expected==='MultiGarment'&&!item.conditions?.includes('multiGarment')||GARMENT_LABELS.includes(item.expected)&&item.conditions?.some(c=>['nonGarment','multiGarment'].includes(c)))errors.push('Label/condition mismatch: '+item.id);
  if(!/^[a-f0-9]{64}$/.test(item.sha256||'')||hashes.has(item.sha256))errors.push('Invalid/duplicate image hash: '+item.id);hashes.add(item.sha256);
  if(knownHashes.has(item.sha256))errors.push('Previously exposed image: '+item.id);
  if(item.productGroups!=null&&(!Array.isArray(item.productGroups)||item.productGroups.some(g=>typeof g!=='string'||!g.trim())))errors.push('Invalid productGroups: '+item.id);
  for(const group of [item.sourceGroup,...(Array.isArray(item.productGroups)?item.productGroups:[])].filter(Boolean)){
   if(groups.has(group)&&groups.get(group)!==item.split)errors.push('Group crosses splits: '+group);groups.set(group,item.split);
  }
 }
 return {ready:items.length>0&&!errors.length,errors,images:items.length,groups:groups.size};
}
const ratio=(a,b)=>b?a/b:null;
export function evaluateDecisions(rows,policy=null){
 const matrix=Object.fromEntries(EXPECTED_LABELS.map(label=>[label,Object.fromEntries([...GARMENT_LABELS,'Reject'].map(pred=>[pred,0]))]));
 const evaluated=rows.map(row=>{
  if(!EXPECTED_LABELS.includes(row.expected)||!Array.isArray(row.scores)||row.scores.length!==5||row.scores.some(x=>!Number.isFinite(x)||x<0||x>1)||Math.abs(row.scores.reduce((a,b)=>a+b,0)-1)>.02)throw Error('Invalid prediction: '+row.id);
  const ranked=row.scores.map((score,index)=>({score,label:GARMENT_LABELS[index]})).sort((a,b)=>b.score-a.score),top=ranked[0],margin=top.score-ranked[1].score;
  const rule=policy?.categoryRules?.[top.label]||policy;
  if(rule&&(!Number.isFinite(rule.minScore)||!Number.isFinite(rule.minMargin)||rule.minScore<0||rule.minScore>1||rule.minMargin<0||rule.minMargin>1))throw Error('Invalid threshold rule: '+top.label);
  const accepted=rule?!rule.manualOnly&&top.score>=rule.minScore&&margin>=rule.minMargin:row.accepted;
  if(typeof accepted!=='boolean')throw Error('Missing decision: '+row.id);
  const predicted=accepted?top.label:'Reject',correct=top.label===row.expected;
  matrix[row.expected][predicted]++;return {...row,top1:top.label,predicted,accepted,correct,margin};
 });
 const garments=evaluated.filter(x=>GARMENT_LABELS.includes(x.expected)),accepted=evaluated.filter(x=>x.accepted);
 const perClass=GARMENT_LABELS.map(label=>{const actual=garments.filter(x=>x.expected===label),rawPred=evaluated.filter(x=>x.top1===label),pred=accepted.filter(x=>x.predicted===label),tp=pred.filter(x=>x.expected===label).length;return {label,support:actual.length,acceptedPredictions:pred.length,truePositive:tp,precision:ratio(tp,pred.length),recall:ratio(tp,actual.length),top1Precision:ratio(rawPred.filter(x=>x.expected===label).length,rawPred.length),top1Recall:ratio(actual.filter(x=>x.correct).length,actual.length)};});
 return {count:rows.length,sourceGroups:new Set(rows.map(x=>x.sourceGroup)).size,garmentCount:garments.length,top1Accuracy:ratio(garments.filter(x=>x.correct).length,garments.length),acceptedCount:accepted.length,acceptedAccuracy:ratio(accepted.filter(x=>x.correct).length,accepted.length),coverage:ratio(accepted.length,rows.length),garmentCoverage:ratio(garments.filter(x=>x.accepted).length,garments.length),perClass,missingClasses:GARMENT_LABELS.filter(l=>!garments.some(x=>x.expected===l)),ood:['NonGarment','MultiGarment'].map(label=>{const subset=evaluated.filter(x=>x.expected===label),n=subset.filter(x=>x.accepted).length;return {label,count:subset.length,falseAccepted:n,falseAcceptanceRate:ratio(n,subset.length),rejectionRate:ratio(subset.length-n,subset.length)};}),confusion:matrix,rows:evaluated};
}
export function compareReports(baseline,candidate){
 if(!baseline.eligibleForBlindComparison||!candidate.eligibleForBlindComparison||baseline.split!=='holdout'||candidate.split!=='holdout')throw Error('Only sealed holdout reports may be compared.');
 if(baseline.datasetDigest!==candidate.datasetDigest||baseline.pipelineDigest!==candidate.pipelineDigest)throw Error('Dataset or preprocessing pipeline mismatch.');
 const a=evaluateDecisions(baseline.predictions,baseline.policy),b=evaluateDecisions(candidate.predictions,candidate.policy);
 const index=new Map(a.rows.map(r=>[r.id,r]));if(!a.count||index.size!==a.count||new Set(b.rows.map(r=>r.id)).size!==b.count||a.count!==b.count||b.rows.some(r=>!index.has(r.id)||index.get(r.id).sha256!==r.sha256||index.get(r.id).expected!==r.expected))throw Error('Unpaired predictions.');
 const holdoutGroups=new Set(b.rows.flatMap(r=>[r.sourceGroup,...(r.productGroups||[])]));
 if([baseline,candidate].some(r=>r.policy?.calibrationGroups?.some(g=>holdoutGroups.has(g))))throw Error('Calibration groups overlap holdout.');
 return {baseline:a,candidate:b,wrongToRight:b.rows.filter(r=>r.correct&&!index.get(r.id).correct).length,rightToWrong:b.rows.filter(r=>!r.correct&&index.get(r.id).correct).length,note:'Accept means offering a category candidate for confirmation; it is not automatic classification. Small, correlated source groups limit conclusions.'};
}
