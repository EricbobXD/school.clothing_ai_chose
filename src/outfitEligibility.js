import {outerwearPlan} from './recommendationPolicy.js';
import {canCombine} from './garmentSchema.js';
import {matchesStyleRange} from './stylePreferences.js';
export function outfitEligibility(wardrobe, data, anchor = '') {
  if(data.mode==='explore')return {required:[],missing:[],advisories:['風格靈感不使用衣櫥或指定單品；款式仍須自行試穿確認。'],anchorInvalid:false,canGenerate:true};
  const required=['上衣','下身'];
  const missing=required.filter(category=>!wardrobe.some(item=>item.category===category&&matchesStyleRange(item,data.styleRange)));
  const ids=Array.isArray(anchor)?anchor:anchor?[anchor]:[];
  const fixed=ids.map(id=>wardrobe.find(item=>item.id===id));
  const anchorInvalid=!canCombine(fixed)||fixed.some(item=>!matchesStyleRange(item||{},data.styleRange));
  const outer=outerwearPlan(data);
  const advisories=outer.recommended&&!wardrobe.some(x=>x.category==='外套'&&matchesStyleRange(x,data.styleRange))?[outer.reason+'；目前沒有符合範圍的外套，可先生成並查看保暖提醒。']:[];
  return {required,missing,advisories,anchorInvalid,canGenerate:missing.length===0 && !anchorInvalid};
}
