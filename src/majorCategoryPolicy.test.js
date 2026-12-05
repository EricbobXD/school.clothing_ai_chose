import test from 'node:test';
import assert from 'node:assert/strict';
import {assessMajorScores,validateMajorMetadata} from './majorCategoryPolicy.js';
import {classifyGarment} from './classification.js';
const metadata={labels:['Bottom','Shoes','Outer','Top','Accessory'],task:'major-category',suggestionMode:'user-confirmation',temperature:1,modelName:'v7'};
test('五大類低分仍提供候選，但不預填或推斷細分類',async()=>{
 const p=assessMajorScores([.2,.19,.2,.22,.19],metadata);
 assert.equal(p.assessment.suggestedCategory,'上衣');assert.equal(p.assessment.accepted,true);assert.equal(p.category,undefined);assert.equal(p.assessment.suggestedSubtype,undefined);
 const result=await classifyGarment(new Blob(),async()=>p);assert.deepEqual(result.fields,{});assert.equal(result.status,'suggested');
});
test('按標籤名稱映射；整體溫度不改變首選類別',()=>{
 const p=assessMajorScores([.7,.1,.05,.1,.05],{...metadata,labels:['Accessory','Top','Outer','Bottom','Shoes'],temperature:2});
 assert.equal(p.assessment.suggestedCategory,'配件');assert.equal(p.assessment.candidates.length,5);assert.ok(p.assessment.score<.7);
});
test('拒絕未知標籤、重複標籤、無效溫度或輸出',()=>{
 assert.throws(()=>validateMajorMetadata({...metadata,labels:['Top','Top','Top','Top','Top']}));
 assert.throws(()=>validateMajorMetadata({...metadata,temperature:0}));
 assert.throws(()=>assessMajorScores([NaN,0,0,0,1],metadata));
 assert.throws(()=>assessMajorScores([0,0,0,0,0],metadata));
});
