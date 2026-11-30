import test from 'node:test';
import assert from 'node:assert/strict';
import {imageGeometry} from './imagePreprocessing.js';
import {seededRandom,shuffleSeeded,balancedExamples,classificationMetrics,assertTrainingRecords} from '../tools/training-utils.js';
test('保留完整圖片的前處理不裁掉長褲上下端；舊模型中央裁切仍相同',()=>{
 assert.deepEqual(imageGeometry(100,300,'contain-white'),{x:74,y:0,width:75,height:224,size:224});
 assert.deepEqual(imageGeometry(100,300),{x:0,y:-224,width:225,height:673,size:224});
 assert.throws(()=>imageGeometry(0,300));assert.throws(()=>imageGeometry(100,300,'unknown'));
});
test('固定種子的取樣可重現，每類平衡且不引入其他資料',()=>{
 const rows=[{id:1,labelIndex:0},{id:2,labelIndex:0},{id:3,labelIndex:1}];const a=balancedExamples(rows,2,seededRandom(42));assert.deepEqual(a,balancedExamples(rows,2,seededRandom(42)));assert.equal(a.filter(r=>r.labelIndex===0).length,a.filter(r=>r.labelIndex===1).length);assert.ok(a.every(r=>rows.includes(r)));assert.deepEqual(shuffleSeeded(rows,seededRandom(7)),shuffleSeeded(rows,seededRandom(7)));
});
test('宏平均不讓多數類別掩蓋少數類別錯誤',()=>{
 const rows=Array.from({length:9},()=>({expected:'A',predicted:'A'}));rows.push({expected:'B',predicted:'A'});const m=classificationMetrics(rows,['A','B']);assert.equal(m.accuracy,.9);assert.equal(m.balancedAccuracy,.5);assert.equal(m.perClass[1].f1,0);assert.ok(m.macroF1<.5);
});
test('訓練入口拒絕測試圖與跨組重複群組',()=>{
 assert.throws(()=>assertTrainingRecords([{split:'test'}]),/測試/);assert.throws(()=>assertTrainingRecords([{split:'train',sha256:'a',group:'g'},{split:'validation',sha256:'b',group:'g'}]),/重疊/);assert.doesNotThrow(()=>assertTrainingRecords([{split:'train',sha256:'a',group:'g'},{split:'validation',sha256:'b',group:'h'}]));
});
