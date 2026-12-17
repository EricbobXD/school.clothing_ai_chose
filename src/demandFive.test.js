import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {buildRecommendation} from './recommendations.js';import {briefScore,interpretBrief,buildInspiration} from './stylingBrief.js';import {briefConfirmation} from './briefConfirmation.js';import {outfitReferenceSearches} from './outfitReferences.js';
const cases=JSON.parse(fs.readFileSync(new URL('../tools/fixtures/demand-five.json',import.meta.url)));const wardrobe=JSON.parse(fs.readFileSync(new URL('../tools/fixtures/issue11-synthetic.json',import.meta.url))).closet;
const base={mode:'wardrobe',occasion:'日常出門',mood:'放鬆自在',temperature:'25',weather:'晴朗',environment:'一般情境',height:'',thermal:'一般',wear:'不限',shape:'自然',styleRange:'不限',customStyle:''};
for(const c of cases)test(c.id+'：手動採用真正進入選衣，與等效條件結果一致',()=>{
 const data={...base,customActivity:c.text,briefOccasion:c.occasion,briefTheme:c.theme},equivalent={...base,customActivity:'',customStyle:c.theme,occasion:c.occasion};
 assert.equal(interpretBrief(data).occasion,c.occasion);assert.equal(interpretBrief(data).theme.name,c.theme);
 const types=interpretBrief(data).theme.types;assert.equal(briefScore({subtype:types[0]},data),4);assert.equal(briefScore({subtype:'不存在'},data),0);
 for(const v of [0,1]){const actual=buildRecommendation(data,[],v,wardrobe),expected=buildRecommendation(equivalent,[],v,wardrobe);assert.deepEqual(actual.items.map(x=>x.id),expected.items.map(x=>x.id));assert.deepEqual(actual.palette,expected.palette);assert.match(actual.context,/含手動修正/);}
 const links=outfitReferenceSearches(data);for(const link of links){const q=new URL(link.url).searchParams.get('q');assert.ok(q.includes(c.occasion)&&q.includes(c.theme));assert.ok(!q.includes(c.text));}
});
test('未執行排除與防水要求：保留反例，不偽造過濾或商品屬性',()=>{
 const data={...base,customActivity:'不要紅色，必須防水',briefTheme:'街頭'},red=wardrobe.filter(x=>['上衣','下身'].includes(x.category)).map(x=>({...x,color:'#cc0000'}));
 const report=briefConfirmation(data);assert.ok(report.unhandled.some(x=>x.text==='不要紅色'&&x.reason==='限制未執行'));assert.ok(report.unhandled.some(x=>x.text==='必須防水'&&x.reason==='限制未執行'));
 const p=buildRecommendation(data,[],0,red);assert.ok(p.items.some(x=>x.color==='#cc0000'));assert.deepEqual(p.items.map(x=>x.id),buildRecommendation({...data,customActivity:''},[],0,red).items.map(x=>x.id));
 const inspiration=buildInspiration({...data,mode:'explore'});assert.ok(inspiration.items.length===0);for(const output of [p,inspiration])assert.doesNotMatch(output.context,/已排除|已防水|保證防水/);
});
test('風格明確時移除相反預設文案；依備用風格時搜尋不復活原文風格',()=>{
 const data={...base,mood:'活力亮眼',customActivity:'聚餐，暗黑，必須防水',briefTheme:'暗黑',briefOccasion:'旅行'};
 assert.doesNotMatch(buildRecommendation(data,[],0,wardrobe).context,/選一個亮色/);
 for(const link of outfitReferenceSearches({...data,briefTheme:'default'})){const q=new URL(link.url).searchParams.get('q');assert.ok(q.includes('活力亮眼'));assert.doesNotMatch(q,/暗黑|防水|聚餐/);}
 const empty={...base,briefTheme:'復古'};assert.match(interpretBrief(empty).summary,/復古/);
});
