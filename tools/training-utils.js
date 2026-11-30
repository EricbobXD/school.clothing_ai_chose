export function seededRandom(seed){let state=seed>>>0;return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};}
export function shuffleSeeded(items,random){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
export function balancedExamples(rows,classCount,random){
 const buckets=Array.from({length:classCount},(_,i)=>rows.filter(r=>r.labelIndex===i));
 if(buckets.some(b=>!b.length))throw new Error('訓練資料缺少類別');
 const max=Math.max(...buckets.map(b=>b.length));return shuffleSeeded(buckets.flatMap(b=>{const shuffled=shuffleSeeded(b,random);return Array.from({length:max},(_,i)=>shuffled[i%shuffled.length]);}),random);
}
export function classificationMetrics(results,labels){
 const perClass=labels.map(label=>{const support=results.filter(r=>r.expected===label).length;const tp=results.filter(r=>r.expected===label&&r.predicted===label).length;const predicted=results.filter(r=>r.predicted===label).length;const precision=predicted?tp/predicted:0,recall=support?tp/support:0;return {label,support,correct:tp,predicted,precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0};});
 const supported=perClass.filter(r=>r.support);const correct=results.filter(r=>r.expected===r.predicted).length;
 return {count:results.length,correct,accuracy:results.length?correct/results.length:0,macroF1:supported.length?supported.reduce((s,r)=>s+r.f1,0)/supported.length:0,balancedAccuracy:supported.length?supported.reduce((s,r)=>s+r.recall,0)/supported.length:0,perClass,missingClasses:perClass.filter(r=>!r.support).map(r=>r.label)};
}
export function assertTrainingRecords(records){
 if(records.some(r=>!['train','validation'].includes(r.split)))throw new Error('測試資料不可參與訓練或驗證');
 for(const key of ['sha256','group']){const train=new Set(records.filter(r=>r.split==='train').map(r=>r[key]));if(records.some(r=>r.split==='validation'&&train.has(r[key])))throw new Error('訓練與驗證資料重疊');}
}
