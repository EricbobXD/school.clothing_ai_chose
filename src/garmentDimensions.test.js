import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeGarment,categoryPatch} from './garmentSchema.js';
import {matchesPreference} from './profilePreferences.js';
import {matchesWear} from './comfortPreferences.js';
import {buildRecommendation} from './recommendations.js';
import {exportWardrobe,parseWardrobeBackup} from './wardrobeBackup.js';
import {normalizePrediction} from './classification.js';
const data={temperature:25,weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然',wear:'不限'};
const pants={id:'p',name:'褲',category:'下身',fit:'寬鬆',waist:'高腰',silhouette:'直筒',bottomLength:'全長',color:'#ffffff',thickness:'適中'};
test('舊腰位與輪廓無損搬移，不憑空推測鬆緊與長度，轉換可重複',()=>{
 for(const [legacy,field] of [['高腰','waist'],['低腰','waist'],['直筒','silhouette'],['A字','silhouette']]){
  const source={id:'x',category:'下身',fit:legacy,notes:'保留',blob:new Blob(['photo'])};const next=normalizeGarment(source);
  assert.equal(source.fit,legacy);assert.equal(next[field],legacy);assert.equal(next.fit,'未設定');assert.equal(next.bottomLength,'未設定');assert.equal(next.blob,source.blob);assert.equal(next.notes,'保留');assert.equal(normalizeGarment(next),next);
 }
});
test('高腰與寬鬆可同時參與效果與穿著偏好；換分類清除不適用資料',()=>{
 assert.ok(matchesPreference(pants,'凸顯腰線'));assert.ok(matchesWear(pants,'偏寬鬆'));assert.ok(matchesPreference(pants,'平衡肩線'));
 const changed=normalizeGarment({...pants,...categoryPatch('上衣')});assert.equal(changed.waist,'未設定');assert.equal(changed.silhouette,'未設定');assert.equal(changed.fit,'未設定');
});
test('拉長比例優先短版上衣，凸顯腰線不額外提高短版排序',()=>{
 const tops=[{id:'long',name:'一般上衣',category:'上衣',color:'#ffffff',topLength:'一般長度'},{id:'short',name:'短版上衣',category:'上衣',color:'#ffffff',topLength:'短版'}];
 assert.equal(buildRecommendation({...data,shape:'拉長比例'},[],0,[...tops,pants]).items[0].id,'short');
 assert.equal(buildRecommendation({...data,shape:'凸顯腰線'},[],0,[...tops,pants]).items[0].id,'long');
 assert.equal(buildRecommendation({...data,shape:'拉長比例'},[tops[0]],0,[...tops,pants]).items[0].id,'long');
});
test('備份v2還原所有獨立標籤，v1仍可讀取並搬移高腰，錯誤枚舉拒絕',async()=>{
 const item={...pants,blob:new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})};const text=await exportWardrobe([item]);const parsed=JSON.parse(text);assert.equal(parsed.version,2);
 const [restored]=parseWardrobeBackup(text);for(const f of ['fit','waist','silhouette','bottomLength'])assert.equal(restored[f],item[f]);
 parsed.version=1;parsed.items[0].fit='高腰';delete parsed.items[0].waist;assert.equal(parseWardrobeBackup(JSON.stringify(parsed))[0].waist,'高腰');
 parsed.items[0].waist='錯誤';assert.throws(()=>parseWardrobeBackup(JSON.stringify(parsed)),/腰位/);
});
test('模型輸入支援新欄位，非法標籤與不適用欄位不會套用',()=>{
 const prediction=normalizePrediction({...pants,sleeveLength:'長袖',topLength:'短版',bottomLength:'錯誤'});assert.equal(prediction.waist,'高腰');assert.equal(prediction.fit,'寬鬆');assert.equal(prediction.topLength,'未設定');assert.equal(prediction.bottomLength,'未設定');
});
test('搭配文字與照片包含相同鞋子、配件，固定換件保留其餘組合',()=>{
 const top={id:'t',name:'上衣',category:'上衣',color:'#ffffff'};const hat={id:'h',name:'帽子',category:'配件',color:'#ffffff'};const shoe={id:'s',name:'鞋子',category:'鞋子',color:'#ffffff'};
 const p=buildRecommendation(data,[top,pants,hat,shoe],0,[top,pants,hat,shoe]);assert.deepEqual(p.pieces.map(piece=>piece.item.id),p.items.map(item=>item.id));assert.match(p.description,/帽子/);assert.match(p.description,/鞋子/);
});
