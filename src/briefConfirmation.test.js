import test from 'node:test';
import assert from 'node:assert/strict';
import {briefConfirmation} from './briefConfirmation.js';
test('確認內容與實際解析共用來源，未知文字明示備用',()=>{
 const r=briefConfirmation({customActivity:'蒸汽龐克展覽',customStyle:'賽博龐克',occasion:'上學'});
 assert.equal(r.brief.occasion,'上學');assert.equal(r.unrecognizedActivity,true);assert.equal(r.unrecognizedStyle,true);
 assert.equal(r.activitySource,'活動場合選項');
});
test('否定需求不冒充已執行排除，肯定風格照常採用',()=>{
 const r=briefConfirmation({customActivity:'主題派對禁止紅色',customStyle:'不要正式但想復古',occasion:'日常出門'});
 assert.equal(r.brief.occasion,'表演派對');assert.equal(r.activitySource,'活動描述');assert.equal(r.brief.theme.name,'復古');
 assert.deepEqual(r.unsupported,['主題派對禁止紅色','不要正式']);
});
test('空描述使用設定，多重風格不宣稱混合',()=>{
 const empty=briefConfirmation({occasion:'旅行'});assert.equal(empty.unrecognizedActivity,false);assert.equal(empty.activitySource,'活動場合選項');
 const r=briefConfirmation({customStyle:'街頭復古',occasion:'日常出門'});assert.equal(r.brief.theme.name,'街頭');assert.deepEqual(r.brief.alternatives,['復古']);
});
