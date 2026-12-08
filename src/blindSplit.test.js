import test from 'node:test';import assert from 'node:assert/strict';
import {planGroupedSplit} from '../tools/blind-split.js';
const row=(id,sourceGroup,products=[])=>({id,sourceGroup,productGroups:products,expected:'Top',conditions:['worn','complexBackground']});
test('分組切分保留跨來源同款的傳遞關係，輸入與順序不影響結果',()=>{
 const items=[row('a','source-a',['p1']),row('b','source-b',['p1','p2']),row('c','source-c',['p2']),row('d','source-d'),row('e','source-e'),row('f','source-f')];const before=JSON.stringify(items),plan=planGroupedSplit(items),reverse=planGroupedSplit([...items].reverse());assert.equal(JSON.stringify(items),before);assert.equal(new Set(plan.items.filter(x=>['a','b','c'].includes(x.id)).map(x=>x.split)).size,1);assert.ok(plan.calibrationCount>0&&plan.holdoutCount>0);assert.deepEqual(Object.fromEntries(plan.items.map(x=>[x.id,x.split])),Object.fromEntries(reverse.items.map(x=>[x.id,x.split])));assert.ok(plan.warnings.some(x=>x.includes('NonGarment')));
});
test('空資料、單一同款群組與無效比例不會產生假切分',()=>{
 assert.throws(()=>planGroupedSplit([]));assert.throws(()=>planGroupedSplit([row('a','one'),row('b','one')]));assert.throws(()=>planGroupedSplit([row('a','a'),row('b','b')],{calibrationFraction:1}));
});
