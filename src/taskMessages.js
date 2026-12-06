// Message actions are explicit task outcomes, independent of translated copy.
export function taskMessage(text,{task='closet',kind='info',actions=[]}={}){
 return {task,kind,text,actions:[...new Set(actions)]};
}
export function messagePage(task){return {generation:'studio',closet:'closet',history:'outfits',reset:null}[task]??null;}
export function generationIssue({heightValid,weatherReady,busy,eligibility}){
 if(!heightValid)return taskMessage('請先到個人設定填寫 80–250 cm 的身高，或清除身高。',{task:'generation',kind:'error',actions:['profile']});
 if(!weatherReady)return taskMessage('請先查詢地點天氣，或使用手動備用設定。',{task:'generation',kind:'error',actions:['weather']});
 if(busy)return taskMessage('圖片正在處理，請稍後再產生搭配。',{task:'generation',kind:'info'});
 if(!eligibility.canGenerate)return taskMessage(eligibility.missing.length?'目前穿著範圍缺少：'+eligibility.missing.join('、')+'。請補充或標記衣物，或調整穿著範圍。':'請確認指定衣物分類與款式是否符合穿著範圍。',{task:'generation',kind:'error',actions:eligibility.missing.length?['closet','profile']:['selection','profile']});
 return null;
}
