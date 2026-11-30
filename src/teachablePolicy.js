// Scores are model outputs, not calibrated accuracy. Always require user confirmation.
export const MODEL_LABELS={'Pant.short':'下身','Pant.default':'下身','Pant.skirt':'下身',Shose:'鞋子','Shirt.outside':'外套','Shirt.default':'上衣','Other.decoration':'配件'};
export const MODEL_SUBTYPES={'Pant.short':'短褲','Pant.default':'長褲','Pant.skirt':'裙子'};
export const MODEL_POLICY={minScore:0.9,minMargin:0.2};
export function assessPredictions(predictions,modelVersion,policy=MODEL_POLICY){
 if(!Array.isArray(predictions)||predictions.length!==Object.keys(MODEL_LABELS).length)throw new Error('模型輸出分類數不符');
 const seen=new Set(),totals={};
 const fineCandidates=predictions.map(({className,probability})=>{
  if(!Object.hasOwn(MODEL_LABELS,className)||seen.has(className)||!Number.isFinite(probability)||probability<0||probability>1)throw new Error('模型輸出無效');
  seen.add(className);const category=MODEL_LABELS[className];totals[category]=(totals[category]||0)+probability;
  return {label:className,category,subtype:MODEL_SUBTYPES[className],score:probability};
 }).sort((a,b)=>b.score-a.score);
 if(Math.abs(Object.values(totals).reduce((a,b)=>a+b,0)-1)>.02)throw new Error('模型分數總和無效');
 const candidates=Object.entries(totals).map(([category,score])=>({category,score:Math.min(1,score)})).sort((a,b)=>b.score-a.score);
 const margin=candidates[0].score-candidates[1].score;
 const rule=policy.categoryRules?.[candidates[0].category]||policy;
 const accepted=!rule.manualOnly&&candidates[0].score>=rule.minScore&&margin>=rule.minMargin;
 const matching=fineCandidates.filter(c=>c.category===candidates[0].category),best=matching[0];
 const subtypeRule=policy.subtypeRules?.[best.subtype]||policy,denominator=policy.subtypeConditional?Math.max(candidates[0].score,1e-12):1;
 const subtypeScore=best.score/denominator;
 const subtypeAccepted=Boolean(accepted&&best.subtype&&!subtypeRule.manualOnly&&subtypeScore>=subtypeRule.minScore&&(best.score-(matching[1]?.score||0))/denominator>=subtypeRule.minMargin);
 return {category:accepted?candidates[0].category:undefined,assessment:{modelVersion,accepted,suggestedCategory:candidates[0].category,score:candidates[0].score,margin,candidates,fineCandidates,...(rule.reason?{confidenceReason:rule.reason}:{}),...(best.subtype?{suggestedSubtype:best.subtype,subtypeScore,subtypeAccepted}:{})}};
}
