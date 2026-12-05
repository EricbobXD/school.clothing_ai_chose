import test from 'node:test';import assert from 'node:assert/strict';
import {occasionTemplates,templateKeys,templateConditions,matchingTemplate,templateGuidance} from './occasionTemplates.js';
import {interpretBrief,buildInspiration} from './stylingBrief.js';import {packOutfit,historyApplication,restoreOutfit} from './outfitHistory.js';
const base={temperature:'25',weather:'晴朗',height:'175',thermal:'怕冷',wear:'偏寬鬆',shape:'自然',styleRange:'不限',mode:'explore'};
test('情境範本只更新本次五個條件；所有範本可被既有規則與紀錄接受',()=>{
 assert.equal(new Set(occasionTemplates.map(x=>x.id)).size,occasionTemplates.length);
 for(const template of occasionTemplates){const fields=templateConditions(template.id);assert.deepEqual(Object.keys(fields),templateKeys);assert.ok(template.tips.length>=2);const data={...base,...fields};assert.equal(interpretBrief(data).occasion,fields.occasion);assert.ok(interpretBrief(data).theme);assert.equal(matchingTemplate(data).id,template.id);const result={data,fixed:[],proposals:[0,1].map(v=>buildInspiration(data,v))};assert.ok(result.proposals.every(p=>p.context.includes(template.tips[0])));const entry=packOutfit(result,{weather:'晴朗',temperature:'25'});assert.equal(historyApplication(entry).context.temperature,'');assert.equal(restoreOutfit(entry,[]).data.customActivity,fields.customActivity);assert.equal(data.height,'175');}
});
test('自由修改後不誤認仍為範本，無效範本不產生部分條件',()=>{
 const data={...base,...templateConditions('campus')};assert.equal(templateGuidance({...data,customActivity:'我自己的活動'}),'');assert.equal(matchingTemplate({...data,mood:'活力亮眼'}),undefined);assert.throws(()=>templateConditions('missing'));
});
