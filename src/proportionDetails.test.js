import test from 'node:test';
import assert from 'node:assert/strict';
import {proportionDetails} from './profilePreferences.js';
test('比例選項有不同說明，符合件數只計算有對應標籤的下身',()=>{
 const items=[{category:'上衣',fit:'高腰'},{category:'下身',fit:'高腰'},{category:'下身',fit:'直筒'},{category:'下身',fit:'寬鬆'},{category:'未分類',fit:'高腰'}];
 assert.equal(proportionDetails('平衡肩線',items).count,2);
 assert.equal(proportionDetails('凸顯腰線',items).count,1);
 const elongated=proportionDetails('拉長比例',items);
 assert.equal(elongated.count,1);assert.match(elongated.limitation,/衣長未填/);
 assert.notEqual(elongated.description,proportionDetails('凸顯腰線',items).description);
 assert.match(proportionDetails('凸顯腰線',[]).status,/待補充衣物標籤/);
 assert.equal(proportionDetails('自然',items).count,0);
});
