export const MAX_PHOTO_BYTES=5*1024*1024;
export const MAX_PHOTO_PIXELS=36_000_000;
export const MAX_PHOTO_SIDE=12_000;
function invalid(){throw Error('照片標頭無效或格式不符，請重新匯出 JPG、PNG 或 WebP。');}
export function photoDimensions(buffer,type){
 const bytes=new Uint8Array(buffer),v=new DataView(buffer);let width,height;
 if(type==='image/png'){
  if(bytes.length<33||![137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)||v.getUint32(8)!==13||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')invalid();width=v.getUint32(16);height=v.getUint32(20);
 }else if(type==='image/jpeg'){
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)invalid();let p=2;
  while(p+3<bytes.length){if(bytes[p++]!==255)invalid();while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===217||marker===218)break;if(marker===1||marker>=208&&marker<=215)continue;if(p+2>bytes.length)invalid();const length=v.getUint16(p);if(length<2||p+length>bytes.length)invalid();if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(length<8)invalid();height=v.getUint16(p+3);width=v.getUint16(p+5);break;}p+=length;}
 }else if(type==='image/webp'){
  if(bytes.length<20||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WEBP'||v.getUint32(4,true)+8>bytes.length)invalid();
  for(let p=12;p+8<=bytes.length;){const tag=String.fromCharCode(...bytes.slice(p,p+4)),length=v.getUint32(p+4,true),start=p+8;if(start+length>bytes.length)invalid();
   if(tag==='VP8X'){if(length<10)invalid();width=1+bytes[start+4]+(bytes[start+5]<<8)+(bytes[start+6]<<16);height=1+bytes[start+7]+(bytes[start+8]<<8)+(bytes[start+9]<<16);break;}
   if(tag==='VP8L'){if(length<5||bytes[start]!==47)invalid();const bits=v.getUint32(start+1,true);width=1+(bits&16383);height=1+((bits>>>14)&16383);break;}
   if(tag==='VP8 '){if(length<10||bytes[start+3]!==157||bytes[start+4]!==1||bytes[start+5]!==42)invalid();width=v.getUint16(start+6,true)&16383;height=v.getUint16(start+8,true)&16383;break;}p=start+length+(length%2);
  }
 }else invalid();
 if(!width||!height)invalid();return {width,height};
}
export function assertPhotoDimensions({width,height}){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)invalid();
 if(width>MAX_PHOTO_SIDE||height>MAX_PHOTO_SIDE||width*height>MAX_PHOTO_PIXELS)throw Error('照片超過 3600 萬像素或單邊 12000 像素，請先縮小圖片再加入。');
}
export async function inspectPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))invalid();
 if(!file.size||file.size>MAX_PHOTO_BYTES)throw Error('請選擇 5 MB 以下的非空白圖片。');
 const dimensions=photoDimensions(await file.arrayBuffer(),file.type);assertPhotoDimensions(dimensions);return dimensions;
}
