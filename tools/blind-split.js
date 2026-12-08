import {createHash} from 'node:crypto';
import {EXPECTED_LABELS} from './blind-metrics.js';
export function planGroupedSplit(items,{calibrationFraction=.4,seed='blindset-v1'}={}){
 if(!items.length)throw Error('No new reviewed images to split.');
 if(!Number.isFinite(calibrationFraction)||calibrationFraction<=0||calibrationFraction>=1)throw Error('Calibration fraction must be between 0 and 1.');
 const parent=items.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
 const groups=new Map();items.forEach((item,i)=>{for(const key of [item.sourceGroup,...(item.productGroups||[])]){if(groups.has(key))parent[find(i)]=find(groups.get(key));else groups.set(key,i);}});
 const components=new Map();items.forEach((item,i)=>{const key=find(i);if(!components.has(key))components.set(key,[]);components.get(key).push(item);});
 if(components.size<2)throw Error('At least two independent source/product components are required.');
 const dimensions=['all',...EXPECTED_LABELS,...[...new Set(items.flatMap(x=>x.conditions))].sort()];
 const counts=rows=>Object.fromEntries(dimensions.map(k=>[k,k==='all'?rows.length:rows.filter(x=>x.expected===k||x.conditions.includes(k)).length]));
 const total=counts(items),selected=counts([]),calibration=[],holdout=[];
 const signature=rows=>createHash('sha256').update(seed+'|'+rows.map(x=>x.id).sort().join('|')).digest('hex');
 const chunks=[...components.values()].sort((a,b)=>b.length-a.length||signature(a).localeCompare(signature(b)));
 const cost=(chunk,include)=>dimensions.reduce((sum,key)=>{const n=selected[key]+(include?chunk[key]:0),target=total[key]*calibrationFraction;return sum+(n-target)**2/Math.max(total[key],1);},0);
 chunks.forEach((chunk,index)=>{const n=counts(chunk),last=index===chunks.length-1;const take=last&&!calibration.length?true:last&&!holdout.length?false:cost(n,true)<cost(n,false);(take?calibration:holdout).push(...chunk);if(take)for(const key of dimensions)selected[key]+=n[key];});
 const ids=new Set(calibration.map(x=>x.id)),planned=items.map(x=>({...x,split:ids.has(x.id)?'calibration':'holdout'}));
 return {items:planned,independentComponents:components.size,calibrationCount:calibration.length,holdoutCount:holdout.length,warnings:EXPECTED_LABELS.flatMap(label=>['calibration','holdout'].filter(split=>!planned.some(x=>x.expected===label&&x.split===split)).map(split=>`${split} has no ${label} samples`)),seed,calibrationFraction};
}
