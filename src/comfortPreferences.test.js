import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRecommendation} from './recommendations.js';
import {comfortPlan} from './comfortPreferences.js';
const base={temperature:25,weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然'};
const top=(id,thickness,fit='自然')=>({id,name:id,category:'上衣',thickness,fit,color:'#ffffff'});
test('體感影響厚薄，怕熱不覆蓋低溫保暖',()=>{
 assert.equal(comfortPlan({...base,thermal:'怕冷'}).targetThickness,'適中');
 assert.equal(comfortPlan({...base,thermal:'怕熱'}).targetThickness,'輕薄');
 assert.equal(comfortPlan({...base,temperature:10,thermal:'怕熱'}).targetThickness,'保暖');
 const wardrobe=[top('薄','輕薄'),top('中','適中')];
 assert.equal(buildRecommendation({...base,thermal:'怕冷'},[],0,wardrobe).items[0].id,'中');
 assert.equal(buildRecommendation({...base,thermal:'怕熱'},[],0,wardrobe).items[0].id,'薄');
});
test('穿著偏好調整排序，指定衣物保留並據實說明',()=>{
 const wardrobe=[top('合身衣','適中','合身'),top('寬鬆衣','適中','寬鬆')];
 const data={...base,wear:'偏寬鬆'};
 assert.equal(buildRecommendation(data,[],0,wardrobe).items[0].id,'寬鬆衣');
 const result=buildRecommendation(data,[wardrobe[0]],0,wardrobe);
 assert.equal(result.items[0].id,'合身衣');assert.match(result.weather,/採用其他版型/);
});
test('冷氣情境加入可穿脫外套，套疊仍須相容，缺外套不假稱已選入',()=>{
 const wardrobe=[top('內搭','適中'),{id:'外套',name:'外套',category:'外套',color:'#ffffff',thickness:'適中'}];
 const data={...base,environment:'室內冷氣'};
 assert.ok(buildRecommendation(data,[],0,wardrobe).items.some(item=>item.category==='外套'));
 assert.match(buildRecommendation(data,[],0,[wardrobe[0]]).weather,/未選入外套/);
 const layered=[{...top('內層','適中'),layering:'內層'},{...top('中層','適中'),layering:'中層'}];
 assert.equal(buildRecommendation(data,[],0,layered).items.length,2);
 assert.equal(buildRecommendation(data,[],0,[top('a','適中'),top('b','適中')]).items.length,1);
});
