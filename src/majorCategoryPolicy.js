import {temperatureScale} from './confidenceCalibration.js';
export const MAJOR_LABELS={Bottom:'下身',Shoes:'鞋子',Outer:'外套',Top:'上衣',Accessory:'配件'};
export function validateMajorMetadata(metadata){
 const labels=metadata?.labels;
 if(metadata?.task!=='major-category'||metadata.suggestionMode!=='user-confirmation'||!Array.isArray(labels)||labels.length!==5||new Set(labels).size!==5||labels.some(label=>!Object.hasOwn(MAJOR_LABELS,label)))throw Error('五大類模型格式不符');
 temperatureScale([.5,.5],metadata.temperature??1);
 return metadata;
}
export function assessMajorScores(raw,metadata){
 validateMajorMetadata(metadata);
 if(!Array.isArray(raw)||raw.length!==5||raw.some(p=>!Number.isFinite(p)||p<0||p>1)||Math.abs(raw.reduce((a,b)=>a+b,0)-1)>.02)throw Error('五大類模型輸出無效');
 const scores=temperatureScale(raw,metadata.temperature??1);
 const candidates=metadata.labels.map((label,i)=>({category:MAJOR_LABELS[label],score:scores[i]})).sort((a,b)=>b.score-a.score);
 // accepted means the candidate can be offered for explicit confirmation, not auto-classification.
 return {assessment:{modelVersion:metadata.modelName,accepted:true,confidenceReason:'candidate-requires-confirmation',suggestedCategory:candidates[0].category,score:candidates[0].score,margin:candidates[0].score-candidates[1].score,candidates,calibrated:(metadata.temperature??1)!==1}};
}
