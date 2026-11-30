import test from 'node:test';
import assert from 'node:assert/strict';
import {exportWardrobe,parseWardrobeBackup} from './wardrobeBackup.js';
test('辨識建議與模型版本可備份還原，仍需人工確認',async()=>{
 const item={id:'model-test',name:'photo.png',color:'#ffffff',category:'未分類',reviewed:false,modelAssessment:{modelVersion:'tm-v1',accepted:true,suggestedCategory:'上衣',score:.95,margin:.9},blob:new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})};
 const [restored]=parseWardrobeBackup(await exportWardrobe([item]));assert.deepEqual(restored.modelAssessment,item.modelAssessment);assert.equal(restored.category,'未分類');assert.equal(restored.reviewed,false);
 const broken={...item,modelAssessment:{...item.modelAssessment,score:NaN}};await assert.rejects(exportWardrobe([broken]),/辨識資訊/);
});

test('新版細分類建議保留確認狀態，拒絕跨分類標籤',async()=>{
 const item={id:'v2',name:'skirt.png',color:'#ffffff',category:'未分類',reviewed:false,modelAssessment:{modelVersion:'tm-v2',accepted:true,suggestedCategory:'下身',score:.98,margin:.96,suggestedSubtype:'裙子',subtypeScore:.95,subtypeAccepted:true},blob:new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})};
 const [restored]=parseWardrobeBackup(await exportWardrobe([item]));assert.deepEqual(restored.modelAssessment,item.modelAssessment);assert.equal(restored.category,'未分類');assert.equal(restored.subtype,'未設定');
 await assert.rejects(exportWardrobe([{...item,modelAssessment:{...item.modelAssessment,suggestedSubtype:'短袖'}}]),/細分類辨識資訊/);
});

test('校準狀態與證據不足原因可備份，不把高分改為已確認',async()=>{
 const item={id:'calibrated',name:'shoe.png',color:'#ffffff',category:'未分類',reviewed:false,modelAssessment:{modelVersion:'v5',accepted:false,suggestedCategory:'鞋子',score:.99,margin:.98,calibrated:true,confidenceReason:'insufficient-calibration-samples'},blob:new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})};
 const [restored]=parseWardrobeBackup(await exportWardrobe([item]));assert.deepEqual(restored.modelAssessment,item.modelAssessment);assert.equal(restored.reviewed,false);assert.equal(restored.category,'未分類');
 await assert.rejects(exportWardrobe([{...item,modelAssessment:{...item.modelAssessment,calibrated:'yes'}}]),/校準資訊/);
});
