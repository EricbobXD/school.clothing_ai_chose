import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {buildRecommendation} from './recommendations.js';import {outfitDifference,differenceMessage} from './recommendationPolicy.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../tools/fixtures/issue11-synthetic.json',import.meta.url),'utf8'));
const pair=id=>{const data=fixture.cases.find(x=>x.id===id).data;return [0,1].map(v=>buildRecommendation(data,[fixture.closet.find(x=>x.id===fixture.pin)],v,fixture.closet));};
test('Issue11：輕鬆日常、約會及戶外有休閒鞋時，不為變化換成皮鞋',()=>{
 for(const id of [1,9,20,22,28])for(const p of pair(id))assert.equal(p.items.some(x=>x.subtype==='皮鞋'),false,'case '+id);
});
test('Issue11：可用主件優先產生差異，保暖與固定件不為變化犧牲',()=>{
 for(const id of [20,28]){const [a,b]=pair(id),difference=outfitDifference(a.items,b.items,[fixture.pin]);assert.ok(difference.coreChanged>0,'case '+id);assert.equal(difference.onlyShoes,false);}
 for(const p of pair(12))assert.equal(p.items.find(x=>x.category==='上衣').thickness,'保暖');
 for(const c of fixture.cases)for(const p of [0,1].map(v=>buildRecommendation(c.data,[fixture.closet.find(x=>x.id===fixture.pin)],v,fixture.closet)))assert.ok(p.items.some(x=>x.id===fixture.pin));
});
test('僅換鞋的提案不能宣稱已改變主件輪廓；正式需求仍可選皮鞋',()=>{
 const top={id:'t',category:'上衣',subtype:'T恤',color:'#ffffff'},bottom={id:'b',category:'下身',color:'#444444'},shoe={id:'s1',category:'鞋子',subtype:'休閒鞋',color:'#ffffff'},other={...shoe,id:'s2',color:'#000000'};
 const d=outfitDifference([top,bottom,shoe],[top,bottom,other]);assert.equal(d.onlyShoes,true);assert.match(differenceMessage(d),/僅更換鞋款/);
 const data={...fixture.cases[0].data,occasion:'正式會議',customStyle:'正式',temperature:25};const p=buildRecommendation(data,[],0,fixture.closet);assert.ok(p.items.some(x=>x.subtype==='皮鞋'));
});
