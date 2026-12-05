import test from 'node:test';
import assert from 'node:assert/strict';
import {interpretBrief,buildInspiration} from './stylingBrief.js';
import {buildRecommendation} from './recommendations.js';
import {outfitEligibility} from './outfitEligibility.js';
import {packOutfit,validHistoryEntry,restoreOutfit,historyApplication} from './outfitHistory.js';
const data={mode:'explore',customActivity:'復古主題聚會',customStyle:'復古',occasion:'日常出門',mood:'放鬆自在',weather:'晴朗',temperature:'25',environment:'一般情境',height:'',thermal:'一般',wear:'不限',shape:'自然',styleRange:'不限'};
test('自由描述可解釋映射，未知與否定需求不偽造語意理解',()=>{
 assert.equal(interpretBrief(data).occasion,'朋友聚會');assert.equal(interpretBrief(data).theme.name,'復古');
 assert.equal(interpretBrief({...data,customActivity:'不要戶外',customStyle:'不要復古'}).theme,undefined);
 assert.equal(interpretBrief({...data,customActivity:'不要戶外',customStyle:'不要復古'}).occasion,'日常出門');
 assert.match(interpretBrief({...data,customStyle:'銀河舞會',customActivity:''}).summary,/未辨識/);
});
test('空衣櫥可探索，兩套是不同概念且不冒充實物或自動傳送原始活動',()=>{
 assert.equal(outfitEligibility([],data,['missing']).canGenerate,true);
 assert.equal(outfitEligibility([],{...data,mode:'wardrobe'}).canGenerate,false);
 const a=buildInspiration(data),b=buildInspiration(data,1);assert.deepEqual(a.items,[]);assert.notDeepEqual(a.pieces,b.pieces);
 assert.ok(a.pieces.every(x=>x.item===null));assert.ok(a.searches.every(x=>!x.includes('主題聚會')));
 assert.ok(buildInspiration({...data,temperature:'10',weather:'下雨'}).pieces.some(x=>x.category==='外套'));
});
test('靈感紀錄可保存還原描述，套用不啟用舊天氣，非法空實物紀錄拒絕',()=>{
 const e=packOutfit({data,fixed:[],proposals:[0,1].map(v=>buildInspiration(data,v))},{weather:'晴朗',temperature:'25'});
 assert.equal(validHistoryEntry(e),true);assert.equal(restoreOutfit(e,[]).proposals[0].items.length,0);
 const applied=historyApplication(e);assert.equal(applied.customActivity,data.customActivity);assert.equal(applied.mode,'explore');assert.equal(applied.context.temperature,'');
 const corrupt=structuredClone(e);corrupt.result.data.mode='wardrobe';assert.equal(validHistoryEntry(corrupt),false);
 corrupt.result.data.mode='anything';assert.equal(validHistoryEntry(corrupt),false);
 e.result.data.customStyle='x'.repeat(201);assert.equal(validHistoryEntry(e),false);
});
test('自訂風格參與衣櫥選衣而非僅顯示輸入文字',()=>{
 const wardrobe=[{id:'a',name:'T恤',category:'上衣',subtype:'T恤',color:'#ffffff',reviewed:true},{id:'b',name:'襯衫',category:'上衣',subtype:'襯衫',color:'#ffffff',reviewed:true},{id:'c',name:'長褲',category:'下身',subtype:'長褲',color:'#aaaaaa',reviewed:true}];
 const p=buildRecommendation({...data,mode:'wardrobe',customStyle:'正式',customActivity:''},[],0,wardrobe);
 assert.ok(p.items.some(x=>x.id==='b'));assert.match(p.context,/俐落正式/);
});

test('明確風格欄優先於活動風格，同欄以出現順序選擇並回報其他方向',()=>{
 const brief=interpretBrief({...data,customStyle:'暗黑搭一點街頭',customActivity:'復古聚會'});
 assert.equal(brief.theme.name,'暗黑');assert.deepEqual(brief.alternatives,['街頭','復古']);
 assert.equal(interpretBrief({...data,customStyle:'復古',customActivity:'街頭派對'}).theme.name,'復古');
});
test('靈感厚薄遵循體感規則，高溫不推薦帽T且怕冷可攜薄外搭',()=>{
 const hot=buildInspiration({...data,customStyle:'街頭',temperature:'32'},1);
 assert.match(hot.pieces[0].label,/輕薄/);assert.ok(!hot.pieces.some(x=>/帽T|保暖/.test(x.label)));
 const sensitive=buildInspiration({...data,temperature:'20',thermal:'怕冷'});
 assert.match(sensitive.pieces[0].label,/保暖/);assert.ok(sensitive.pieces.some(x=>x.category==='外套'));
 const indoor=buildInspiration({...data,temperature:'32',environment:'室內冷氣'});
 assert.ok(indoor.pieces.some(x=>x.category==='外套'&&x.label==='輕便可脫外搭'));
});
