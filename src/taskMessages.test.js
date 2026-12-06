import test from 'node:test';
import assert from 'node:assert/strict';
import {generationIssue,messagePage,taskMessage} from './taskMessages.js';
const ready={heightValid:true,weatherReady:true,busy:false,eligibility:{canGenerate:true,missing:[]}};
test('生成錯誤只提供當次原因對應入口，文案不影響訊息分流',()=>{
 assert.equal(generationIssue(ready),null);
 assert.deepEqual(generationIssue({...ready,heightValid:false,weatherReady:false}).actions,['profile']);
 assert.deepEqual(generationIssue({...ready,weatherReady:false,eligibility:{canGenerate:false,missing:['上衣']}}).actions,['weather']);
 assert.deepEqual(generationIssue({...ready,eligibility:{canGenerate:false,missing:['下身']}}).actions,['closet','profile']);
 assert.deepEqual(generationIssue({...ready,eligibility:{canGenerate:false,missing:[]}}).actions,['selection','profile']);
 assert.deepEqual(generationIssue({...ready,busy:true}).actions,[]);
 const translated=taskMessage('Any translated copy',{task:'generation',kind:'error',actions:['weather','weather']});
 assert.equal(translated.kind,'error');assert.deepEqual(translated.actions,['weather']);assert.equal(messagePage(translated.task),'studio');assert.equal(messagePage('closet'),'closet');assert.equal(messagePage('reset'),null);
});
