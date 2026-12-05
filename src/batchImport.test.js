import test from 'node:test';
import assert from 'node:assert/strict';
import {runPhotoBatch,validatePhoto} from './batchImport.js';
const file=name=>({name,type:'image/png',size:100});
test('批次逐張保存，單張失敗不阻擋其餘照片，進度與數量一致',async()=>{
 const entries=[file('a'),file('bad'),file('c')],saved=[],progress=[];
 const report=await runPhotoBatch({entries,prepare:async f=>{if(f.name==='bad')throw Error('讀取失敗');return {id:f.name};},persist:async i=>saved.push(i.id),onProgress:p=>progress.push(p)});
 assert.deepEqual(saved,['a','c']);assert.equal(report.saved.length,2);assert.equal(report.failed.length,1);assert.equal(report.failed[0].file.name,'bad');assert.equal(progress.at(-1).completed,3);assert.equal(report.remaining.length,0);
});
test('儲存失敗重試沿用同一識別碼與辨識結果，不重跑模型',async()=>{
 let prepared=0;const prepare=async()=>({id:'same',inference:++prepared});const first=await runPhotoBatch({entries:[file('a')],prepare,persist:async()=>{throw Error('quota');}});
 assert.equal(first.failed[0].stage,'save');const second=await runPhotoBatch({entries:first.failed,prepare,persist:async()=>{}});assert.equal(prepared,1);assert.equal(second.saved[0].id,'same');
});
test('停止後續傳保留已完成辨識，不重複已儲存衣物',async()=>{
 const controller=new AbortController();let prepared=0;const prepare=async f=>{prepared++;if(f.name==='b')controller.abort();return {id:f.name};};
 const first=await runPhotoBatch({entries:[file('a'),file('b'),file('c')],prepare,persist:async()=>{},signal:controller.signal});assert.deepEqual(first.saved.map(x=>x.id),['a']);assert.equal(first.remaining[0].prepared.id,'b');assert.equal(first.remaining.length,2);
 const second=await runPhotoBatch({entries:first.remaining,prepare:async f=>{prepared++;return {id:f.name};},persist:async()=>{}});assert.deepEqual(second.saved.map(x=>x.id),['b','c']);assert.equal(prepared,3);
});
test('儲存中取消允許目前交易完成，僅留下後續照片',async()=>{
 const controller=new AbortController();const r=await runPhotoBatch({entries:[file('a'),file('b')],prepare:async f=>({id:f.name}),persist:async()=>controller.abort(),signal:controller.signal});assert.equal(r.saved.length,1);assert.equal(r.remaining[0].file.name,'b');
});
test('已提交照片的畫面回報失敗不會列為可重試項目',async()=>{
 const report=await runPhotoBatch({entries:[file('a')],prepare:async()=>({id:'a'}),persist:async()=>{},onSaved:()=>{throw Error('UI');},onProgress:()=>{throw Error('UI');}});assert.equal(report.saved.length,1);assert.equal(report.failed.length,0);assert.equal(report.warnings.length,1);
});
test('空檔與不支援格式在處理前拒絕',()=>{for(const value of [{type:'image/gif',size:2},{type:'image/png',size:0},{type:'image/png',size:6*1024*1024}])assert.throws(()=>validatePhoto(value));});
