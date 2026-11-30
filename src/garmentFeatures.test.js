import test from 'node:test';
import assert from 'node:assert/strict';
import {canCombine,occasionsOf,fitsFor} from './garmentSchema.js';
import {analyzeColors} from './dominantColor.js';
import {outfitEligibility} from './outfitEligibility.js';
import {buildRecommendation} from './recommendations.js';
import {exportWardrobe,parseWardrobeBackup} from './wardrobeBackup.js';
test('白衣上的紅色裝飾優先於中性色陰影作為輔色',()=>{
 const pixels=Uint8ClampedArray.from([...Array(70).fill([255,255,255,255]),...Array(20).fill([210,210,210,255]),...Array(10).fill([180,20,25,255])].flat());
 const analysis=analyzeColors(pixels);assert.equal(analysis.primary,'#ffffff');assert.equal(analysis.secondary,'#b41419');
 assert.equal(analyzeColors(Uint8ClampedArray.from(Array(20).fill([255,255,255,255]).flat())).secondary,null);
});
test('同類異層可組合；重複層、未設定與多件下身不能組合',()=>{
 const a={id:'a',category:'上衣',layering:'內層'},b={id:'b',category:'上衣',layering:'中層'};
 assert.ok(canCombine([a,b]));assert.ok(!canCombine([a,{...b,layering:'內層'}]));assert.ok(!canCombine([a,{...b,layering:undefined}]));assert.ok(!canCombine([{...a,category:'下身'},{...b,category:'下身'}]));
 const wardrobe=[a,b,{id:'c',category:'下身'}];assert.ok(outfitEligibility(wardrobe,{temperature:22},['a','b','c']).canGenerate);
 const proposal=buildRecommendation({temperature:22,weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然'},[a,b],0,wardrobe);assert.equal(proposal.items.length,3);assert.equal(proposal.pieces.filter(p=>p.category==='上衣').length,2);
});
test('場合複選相容舊資料，版型依分類限制',()=>{assert.deepEqual(occasionsOf({occasion:'上班通勤'}),['上班通勤']);assert.deepEqual(occasionsOf({occasions:[],occasion:'上班通勤'}),[]);assert.ok(!fitsFor('上衣').includes('高腰'));assert.ok(!fitsFor('下身').includes('高腰'));});
test('新標籤與主輔色可備份還原',async()=>{
 const item={id:'x',name:'測試',category:'上衣',subtype:'襯衫',fit:'合身',thickness:'輕薄',occasion:'不限',occasions:['上班通勤','婚禮宴會'],layering:'中層',color:'#ffffff',secondaryColor:'#cc2222',blob:new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})};
 const [result]=parseWardrobeBackup(await exportWardrobe([item]));for(const field of ['subtype','layering','secondaryColor'])assert.equal(result[field],item[field]);assert.deepEqual(result.occasions,item.occasions);
});
