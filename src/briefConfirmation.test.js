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

test('回報命中詞與部分未知文字，不把限制或其他方向冒充已處理',()=>{
 const r=briefConfirmation({customActivity:'復古加銀河元素，戶外聚餐，不要紅色',occasion:'日常出門'});
 assert.deepEqual(r.evidence.occasion,['戶外']);assert.deepEqual(r.evidence.style,['復古']);
 assert.ok(r.unhandled.some(x=>x.text==='復古加銀河元素'&&x.reason==='部分未辨識'));
 assert.ok(r.unhandled.some(x=>x.text==='不要紅色'&&x.reason==='限制未執行'));
 assert.ok(r.unhandled.some(x=>x.text==='朋友聚會'&&x.reason==='未採用場合'));
 const negated=briefConfirmation({customActivity:'不要暗黑，想復古',occasion:'日常出門'});
 assert.deepEqual(negated.evidence.style,['復古']);assert.ok(!negated.evidence.style.includes('暗黑'));
});
test('手動採用優先於命中原文，回自動可還原；未知值不介入解析',()=>{
 const input={customActivity:'聚餐，暗黑風格',occasion:'日常出門',briefOccasion:'上學',briefTheme:'復古'};
 const r=briefConfirmation(input);assert.equal(r.brief.occasion,'上學');assert.equal(r.brief.theme.name,'復古');assert.equal(r.manualOccasion,true);assert.equal(r.manualTheme,true);
 const reset=briefConfirmation({...input,briefOccasion:'',briefTheme:''});assert.equal(reset.brief.occasion,'朋友聚會');assert.equal(reset.brief.theme.name,'暗黑');
 assert.equal(briefConfirmation({...input,briefTheme:'default'}).brief.theme,undefined);
 const bad=briefConfirmation({...input,briefOccasion:'不存在',briefTheme:'不存在'});assert.equal(bad.brief.occasion,'朋友聚會');assert.equal(bad.brief.theme.name,'暗黑');
});

test('正規化別名的辨識依據仍引用原文，不捏造命中詞',()=>{
 const r=briefConfirmation({customActivity:'非正式',occasion:'日常出門'});assert.deepEqual(r.evidence.style,['非正式']);assert.equal(r.brief.theme.name,'柔和簡約');
});
