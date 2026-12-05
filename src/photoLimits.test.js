import test from 'node:test';import assert from 'node:assert/strict';
import {photoDimensions,assertPhotoDimensions,inspectPhoto} from './photoLimits.js';
import {thumbnailSize} from './imageThumbnail.js';
function png(w,h){const b=new Uint8Array(33),v=new DataView(b.buffer);b.set([137,80,78,71,13,10,26,10]);v.setUint32(8,13);b.set([73,72,68,82],12);v.setUint32(16,w);v.setUint32(20,h);return b;}
test('PNG 與 JPEG 標頭讀取尺寸，不需要圖片解碼',()=>{
 assert.deepEqual(photoDimensions(png(4000,3000).buffer,'image/png'),{width:4000,height:3000});
 const jpeg=Uint8Array.from([255,216,255,192,0,17,8,1,44,0,240,3,1,17,0,2,17,0,3,17,0]);assert.deepEqual(photoDimensions(jpeg.buffer,'image/jpeg'),{width:240,height:300});
});
test('WebP VP8X、VP8L 與 VP8 尺寸可讀，截斷或偽裝檔拒絕',()=>{
 const header=(tag,size)=>{const b=new Uint8Array(20+size),v=new DataView(b.buffer);b.set([82,73,70,70]);v.setUint32(4,b.length-8,true);b.set([87,69,66,80],8);b.set([...tag].map(x=>x.charCodeAt(0)),12);v.setUint32(16,size,true);return b;};
 const x=header('VP8X',10);x[24]=99;x[27]=49;assert.deepEqual(photoDimensions(x.buffer,'image/webp'),{width:100,height:50});
 const l=header('VP8L',6);l[20]=47;new DataView(l.buffer).setUint32(21,(99|(49<<14)),true);assert.deepEqual(photoDimensions(l.buffer,'image/webp'),{width:100,height:50});
 const lossy=header('VP8 ',10);lossy.set([157,1,42],23);new DataView(lossy.buffer).setUint16(26,100,true);new DataView(lossy.buffer).setUint16(28,50,true);assert.deepEqual(photoDimensions(lossy.buffer,'image/webp'),{width:100,height:50});
 assert.throws(()=>photoDimensions(x.slice(0,24).buffer,'image/webp'));assert.throws(()=>photoDimensions(png(10,10).buffer,'image/jpeg'));
});
test('小檔案也會因像素過大被拒絕，避免解碼炸彈',async()=>{
 assert.throws(()=>assertPhotoDimensions({width:8000,height:6000}),/3600/);assert.throws(()=>assertPhotoDimensions({width:13000,height:2}),/12000/);assert.doesNotThrow(()=>assertPhotoDimensions({width:6000,height:6000}));
 await assert.rejects(inspectPhoto(new Blob([png(8000,6000)],{type:'image/png'})),/3600/);
});
test('縮圖保留比例、不放大小圖，最大邊為 512',()=>{assert.deepEqual(thumbnailSize(4000,3000),{width:512,height:384});assert.deepEqual(thumbnailSize(200,300),{width:200,height:300});assert.throws(()=>thumbnailSize(0,1));});
