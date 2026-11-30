import test from 'node:test';
import assert from 'node:assert/strict';
import {fillMissingAccent} from './garmentColors.js';
test('舊卡片補算輔色但保留主色與人工資料',async()=>{
 const item={id:'x',color:'#123456',fit:'合身',reviewed:true,blob:new Blob()};
 const result=await fillMissingAccent(item,async()=>({primary:'#eeeeee',secondary:'#cc0000',colors:[]}));
 assert.equal(result.secondaryColor,'#cc0000');assert.equal(result.color,'#123456');assert.equal(result.reviewed,true);assert.equal(result.fit,'合身');
});
test('保留已校正或手動移除的輔色；分析失敗不阻擋衣物載入',async()=>{
 for(const secondaryColor of ['#cc2222',null]){const item={secondaryColor};assert.equal(await fillMissingAccent(item,()=>{throw Error();}),item);}
 const item={color:'#ffffff'};assert.equal(await fillMissingAccent(item,async()=>{throw Error();}),item);
});
