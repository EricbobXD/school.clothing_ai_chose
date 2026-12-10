export const BODY_REFERENCE_KEY='yixu-body-style-reference-v1';
export const COLOR_FAMILIES={earth:'暖調大地',blue:'藍灰清爽',mono:'黑白灰'};
export function normalizeBodyReference(value){
 if(!value||value.version!==1||value.source!=='browser-pose-outline'||value.confirmed!==true||value.clothingSelfConfirmed!==true||!['upper','lower','balanced'].includes(value.outline)||!['shorter','neutral'].includes(value.axis)||!Number.isFinite(Date.parse(value.createdAt)))return null;
 return {version:1,source:value.source,confirmed:true,clothingSelfConfirmed:true,outline:value.outline,axis:value.axis,createdAt:value.createdAt,colorFamily:Object.hasOwn(COLOR_FAMILIES,value.colorFamily)?value.colorFamily:'earth'};
}
export function readBodyReference(storage){try{return normalizeBodyReference(JSON.parse(storage.getItem(BODY_REFERENCE_KEY)));}catch{return null;}}
export function bodyReferenceData(reference){const r=normalizeBodyReference(reference);return r?{bodyOutline:r.outline,bodyAxis:r.axis,bodyReferenceAt:r.createdAt,bodyReferenceVersion:'1',colorFamily:r.colorFamily}:{};}
export function hasBodyReference(data){return ['upper','lower','balanced'].includes(data?.bodyOutline)&&['shorter','neutral'].includes(data?.bodyAxis)&&data.bodyReferenceVersion==='1'&&Number.isFinite(Date.parse(data.bodyReferenceAt))&&Object.hasOwn(COLOR_FAMILIES,data.colorFamily);}
export function bodyPalette(data,fallback){
 if(!hasBodyReference(data))return [...fallback];
 if(data.colorConstraint==='dark'){
  if(data.shape==='拉長比例'||data.bodyAxis==='shorter')return ['#242424','#303030','#555555'];
  return data.bodyOutline==='lower'?['#474747','#242424','#666666']:data.bodyOutline==='upper'?['#242424','#474747','#666666']:['#383838','#242424','#555555'];
 }
 const colors={earth:['#57473d','#c9b28b','#f4eee4'],blue:['#263f50','#a8bcc7','#f1f5f6'],mono:['#303030','#a9a9a9','#f3f3f3']}[data.colorFamily];
 if(data.shape==='拉長比例'||data.bodyAxis==='shorter')return {earth:['#685748','#796654','#c9b28b'],blue:['#304c60','#3d5b70','#a8bcc7'],mono:['#393939','#4b4b4b','#b9b9b9']}[data.colorFamily];
 if(data.bodyOutline==='upper')return colors;
 if(data.bodyOutline==='lower')return [colors[2],colors[0],colors[1]];
 return [colors[1],colors[0],colors[2]];
}
export function bodyStyleNote(data){
 if(!hasBodyReference(data))return '';
 const direction=data.shape==='拉長比例'||data.bodyAxis==='shorter'?'可試上短下長、上下近似色，降低腰部色彩斷點。':data.bodyOutline==='upper'?'若想平衡上身份量，可試深色上衣與較淺下身。':data.bodyOutline==='lower'?'若想增加上身存在感，可試淺色上衣與深色下身。':'可試中明度上衣、深色下身，或依喜好交換。';
 return `${direction} 色群採「${data.colorConstraint==='dark'?'黑灰深色層次（本次暗黑風格優先）':COLOR_FAMILIES[data.colorFamily]}」，依你選擇的色系與穿法規則整理，不是膚色鑑定或身材定型。`;
}
export function bodyColorScore(item,data,palette){
 if(!hasBodyReference(data))return 0;const index={'上衣':0,'外套':0,'下身':1,'鞋子':2}[item.category];if(index==null||!/^#[\da-f]{6}$/i.test(item.color||''))return 0;
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));return -Math.hypot(...rgb(item.color).map((v,i)=>v-rgb(palette[index])[i]))/85;
}
