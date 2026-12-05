export function comfortPlan(data){
 const hasTemperature=data.temperature!==''&&data.temperature!=null&&Number.isFinite(Number(data.temperature));
 const temperature=hasTemperature?Number(data.temperature):22,actualCold=hasTemperature&&temperature<18||data.weather==='寒冷';
 const adjustment=(data.thermal==='怕冷'?-3:data.thermal==='怕熱'?3:0)+(data.environment==='室內冷氣'?-2:0);
 const target=temperature+adjustment;
 return {actualCold,targetThickness:actualCold||target<18?'保暖':target>=25?'輕薄':'適中',layer:actualCold||data.environment==='室內冷氣'||data.thermal==='怕冷'&&temperature<26};
}
export function matchesWear(item,wear){return ['上衣','下身','外套'].includes(item.category)&&(wear==='偏合身'?item.fit==='合身':wear==='偏寬鬆'?item.fit==='寬鬆':false);}
export function comfortExplanation(data,items,wardrobe){
 const notes=[];
 if(data.thermal==='怕冷')notes.push('依怕冷偏好提高保暖單品與可增減層次的優先度。');
 if(data.thermal==='怕熱')notes.push('依怕熱偏好提高輕薄單品的優先度；寒冷時仍優先保暖。');
 if(data.environment==='室內冷氣')notes.push(items.some(item=>item.category==='外套')?'室內冷氣情境：已搭配可穿脫外套。':'室內冷氣情境：建議攜帶可穿脫薄外套，衣櫥目前未選入外套。');
 if(data.environment==='戶外活動')notes.push('戶外活動情境：優先保留活動空間；晴天留意防曬，雨天留意防滑。');
 if(['偏合身','偏寬鬆'].includes(data.wear)){
 const matches=items.filter(item=>matchesWear(item,data.wear));
 notes.push(matches.length?`穿著${data.wear}：本套選用${matches.map(item=>item.name).join('、')}。`:wardrobe.some(item=>matchesWear(item,data.wear))?`穿著${data.wear}：本套綜合天氣與指定單品，採用其他版型。`:`穿著${data.wear}：衣櫥尚無相符版型標籤，可在衣櫥補充。`);
 }
 return notes.join(' ');
}
