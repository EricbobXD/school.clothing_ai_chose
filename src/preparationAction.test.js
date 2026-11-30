import test from 'node:test';
import assert from 'node:assert/strict';
import {preparationAction} from './preparationAction.js';
const ready={missing:[],anchorInvalid:false};
test('準備搭配只提供一個主要下一步，先衣物再天氣再產生',()=>{
 assert.equal(preparationAction({...ready,missing:['下身']},false,false).kind,'closet');
 assert.equal(preparationAction(ready,false,false).kind,'weather');
 assert.equal(preparationAction(ready,true,false).kind,'generate');
 assert.equal(preparationAction({...ready,anchorInvalid:true},true,false).kind,'selection');
 assert.equal(preparationAction(ready,true,true).kind,'busy');
});
