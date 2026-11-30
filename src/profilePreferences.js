import {normalizeGarment} from './garmentSchema.js';
export function matchesPreference(item,shape){
 item=normalizeGarment(item);
 if(item.category!=='下身')return false;
 if(['拉長比例','凸顯腰線'].includes(shape))return item.waist==='高腰';
 return shape==='平衡肩線'&&(item.silhouette==='直筒'||item.fit==='寬鬆');
}
export function heightGuidance(height){
 if(height===''||height==null)return '填寫身高後，會在搭配結果提供衣長、袖長與褲長的試穿提醒。';
 const value=Number(height);
 if(!Number.isFinite(value)||value<80||value>250)return '請填寫 80–250 cm 的身高。';
 const note=value<160?'可優先試穿九分下身，避免褲腳堆疊。':value>=180?'試穿時留意袖長、褲長與肩線，選擇活動自在的尺寸。':'試穿時確認上衣下襬位置與褲腳長度，讓活動與坐下時都自在。';
 return `${value} cm · ${note} 身高不等同服裝尺寸，仍需參考單品實際尺寸。`;
}
export function preferenceSummary(shape,wardrobe,fixed=[]){
 if(shape==='自然')return '穿搭效果不特別指定，並參考你的穿著偏好。';
 const count=wardrobe.filter(item=>matchesPreference(item,shape)).length;
 const target=shape==='平衡肩線'?'直筒或寬鬆下身':'高腰下身';
 const pinned=fixed.find(item=>item.category==='下身');
 const note=pinned&&!matchesPreference(pinned,shape)?' · 保留你的指定單品':'';
 return `優先推薦${target} · 目前符合 ${count} 件${note}`;
}
export function preferenceStatus(shape,wardrobe){
 return wardrobe.some(item=>matchesPreference(item,shape))?'已選擇此效果，將提高符合衣物的推薦優先度':'已記錄偏好，待補充衣物標籤';
}

export function proportionDetails(shape,wardrobe){
 const descriptions={自然:'依天氣、場合與穿著偏好搭配。',平衡肩線:'優先直筒或寬鬆下身，平衡上下輪廓。',凸顯腰線:'優先高腰下身，搭配收腰或紮衣建議。',拉長比例:'優先高腰下身，建議上短下長與上下色彩延續。'};
 const count=wardrobe.filter(item=>matchesPreference(item,shape)).length;
 return {description:descriptions[shape] || descriptions.自然,count,basis:shape==='平衡肩線'?'直筒／寬鬆下身':'高腰下身',limitation:shape==='拉長比例'?'目前僅依高腰標籤篩選；衣長未填時僅提供穿法建議；色彩延續需對照實際搭配。':'',status:count?'已有標籤可參考，實際選用會兼顧天氣與指定單品。':'已記錄偏好，待補充衣物標籤。'};
}
