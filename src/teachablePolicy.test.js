import test from 'node:test';
import assert from 'node:assert/strict';
import {MODEL_LABELS,assessPredictions} from './teachablePolicy.js';
import {classifyGarment} from './classification.js';
const scores=values=>Object.keys(MODEL_LABELS).map((className,i)=>({className,probability:values[i]}));
test('模型英文標籤按名稱映射，輸出順序不影響結果',()=>{
 const raw=scores([.01,.01,.95,.01,.005,.005,.01]).reverse();const p=assessPredictions(raw,'v1');assert.equal(p.category,'下身');assert.equal(p.assessment.modelVersion,'v1');assert.equal(p.assessment.accepted,true);
});
test('低分或接近結果不預填，資料不確定仍可手動加入',async()=>{
 const p=assessPredictions(scores([.01,.01,.01,.01,.01,.48,.47]),'v1');assert.equal(p.category,undefined);const result=await classifyGarment(new Blob(),async()=>p);assert.equal(result.status,'uncertain');assert.deepEqual(result.fields,{});assert.equal(result.assessment.suggestedCategory,'上衣');
});
test('高分上衣只提供已訓練分類，不偽造鬆緊及衣長',async()=>{
 const result=await classifyGarment(new Blob(),async()=>assessPredictions(scores([.01,.01,.01,.01,.01,.94,.01]),'v1'));assert.equal(result.status,'suggested');assert.deepEqual(result.fields,{});assert.equal(result.assessment.suggestedCategory,'上衣');
});
test('無效模型標籤、重複輸出與非有限分數皆拒絕',()=>{
 assert.throws(()=>assessPredictions([],''));const bad=scores([1,0,0,0,0,0,0]);bad[1].className=bad[0].className;assert.throws(()=>assessPredictions(bad,''));assert.throws(()=>assessPredictions(scores([NaN,0,0,0,0,0,0]),''));
});

test('下身三類合併後可有高分類分數，但細分類仍不確定',()=>{
 const p=assessPredictions(scores([.34,.33,.28,.01,.01,.02,.01]),'v2');assert.equal(p.category,'下身');assert.equal(p.assessment.accepted,true);assert.equal(p.assessment.subtypeAccepted,false);assert.ok(Math.abs(p.assessment.score-.95)<.00001);
});
test('裙子細分類高分時可提供裙裝建議',()=>{
 const p=assessPredictions(scores([.01,.01,.95,.01,.005,.005,.01]),'v2');assert.equal(p.assessment.suggestedSubtype,'裙子');assert.equal(p.assessment.subtypeAccepted,true);
});
