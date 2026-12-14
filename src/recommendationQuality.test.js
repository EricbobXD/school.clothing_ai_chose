import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRecommendation} from './recommendations.js';
import {colorContrast,outfitDifference} from './recommendationPolicy.js';
const data={temperature:'25',weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然',environment:'一般情境',thermal:'一般',wear:'不限',styleRange:'不限'};
const garment=(id,category,subtype,color='#eeeeee',extra={})=>({id,name:id,category,subtype,color,fit:'自然',thickness:'輕薄',reviewed:true,styleCategory:'中性',...extra});
test('正式會議無場合標籤時，襯衫長褲優先於T恤短褲；缺件保留提醒',()=>{
 const closet=[garment('a-tee','上衣','T恤'),garment('z-shirt','上衣','襯衫','#555555'),garment('a-shorts','下身','短褲'),garment('z-pants','下身','長褲','#555555')];
 const formal={...data,occasion:'正式會議'};const result=buildRecommendation(formal,[],0,closet);
 assert.ok(result.items.some(x=>x.id==='z-shirt'));assert.ok(result.items.some(x=>x.id==='z-pants'));
 const limited=buildRecommendation(formal,[],0,closet.filter(x=>x.id.startsWith('a-')));
 assert.match(limited.warnings.join(' '),/正式.*核對|核對.*正式/);
});
test('輕鬆配色檢查涵蓋上衣與下身，明確亮眼風格不強制壓低彩度',()=>{
 const items=[garment('red','上衣','T恤','#ee2222'),garment('green','下身','長褲','#22dd22')];
 assert.ok(colorContrast(items,data)>0);assert.equal(colorContrast(items,{...data,mood:'活力亮眼'}),0);
 assert.equal(colorContrast([items[0],{...items[1],color:'#777777'}],data),0);
});
test('品質相近有兩個主件可換時，不停在只換一個主件與鞋',()=>{
 const closet=[garment('t1','上衣','T恤'),garment('t2','上衣','襯衫','#dddddd',{thickness:'適中'}),garment('b1','下身','長褲'),garment('b2','下身','裙子','#dddddd'),garment('s1','鞋子','休閒鞋'),garment('s2','鞋子','運動鞋','#444444')];
 const a=buildRecommendation(data,[],0,closet),b=buildRecommendation(data,[],1,closet);
 assert.ok(outfitDifference(a.items,b.items).coreChanged>=2);
 const small=closet.filter(x=>['t1','b1','s1','s2'].includes(x.id));const x=buildRecommendation(data,[],0,small),y=buildRecommendation(data,[],1,small);
 assert.equal(outfitDifference(x.items,y.items).coreChanged,0);assert.match(y.warnings.join(' '),/僅更換鞋|相同衣物/);
});
