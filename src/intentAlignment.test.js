import {occasions,canonicalOccasion,matchesOccasion} from './occasionTaxonomy.js';
import {packOutfit,validHistoryEntry} from './outfitHistory.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {interpretBrief,buildInspiration} from './stylingBrief.js';import {templateConditions} from './occasionTemplates.js';import {resolveProportion} from './proportionOptions.js';import {buildRecommendation} from './recommendations.js';
const base={temperature:'25',weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',environment:'一般情境',height:'',thermal:'一般',wear:'不限',shape:'自然',styleRange:'不限'};
test('重現：非正式不命中正式，否定後轉折仍讀到正向風格',()=>{
 assert.equal(interpretBrief({...base,customStyle:'非正式休閒'}).theme?.name,'柔和簡約');
 assert.equal(interpretBrief({...base,customStyle:'不要暗黑但想復古'}).theme?.name,'復古');
 assert.equal(interpretBrief({...base,customStyle:'不想正式，但是想街頭'}).theme?.name,'街頭');
});
test('重現：上課與正式會議範本使用衣物的同一場合',()=>{
 assert.equal(templateConditions('campus').occasion,'上學');assert.equal(templateConditions('formal').occasion,'正式會議');
 const wardrobe=[{id:'a',name:'上學上衣',category:'上衣',color:'#aaaaaa',reviewed:true,occasions:['上學']},{id:'b',name:'其他上衣',category:'上衣',color:'#aaaaaa',reviewed:true,occasions:['日常出門']},{id:'c',name:'下身',category:'下身',color:'#aaaaaa',reviewed:true}];
 const p=buildRecommendation({...base,...templateConditions('campus')},[],0,wardrobe);assert.ok(p.items.some(x=>x.id==='a'));
});
test('重現：探索中性與偏男款不擅自將裙子替換成褲子',()=>{
 const data={...base,customStyle:'復古'};for(const styleRange of ['不限','中性','偏男款','偏女款'])assert.equal(buildInspiration({...data,styleRange},1).pieces[1].label,'A 字裙');
});
test('重現：衣櫥缺件或範圍不足不改寫比例偏好',()=>{assert.equal(resolveProportion('凸顯腰線',[]),'凸顯腰線');assert.equal(resolveProportion('拉長比例',[],'中性'),'拉長比例');});

test('場合統一碼與別名共用，新舊場合均能生成與保存',()=>{
 assert.equal(canonicalOccasion('上課'),'上學');assert.equal(canonicalOccasion('會議／正式活動'),'正式會議');assert.equal(canonicalOccasion('__proto__'),undefined);assert.equal(matchesOccasion(['上學'],'日常上課'),true);assert.equal(matchesOccasion(['日常出門'],'上學'),false);
 for(const occasion of occasions){const data={...base,mode:'explore',occasion};const e=packOutfit({data,fixed:[],proposals:[0,1].map(v=>buildInspiration(data,v))},{weather:'晴朗',temperature:'25'});assert.equal(validHistoryEntry(e),true);}
});
test('否定與轉折不抹掉後段意圖，普通肯定與未知文字維持可預期',()=>{
 for(const [text,expected] of [['想復古但不要暗黑','復古'],['不要正式，不過想休閒','柔和簡約'],['不想暗黑，可是想街頭','街頭'],['正式','俐落正式'],['不要正式',undefined],['銀河舞會',undefined]])assert.equal(interpretBrief({...base,customStyle:text}).theme?.name,expected);
});
