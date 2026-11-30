export function preparationAction(eligibility,weatherReady,busy){
 if(busy)return {kind:'busy',label:'正在準備…'};
 if(eligibility.missing.length)return {kind:'closet',label:'前往衣櫥添衣'};
 if(!weatherReady)return {kind:'weather',label:'設定天氣'};
 if(eligibility.anchorInvalid)return {kind:'selection',label:'檢查指定單品'};
 return {kind:'generate',label:'產生穿搭'};
}
