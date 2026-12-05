export const PROFILE_DEFAULTS={height:'',thermal:'一般',wear:'不限',shape:'自然',styleRange:'不限'};
const KEY='yixu-personal-settings-v1';
export function normalizeProfile(value){
 const source=value&&typeof value==='object'?value:{};
 return {height:source.height!==''&&source.height!=null&&Number.isFinite(Number(source.height))&&Number(source.height)>=80&&Number(source.height)<=250?String(source.height):'',thermal:['怕冷','一般','怕熱'].includes(source.thermal)?source.thermal:'一般',wear:['偏合身','不限','偏寬鬆'].includes(source.wear)?source.wear:'不限',shape:['自然','平衡肩線','凸顯腰線','拉長比例'].includes(source.shape)?source.shape:'自然',styleRange:['不限','偏男款','偏女款','中性'].includes(source.styleRange)?source.styleRange:'不限'};
}
export function readProfile(storage){try{return normalizeProfile(JSON.parse(storage.getItem(KEY)));}catch{return {...PROFILE_DEFAULTS};}}
export function writeProfile(storage,profile){try{storage.setItem(KEY,JSON.stringify(normalizeProfile(profile)));return true;}catch{return false;}}
export function profileCaption({height,thermal,wear,shape}){return [thermal!=='一般'&&thermal,wear!=='不限'&&wear,shape!=='自然'&&shape,height&&height+' cm'].filter(Boolean).join(' · ')||'依預設搭配';}
export function profileImpact({thermal,wear,shape},environment){
 const parts=[];
 if(wear!=='不限')parts.push(wear==='偏合身'?'優先合身版型':'優先寬鬆版型');
 if(shape!=='自然')parts.push(shape==='平衡肩線'?'優先直筒或寬鬆下身':'優先高腰下身');
 if(thermal!=='一般')parts.push(thermal==='怕冷'?'增加保暖與可增減層次':'優先輕薄透氣');
 if(parts.length&&environment==='室內冷氣')parts.push('冷氣房加可穿脫外層');
 return parts.join('，');
}
