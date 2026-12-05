import {categories,categoryPatch,dimensionFields,dimensionLabels,fitsFor,occasions,occasionsOf,normalizeGarment} from './garmentSchema.js';
import {garmentStyles} from './stylePreferences.js';
export const organizationFilters=[['all','全部資料'],['pending','分類待確認'],['style','缺款式'],['subtype','缺細分類'],['thickness','缺厚薄'],['fit','缺鬆緊'],['length','缺長度']];
export function garmentCompleteness(source){
 const item=normalizeGarment(source),clothing=['上衣','下身','外套'].includes(item.category);
 const fields=[['category','分類'],['styleCategory','款式'],['subtype','細分類'],...(clothing?[['fit','鬆緊'],['thickness','厚薄'],...dimensionFields(item.category).map(key=>[key,dimensionLabels[key]])]:[])];
 const missing=fields.filter(([key])=>!item[key]||['未分類','未設定'].includes(item[key])).map(([,label])=>label);
 return {missing,filled:fields.length-missing.length,total:fields.length};
}
export function matchesOrganizationFilter(source,filter){
 const item=normalizeGarment(source),clothing=['上衣','下身','外套'].includes(item.category);
 switch(filter){case 'pending':return !item.reviewed;case 'style':return item.styleCategory==='未設定';case 'subtype':return !item.subtype||item.subtype==='未設定';case 'thickness':return clothing&&(!item.thickness||item.thickness==='未設定');case 'fit':return clothing&&item.fit==='未設定';case 'length':return ['上衣','外套'].includes(item.category)?item.topLength==='未設定':item.category==='下身'&&item.bottomLength==='未設定';default:return true;}
}
export function searchGarments(items,{query='',category='全部',filter='all'}={}){
 const terms=query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 return items.filter(item=>{if(category!=='全部'&&category!==item.category||!matchesOrganizationFilter(item,filter))return false;
 const content=[item.name,item.category,item.subtype,item.styleCategory,item.fit,item.thickness,item.notes,item.color,item.secondaryColor,...dimensionFields(item.category).map(k=>item[k]),...occasionsOf(item)].filter(Boolean).join(' ').normalize('NFKC').toLocaleLowerCase();
 return terms.every(term=>content.includes(term));});
}
export function renamePatch(name){if(typeof name!=='string')throw Error('衣物名稱無效。');const clean=name.trim();if(!clean||clean.length>120)throw Error('衣物名稱請填寫 1–120 個字。');return {name:clean};}
export function organizationPatch(item,draft){
 const allowed=['category','styleCategory','fit','thickness','occasionMode','occasions'];
 if(!draft||Object.keys(draft).some(k=>!allowed.includes(k)))throw Error('批次修改含無效欄位。');
 const patch={};const category=draft.category||item.category;
 if(!categories.includes(category))throw Error('分類無效。');
 if(draft.category&&draft.category!==item.category)Object.assign(patch,categoryPatch(category),{reviewed:false});
 if(draft.styleCategory){if(!garmentStyles.includes(draft.styleCategory))throw Error('款式無效。');patch.styleCategory=draft.styleCategory;}
 if(draft.fit){if(!fitsFor(category).includes(draft.fit))throw Error(`「${item.name}」的分類不支援這個鬆緊選項。`);patch.fit=draft.fit;}
 if(draft.thickness){if(!['未設定','適中','輕薄','保暖'].includes(draft.thickness))throw Error('厚薄無效。');patch.thickness=draft.thickness;}
 if(draft.occasionMode&&draft.occasionMode!=='keep'){
  if(!['append','replace','clear'].includes(draft.occasionMode)||!Array.isArray(draft.occasions)||draft.occasions.some(x=>!occasions.includes(x)))throw Error('適用場合無效。');
  if(draft.occasionMode==='append'&&!draft.occasions.length)throw Error('請至少選擇一個要新增的場合。');
  patch.occasions=draft.occasionMode==='clear'?[]:[...new Set([...(draft.occasionMode==='append'?occasionsOf(item):[]),...draft.occasions])];patch.occasion='不限';
 }
 return patch;
}
