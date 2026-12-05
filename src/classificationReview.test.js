import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticCategory,confirmedClassificationBatch} from './classificationReview.js';
test('自動分類只填入合法大類，不把模型欄位或失敗結果當標籤',()=>{
 assert.deepEqual(automaticCategory({assessment:{accepted:true,suggestedCategory:'鞋子',suggestedSubtype:'保暖'}}),{category:'鞋子'});
 assert.deepEqual(automaticCategory({assessment:{accepted:false,suggestedCategory:'鞋子'}}),{});
 assert.deepEqual(automaticCategory({status:'failed'}),{});
 assert.deepEqual(automaticCategory({assessment:{accepted:true,suggestedCategory:'未知物件'}}),{});
});
test('批次確認保留未改動的特徵，改類別時清理不相容細分類，且不修改原紀錄',()=>{
 const a={id:'a',category:'上衣',subtype:'短袖',fit:'寬鬆',reviewed:false};const b={id:'b',category:'下身',subtype:'長褲',reviewed:false};
 const result=confirmedClassificationBatch([a,b],{a:'上衣',b:'鞋子'});
 assert.equal(result[0].fit,'寬鬆');assert.equal(result[0].reviewed,true);assert.equal(result[1].category,'鞋子');assert.equal(result[1].subtype,'未設定');assert.equal(b.category,'下身');assert.equal(a.reviewed,false);
});
test('存在未分類或非法分類時整批拒絕，不部分標記完成',()=>{
 const items=[{id:'a',category:'鞋子'},{id:'b',category:'未分類'}];
 assert.throws(()=>confirmedClassificationBatch(items,{}));assert.throws(()=>confirmedClassificationBatch(items,{b:'不存在'}));assert.equal(items[0].reviewed,undefined);
});
test('一次儲存細分類、版型、衣長、袖長、套疊、厚薄、場合與備註',()=>{
 const item={id:'a',category:'上衣',reviewed:false};
 const [saved]=confirmedClassificationBatch([item],{a:{category:'上衣',subtype:'T恤',fit:'寬鬆',topLength:'短版',sleeveLength:'短袖',layering:'內層',thickness:'輕薄',occasions:['日常出門','旅行'],notes:'需手洗',id:'evil'}});
 assert.equal(saved.id,'a');assert.equal(saved.subtype,'T恤');assert.equal(saved.topLength,'短版');assert.equal(saved.sleeveLength,'短袖');assert.equal(saved.layering,'內層');assert.equal(saved.thickness,'輕薄');assert.equal(saved.fit,'寬鬆');assert.deepEqual(saved.occasions,['日常出門','旅行']);assert.equal(saved.notes,'需手洗');assert.equal(saved.reviewed,true);
 assert.throws(()=>confirmedClassificationBatch([item],{a:{subtype:'靴子'}}));
 assert.throws(()=>confirmedClassificationBatch([item],{a:{occasions:['不存在']}}));
});
