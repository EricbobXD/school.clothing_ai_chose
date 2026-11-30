import {subtypes,occasions,layers,dimensions,dimensionFields,normalizeGarment} from './garmentSchema.js';
const options = {
  category:['上衣','下身','外套','鞋子','配件'],
  fit:['自然','合身','寬鬆','直筒','高腰','低腰','A字','喇叭'],
  thickness:['適中','輕薄','保暖'],
  occasion:['不限','日常出門','上班通勤','朋友聚會','約會時光','戶外走走'],
};
export function normalizePrediction(prediction) {
  if (!prediction || typeof prediction !== 'object') throw new Error('無效的辨識結果');
  const result = {};
  for(const [field,values] of Object.entries(options)) {
    if(values.includes(prediction[field])) result[field]=prediction[field];
  }
  if(/^#[0-9a-f]{6}$/i.test(prediction.color || '')) result.color=prediction.color;
  if(typeof prediction.notes==='string') result.notes=prediction.notes.slice(0,1000);
  if(!result.category) throw new Error('辨識結果缺少有效分類');

  if(subtypes[result.category]?.includes(prediction.subtype))result.subtype=prediction.subtype;
  if(Array.isArray(prediction.occasions))result.occasions=[...new Set(prediction.occasions.filter(value=>occasions.includes(value)))];
  if(['上衣','外套'].includes(result.category)&&layers.includes(prediction.layering))result.layering=prediction.layering;
  for(const field of dimensionFields(result.category)){if(dimensions[field].includes(prediction[field]))result[field]=prediction[field];}
  return normalizeGarment(result);
}
// Inject a trusted adapter when a model provider is chosen. No network requests
// are made by default. Adapter receives the original Blob and returns fields
// accepted by normalizePrediction. Credentials belong on a backend.
export async function classifyGarment(file,adapter) {
  if(!adapter) return {status:'not-configured',fields:{}};
  try {
    const prediction=await adapter(file);
    if(prediction?.assessment)return {status:prediction.assessment.accepted?'suggested':'uncertain',fields:{},assessment:prediction.assessment};
    return {status:'predicted',fields:normalizePrediction(prediction),...(prediction.assessment?{assessment:prediction.assessment}:{})};
  } catch {
    return {status:'failed',fields:{}};
  }
}
