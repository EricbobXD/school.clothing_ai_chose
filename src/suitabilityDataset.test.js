import test from 'node:test';import assert from 'node:assert/strict';
import {validateSuitabilityRecords} from '../tools/suitability-dataset.mjs';
const row=(id,extra={})=>({id,sha256:id.repeat(64),expected:'SingleGarment',targetCount:1,humanReviewed:true,source:'https://source.example/'+id,sourceGroup:'shot-'+id,productGroups:['object-'+id],author:'author-'+id,conditions:['flat'],split:'train',...extra});
test('input gate development refuses reserved photos and known reserved author variants',()=>{
 assert.equal(validateSuitabilityRecords([row('a')],{reservedHashes:new Set(['a'.repeat(64)])}).ready,false);
 assert.equal(validateSuitabilityRecords([row('b',{author:' AUTHOR-A  '})],{reservedAuthors:new Set(['author-a'])}).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{split:'regression'})],{reservedHashes:new Set(['a'.repeat(64)])}).ready,true);
});
test('multiple targets require two actual garment descriptions; counts alone are insufficient',()=>{
 assert.equal(validateSuitabilityRecords([row('a',{expected:'MultiGarment',targetCount:2})]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{expected:'MultiGarment',targetCount:2,targetEvidence:[{kind:'garment',description:'left shirt'},{kind:'hanger',description:'hanger'}]})]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{expected:'MultiGarment',targetCount:2,targetEvidence:[{kind:'garment',description:'left shirt'},{kind:'garment',description:'right pants'}]})]).ready,true);
});
test('author or object links prevent train/validation and fresh blind leakage',()=>{
 assert.equal(validateSuitabilityRecords([row('a'),row('b',{split:'validation',author:'author-a'})]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a'),row('b',{split:'new-blind',productGroups:['object-a']})]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{split:'new-blind'})],{knownHashes:new Set(['a'.repeat(64)])}).ready,false);
});
test('empty, unclear and unreviewed collections cannot train',()=>{
 assert.equal(validateSuitabilityRecords([]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{expected:'Unclear'})]).ready,false);
 assert.equal(validateSuitabilityRecords([row('a',{humanReviewed:false})]).ready,false);
});
test('punctuation and placeholder second targets cannot count as evidence',()=>{
 for(const description of ['---','？','...','待補','無','N/A']){
  assert.equal(validateSuitabilityRecords([row('a',{expected:'MultiGarment',targetCount:2,targetEvidence:[{kind:'garment',description:'left shirt'},{kind:'garment',description}]})]).ready,false);
 }
 assert.equal(validateSuitabilityRecords([row('a',{expected:'MultiGarment',targetCount:2,targetEvidence:[{kind:'garment',description:'Left Shirt'},{kind:'garment',description:'left shirt'}]})]).ready,false);
});
