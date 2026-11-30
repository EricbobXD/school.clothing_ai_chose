import {MODEL_LABELS} from './teachablePolicy.js';
export const CATEGORY_ORDER=['下身','鞋子','外套','上衣','配件'];
export const FINE_ORDER=Object.keys(MODEL_LABELS);
export function temperatureScale(scores,temperature=1){
 if(!Number.isFinite(temperature)||temperature<.2||temperature>10||!scores.length||scores.some(s=>!Number.isFinite(s)||s<0)||scores.every(s=>s===0))throw new Error('無效信心校準設定');
 const logs=scores.map(s=>Math.log(Math.max(s,1e-12))/temperature),max=Math.max(...logs),exp=logs.map(s=>Math.exp(s-max)),total=exp.reduce((a,b)=>a+b,0);return exp.map(s=>s/total);
}
export function decomposeScores(scores){
 const bottom=scores[0]+scores[1]+scores[2];return {category:[bottom,scores[3],scores[4],scores[5],scores[6]],bottom:bottom>0?scores.slice(0,3).map(s=>s/bottom):[1/3,1/3,1/3]};
}
export function calibratedScores(scores,calibration){
 const parts=decomposeScores(scores),category=temperatureScale(parts.category,calibration.categoryTemperature),bottom=temperatureScale(parts.bottom,calibration.bottomTemperature);
 return [...bottom.map(s=>s*category[0]),...category.slice(1)];
}
function nll(rows,t){return rows.length?rows.reduce((sum,r)=>sum-Math.log(Math.max(temperatureScale(r.scores,t)[r.expectedIndex],1e-12)),0)/rows.length:0;}
export function fitTemperature(rows){
 if(!rows.length)return {temperature:1,count:0,beforeNll:0,afterNll:0};
 let best=1,loss=nll(rows,1);
 for(let i=0;i<=100;i++){const t=Math.exp(Math.log(.5)+(Math.log(5)-Math.log(.5))*i/100),candidate=nll(rows,t);if(candidate<loss){loss=candidate;best=t;}}
 return {temperature:best,count:rows.length,beforeNll:nll(rows,1),afterNll:loss};
}
export function learnClassThresholds(rows,labels,{targetPrecision=.9,minClassSupport=10,minAccepted=6}={}){
 return Object.fromEntries(labels.map((label,index)=>{
  const support=rows.filter(r=>r.expectedIndex===index).length;
  const predictions=rows.map(r=>{const sorted=r.scores.map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score);return {correct:r.expectedIndex===index,top:sorted[0],margin:sorted[0].score-sorted[1].score};}).filter(r=>r.top.i===index);
  let best;
  if(support>=minClassSupport)for(const score of [.75,.8,.85,.9,.925,.95,.975,.99])for(const margin of [.1,.15,.2,.3,.4]){
   const selected=predictions.filter(r=>r.top.score>=score&&r.margin>=margin),correct=selected.filter(r=>r.correct).length,precision=selected.length?correct/selected.length:0;
   if(selected.length>=minAccepted&&precision>=targetPrecision&&(!best||selected.length>best.accepted||selected.length===best.accepted&&precision>best.precision))best={minScore:score,minMargin:margin,accepted:selected.length,correct,precision};
  }
  return [label,{manualOnly:!best,support,...(best||{minScore:1,minMargin:1,accepted:0,correct:0,precision:null}),reason:support<minClassSupport?'insufficient-calibration-samples':best?'calibration-target-met':'no-reliable-threshold'}];
 }));
}
export function fitCalibration(rows){
 const categories=rows.map(r=>({scores:decomposeScores(r.scores).category,expectedIndex:CATEGORY_ORDER.indexOf(MODEL_LABELS[r.expected])}));
 const bottoms=rows.filter(r=>r.expected.startsWith('Pant.')).map(r=>({scores:decomposeScores(r.scores).bottom,expectedIndex:FINE_ORDER.indexOf(r.expected)}));
 const categoryFit=fitTemperature(categories),bottomFit=fitTemperature(bottoms);
 const categoryRules=learnClassThresholds(categories.map(r=>({...r,scores:temperatureScale(r.scores,categoryFit.temperature)})),CATEGORY_ORDER);
 const subtypeRules=learnClassThresholds(bottoms.map(r=>({...r,scores:temperatureScale(r.scores,bottomFit.temperature)})),['短褲','長褲','裙子']);
 return {version:1,categoryTemperature:categoryFit.temperature,bottomTemperature:bottomFit.temperature,categoryFit,bottomFit,suggestionPolicy:{minScore:.9,minMargin:.2,categoryRules,subtypeRules,subtypeConditional:true},targetPrecision:.9,minClassSupport:10,minAccepted:6,source:'held-out-calibration-only',note:'Threshold precision is in-sample calibration evidence, not guaranteed accuracy under a different image source.'};
}
export function validateCalibration(c){
 if(c?.version!==1||c.source!=='held-out-calibration-only')throw new Error('模型校準格式不符');
 temperatureScale([.5,.5],c.categoryTemperature);temperatureScale([.5,.5],c.bottomTemperature);
 for(const [labels,rules] of [[CATEGORY_ORDER,c.suggestionPolicy?.categoryRules],[['短褲','長褲','裙子'],c.suggestionPolicy?.subtypeRules]])for(const label of labels){const rule=rules?.[label];if(!rule||typeof rule.manualOnly!=='boolean'||![rule.minScore,rule.minMargin].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw new Error('模型類別門檻不符');}
 return c;
}
