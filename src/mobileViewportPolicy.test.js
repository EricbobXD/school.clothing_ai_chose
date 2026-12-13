import test from 'node:test';import assert from 'node:assert/strict';
import {mobileViewportPolicy,textEntryFocused} from './mobileViewportPolicy.js';
test('mobile overlays hide for input focus, keyboard viewport shrink and zoom',()=>{
 const base={width:390,height:900};assert.equal(mobileViewportPolicy(base).suppress,false);
 assert.equal(mobileViewportPolicy({...base,editing:true}).suppress,true);
 assert.equal(mobileViewportPolicy({...base,visualHeight:540}).keyboard,true);
 assert.equal(mobileViewportPolicy({...base,visualHeight:860}).keyboard,false);
 assert.equal(mobileViewportPolicy({...base,scale:1.5}).suppress,true);
 assert.equal(mobileViewportPolicy({width:844,height:390}).mobile,false);
 assert.equal(mobileViewportPolicy({...base,height:330}).suppress,true);
});
test('text editing includes numeric weather and selects but not radio, button or hidden inputs',()=>{
 for(const element of [{tagName:'TEXTAREA'},{tagName:'SELECT'},{tagName:'INPUT',type:'number'},{isContentEditable:true}])assert.equal(textEntryFocused(element),true);
 for(const element of [null,{tagName:'BUTTON'},{tagName:'INPUT',type:'radio'},{tagName:'INPUT',type:'hidden'}])assert.equal(textEntryFocused(element),false);
});
