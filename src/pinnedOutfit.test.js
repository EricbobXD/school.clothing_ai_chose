import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRecommendation} from './recommendations.js';
import {outfitReferenceSearches} from './outfitReferences.js';
const data={temperature:'25',weather:'晴朗',occasion:'朋友聚會',mood:'放鬆自在',shape:'自然',wear:'不限',thermal:'一般',environment:'一般情境',styleRange:'不限',mode:'wardrobe',customStyle:'復古'};
const garment=(id,category,extra={})=>({id,name:id+'.png',category,color:'#eeeeee',fit:'自然',thickness:'適中',reviewed:true,...extra});
test('固定下身時第二套優先有實質配色或輪廓差異，而非只更換相似衣物',()=>{
 const pin=garment('pin','下身',{color:'#eeeeee'}),top=garment('a','上衣',{subtype:'T恤'}),clone=garment('b','上衣',{subtype:'T恤'}),different=garment('c','上衣',{color:'#315585',fit:'寬鬆',subtype:'襯衫'}),wardrobe=[pin,top,clone,different];
 const first=buildRecommendation({...data,customStyle:''},[pin],0,wardrobe),second=buildRecommendation({...data,customStyle:''},[pin],1,wardrobe);assert.ok(first.items.some(x=>x.id==='pin'));assert.ok(second.items.some(x=>x.id==='pin'));assert.equal(second.items.find(x=>x.category==='上衣').id,'c');
});
test('衣櫥只有基本組合時仍保留固定單品並說明差異不足',()=>{
 const pin=garment('pin','下身'),top=garment('top','上衣'),second=buildRecommendation(data,[pin],1,[pin,top]);assert.deepEqual(new Set(second.items.map(x=>x.id)),new Set(['pin','top']));assert.ok(second.warnings.some(x=>/相同衣物|差異.*有限|沒有.*不同組合/.test(x)));
});
test('穿搭參考以已知風格、場合與固定單品屬性建立搜尋，不使用檔名冒充商品辨識',()=>{
 const links=outfitReferenceSearches(data,[garment('下載 (99)','下身',{subtype:'長褲',color:'#222222'})]);assert.equal(links.length,2);for(const link of links){const url=new URL(link.url);assert.equal(url.hostname,'www.google.com');assert.equal(url.searchParams.get('tbm'),'isch');const query=url.searchParams.get('q');assert.match(query,/復古/);assert.match(query,/朋友聚會/);assert.doesNotMatch(query,/下載|\.png/);}assert.match(new URL(links[1].url).searchParams.get('q'),/長褲/);
});

test('多件近似衣物不會擠掉候選池後方的不同款式',()=>{
 const pin=garment('pin','下身'),copies=Array.from({length:12},(_,i)=>garment('copy-'+i,'上衣',{subtype:'T恤'})),different=garment('z-different','上衣',{color:'#315585',fit:'寬鬆',subtype:'襯衫'});const result=buildRecommendation({...data,customStyle:''},[pin],1,[pin,...copies,different]);assert.ok(result.items.some(x=>x.id==='z-different'));
});
test('不為第二套差異選用更高溫度風險的衣物',()=>{
 const pin=garment('pin','下身'),a=garment('a','上衣',{thickness:'輕薄'}),b=garment('b','上衣',{thickness:'輕薄'}),hot=garment('z','上衣',{color:'#315585',thickness:'保暖',fit:'寬鬆'});const result=buildRecommendation({...data,temperature:'32',customStyle:''},[pin],1,[pin,a,b,hot]);assert.ok(!result.items.some(x=>x.id==='z'));
});
