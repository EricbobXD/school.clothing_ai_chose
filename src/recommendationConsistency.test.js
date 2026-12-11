import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRecommendation,replaceRecommendationItem} from './recommendations.js';
import {outfitEligibility} from './outfitEligibility.js';
import {availableProportions,resolveProportion} from './proportionOptions.js';
import {canCombine} from './garmentSchema.js';
import {packOutfit,restoreOutfit} from './outfitHistory.js';
const data={temperature:'25',weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然',height:'',thermal:'一般',wear:'不限',environment:'一般情境',styleRange:'不限'};
const item=(id,category,patch={})=>({id,name:id,category,color:'#cccccc',fit:'自然',thickness:'適中',reviewed:true,...patch});
const basics=[item('top','上衣'),item('bottom','下身')];
test('28度雨天沒有外套仍可生成；不假稱缺外套或防水',()=>{
 const d={...data,temperature:'28',weather:'下雨'};assert.equal(outfitEligibility(basics,d).canGenerate,true);
 const p=buildRecommendation(d,[],0,[...basics,item('puffer','外套',{thickness:'保暖'})]);assert.equal(p.items.some(x=>x.category==='外套'),false);assert.equal(p.missing.includes('外套'),false);assert.match(p.weather,/防滑/);
});
test('低溫缺外套可生成，但結果顯示未選入的保暖缺件與風險',()=>{
 const d={...data,temperature:'10'};assert.equal(outfitEligibility(basics,d).canGenerate,true);
 const p=buildRecommendation(d,[],0,basics);assert.ok(p.missing.includes('外套'));assert.ok(p.warnings.some(x=>/保暖外層.*未選入/.test(x)));
});
test('天氣適配先於確認狀態，同等條件優先已確認；不足才採用未確認並說明',()=>{
 const pending=item('pending','上衣',{reviewed:false,fit:'寬鬆'}),checked=item('checked','上衣');
 const p=buildRecommendation({...data,wear:'偏寬鬆'},[],0,[pending,checked,basics[1]]);assert.equal(p.items[0].id,'checked');
 const fallback=buildRecommendation(data,[],0,[pending,basics[1]]);assert.ok(fallback.limitations.some(x=>/尚未人工確認/.test(x)));
 const cold=buildRecommendation({...data,temperature:'10'},[],0,[{...checked,thickness:'輕薄'},{...pending,thickness:'保暖'},basics[1]]);assert.equal(cold.items[0].id,'pending');
});
test('配件依情境選用，不自動加入未知配件或日常圍巾；指定仍保留提醒',()=>{
 const scarf=item('scarf','配件',{subtype:'圍巾'}),unknown=item('unknown','配件'),hat=item('hat','配件',{subtype:'帽子'});
 assert.equal(buildRecommendation(data,[],0,[...basics,scarf,unknown,hat]).items.length,2);
 assert.ok(buildRecommendation({...data,environment:'戶外活動'},[],0,[...basics,hat]).items.some(x=>x.id==='hat'));
 const pinned=buildRecommendation(data,[scarf],0,[...basics,scarf]);assert.ok(pinned.items.some(x=>x.id==='scarf'));assert.ok(pinned.warnings.some(x=>/指定或替換的配件/.test(x)));
});
test('受限範圍不足只改變可用性，不重設比例偏好',()=>{
 const wardrobe=[item('female-high','下身',{styleCategory:'女款',waist:'高腰'}),item('male-straight','下身',{styleCategory:'男款',silhouette:'直筒'})];
 assert.deepEqual(availableProportions(wardrobe,'偏男款'),['自然','平衡肩線']);assert.equal(resolveProportion('拉長比例',wardrobe,'偏男款'),'拉長比例');assert.ok(availableProportions(wardrobe,'偏女款').includes('凸顯腰線'));
});
test('第二套有合適替代才更換一至兩件，固定單品不動',()=>{
 const wardrobe=[...basics,item('top2','上衣'),item('bottom2','下身')];
 const first=buildRecommendation(data,[basics[1]],0,wardrobe),second=buildRecommendation(data,[basics[1]],1,wardrobe);
 assert.notDeepEqual(second.items.map(x=>x.id),first.items.map(x=>x.id));assert.ok(second.items.some(x=>x.id==='bottom'));assert.ok(second.warnings.some(x=>/與提案一相比/.test(x)));assert.ok(canCombine(second.items));
});
test('只有基本兩件或替代更有風險時，第二套不硬湊差異',()=>{
 const p=buildRecommendation(data,[],1,basics);assert.ok(p.warnings.some(x=>/相同衣物/.test(x)));
 const cold={...data,temperature:'10'},wardrobe=[item('warm','上衣',{thickness:'保暖'}),item('thin','上衣',{thickness:'輕薄'}),basics[1]];
 const second=buildRecommendation(cold,[],1,wardrobe);assert.equal(second.items[0].id,'warm');assert.ok(second.warnings.some(x=>/相同衣物/.test(x)));
});
test('兩套皆不違反範圍、套疊與指定限制，確認衣物足夠不為變化選未確認',()=>{
 const wardrobe=[...basics.map(x=>({...x,styleCategory:'男款'})),item('pending','上衣',{styleCategory:'男款',reviewed:false}),item('female','上衣',{styleCategory:'女款'})];
 for(const v of [0,1]){const p=buildRecommendation({...data,styleRange:'偏男款'},[],v,wardrobe);assert.ok(p.items.every(x=>x.reviewed));assert.ok(p.items.every(x=>x.styleCategory==='男款'));assert.ok(canCombine(p.items));}
 assert.throws(()=>buildRecommendation(data,[basics[0],item('other','上衣')],0,wardrobe),/衝突/);
});
test('單件替換會檢查整套範圍，保留其他單品並重新產生天氣提醒',()=>{
 const wardrobe=[...basics,item('thin','上衣',{thickness:'輕薄'})],d={...data,temperature:'10'};
 const p=buildRecommendation(d,[],0,wardrobe),after=replaceRecommendationItem(d,p.items,'top','thin',wardrobe);assert.equal(after.items[1].id,'bottom');assert.ok(after.warnings.some(x=>/保暖層/.test(x)));
 const restricted={...data,styleRange:'偏男款'},changed=[{...basics[0],styleCategory:'女款'},{...basics[1],styleCategory:'男款'}];
 assert.throws(()=>replaceRecommendationItem(restricted,changed,'bottom','new',[...changed,item('new','下身',{styleCategory:'男款'})]),/穿著範圍/);
});
test('推薦版本與第二套說明能保存及還原，舊提案不被重新計算',()=>{
 const proposals=[0,1].map(v=>buildRecommendation(data,[],v,basics));const entry=packOutfit({data,fixed:[],proposals},{weather:'晴朗',temperature:'25'});const restored=restoreOutfit(entry,basics);assert.equal(restored.proposals[0].rulesVersion,'rules-v4');assert.deepEqual(restored.proposals[1].warnings,proposals[1].warnings);const old=structuredClone(entry);old.result.proposals[0].rulesVersion='rules-v3';assert.equal(restoreOutfit(old,basics).proposals[0].rulesVersion,'rules-v3');
});
test('缺溫度不當成零度推導外套提醒',()=>{assert.deepEqual(outfitEligibility(basics,{...data,temperature:''}).advisories,[]);});
