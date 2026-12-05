import {inspectPhoto,assertPhotoDimensions} from './photoLimits.js';
export function thumbnailSize(width,height,max=512){
 if(![width,height,max].every(v=>Number.isFinite(v)&&v>0))throw Error('圖片尺寸無效');
 const scale=Math.min(1,max/Math.max(width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export async function makeThumbnail(image){
 try{const size=thumbnailSize(image.naturalWidth||image.width,image.naturalHeight||image.height),canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d');if(!ctx)return null;ctx.drawImage(image,0,0,size.width,size.height);return await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.82));}catch{return null;}
}

export async function ensureThumbnail(item){
 if(item.thumbnail instanceof Blob)return item;
 let url;try{await inspectPhoto(item.blob);url=URL.createObjectURL(item.blob);const image=new Image();image.src=url;await image.decode();assertPhotoDimensions({width:image.naturalWidth,height:image.naturalHeight});const thumbnail=await makeThumbnail(image);return thumbnail?{...item,thumbnail}:item;}catch{return item;}finally{if(url)URL.revokeObjectURL(url);}
}
