import test from 'node:test';
import assert from 'node:assert/strict';
import {availableProportions,nextProportion,resolveProportion} from './proportionOptions.js';
test('空衣櫥與未分類衣物不能解鎖效果，預設永遠可用',()=>{for(const items of [[],[{category:'未分類',fit:'高腰'}],[{category:'上衣',fit:'高腰'}]]){assert.deepEqual(availableProportions(items),['自然']);assert.equal(nextProportion('自然',items),'自然');assert.equal(resolveProportion('凸顯腰線',items),'自然');}});
test('翻牌略過鎖定選項並循環，只計算已分類相符下身',()=>{const items=[{category:'下身',fit:'高腰'}];assert.deepEqual(availableProportions(items),['自然','凸顯腰線','拉長比例']);assert.equal(nextProportion('自然',items),'凸顯腰線');assert.equal(nextProportion('拉長比例',items),'自然');assert.equal(resolveProportion('平衡肩線',items),'自然');});
test('刪除最後一件符合衣物後，已選效果退回預設',()=>{const items=[{category:'下身',fit:'直筒'}];assert.equal(resolveProportion('平衡肩線',items),'平衡肩線');assert.equal(resolveProportion('平衡肩線',[]),'自然');});

