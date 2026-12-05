export const garmentStyles=['未設定','男款','女款','中性'];
export const styleRanges=['不限','偏男款','偏女款','中性'];
export function normalizeStyleRange(value){return styleRanges.includes(value)?value:'不限';}
export function matchesStyleRange(item,range){
 range=normalizeStyleRange(range);
 return range==='不限'||(range==='偏男款'?['男款','中性']:range==='偏女款'?['女款','中性']:['中性']).includes(item.styleCategory);
}
export function recommendationLimitations(items,wardrobe,data){
 const notes=['搭配不合預期時，可能與模型辨識誤差、衣櫥選擇有限，或衣物款式、版型、厚薄與套疊定位未設定有關。請先核對衣物資料，並依實際試穿調整。'];
 const pending=items.filter(item=>!item.reviewed).length;
 if(pending)notes.push(`本套有 ${pending} 件衣物尚未人工確認，請先檢查自動分類。`);
 const unset=items.filter(item=>!item.styleCategory||item.styleCategory==='未設定').length;
 if(unset)notes.push(`本套有 ${unset} 件未標記男款／女款／中性，目前依「不限」範圍搭配，無法判斷是否符合你的款式偏好。`);
 const thin=items.filter(item=>!item.thickness||item.thickness==='未設定').length;
 if(thin)notes.push(`本套有 ${thin} 件厚薄未設定，請自行確認體感與保暖。`);
 if(['上衣','下身'].some(category=>wardrobe.filter(item=>item.category===category&&matchesStyleRange(item,data.styleRange)).length<2))notes.push('符合穿著範圍的上衣或下身選擇較少，搭配變化有限，可補充衣物或調整範圍。');
 return notes;
}

export const styleRangeLabel=value=>({'偏男款':'僅男款／中性','偏女款':'僅女款／中性','中性':'僅中性'}[value]||'不限');
