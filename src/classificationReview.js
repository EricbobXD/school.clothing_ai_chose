import {garmentStyles} from './stylePreferences.js';
import {categories,categoryPatch,subtypes,subtypesFor,fitsFor,dimensions,dimensionFields,layers,occasions,normalizeGarment} from './garmentSchema.js';
export function automaticCategory(prediction){
 const a=prediction?.assessment;
 return a?.accepted&&categories.includes(a.suggestedCategory)&&a.suggestedCategory!=='未分類'?{category:a.suggestedCategory}:{};
}
export function confirmedClassificationBatch(items,drafts){
 return items.map(item=>{
  const draft=drafts[item.id];
  const patch=typeof draft==='string'?{category:draft}:draft||{};
  const category=patch.category??item.category;
  if(!categories.includes(category)||category==='未分類')throw Error('請先為每件衣物選擇分類。');
  const base={...item,...(category===item.category?{}:categoryPatch(category))},fields={category};
  const choices={styleCategory:garmentStyles,subtype:['未設定',...subtypesFor(category,base.subtype)],fit:fitsFor(category),thickness:['未設定','適中','輕薄','保暖'],layering:['上衣','外套'].includes(category)?layers:['不可套疊'],...Object.fromEntries(dimensionFields(category).map(key=>[key,dimensions[key]]))};
  for(const [key,options] of Object.entries(choices))if(patch[key]!=null){if(!options.includes(patch[key]))throw Error('衣物細項含有無效選項。');fields[key]=patch[key];}
  if(patch.occasions!=null){if(!Array.isArray(patch.occasions)||patch.occasions.some(value=>!occasions.includes(value)))throw Error('適用場合含有無效選項。');fields.occasions=[...new Set(patch.occasions)];fields.occasion='不限';}
  if(patch.notes!=null){if(typeof patch.notes!=='string'||patch.notes.length>1000)throw Error('備註最多 1000 字。');fields.notes=patch.notes;}
  return normalizeGarment({...base,...fields,reviewed:true});
 });
}
