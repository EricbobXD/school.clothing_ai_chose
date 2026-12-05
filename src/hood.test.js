import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeGarment,categoryPatch,subtypesFor,dimensionFields} from './garmentSchema.js';
import {confirmedClassificationBatch} from './classificationReview.js';
import {normalizePrediction} from './classification.js';
test('帽T與大學T分開；舊合併分類保留但不提供給新衣物',()=>{
 assert.ok(subtypesFor('上衣').includes('帽T'));assert.ok(subtypesFor('上衣').includes('大學T'));assert.ok(!subtypesFor('上衣').includes('帽T／大學T'));
 const old=normalizeGarment({category:'上衣',subtype:'帽T／大學T'});assert.equal(old.subtype,'帽T／大學T');assert.equal(old.hood,'未設定');assert.ok(subtypesFor('上衣',old.subtype).includes(old.subtype));
});
test('連帽屬性獨立於細分類，可用於上衣及外套，換類別時清除',()=>{
 assert.ok(dimensionFields('外套').includes('hood'));
 assert.equal(normalizePrediction({category:'外套',subtype:'風衣',hood:'有帽'}).hood,'有帽');
 const [r]=confirmedClassificationBatch([{id:'a',category:'上衣'}],{a:{subtype:'大學T',hood:'無帽'}});assert.equal(r.subtype,'大學T');assert.equal(r.hood,'無帽');
 assert.equal(categoryPatch('下身').hood,'未設定');assert.equal(normalizeGarment({category:'鞋子',hood:'有帽'}).hood,'未設定');
 assert.throws(()=>confirmedClassificationBatch([{id:'a',category:'上衣'}],{a:{hood:'可能有'}}));
});
