export const PREPROCESSING_MODES=['tm-center-crop','contain-white'];
export function imageGeometry(width,height,mode='tm-center-crop',size=224){
 if(!PREPROCESSING_MODES.includes(mode)||![width,height,size].every(v=>Number.isFinite(v)&&v>0))throw new Error('不支援的圖片前處理設定');
 const scale=size/(mode==='contain-white'?Math.max(width,height):Math.min(width,height));
 const w=mode==='contain-white'?Math.round(width*scale):Math.ceil(width*scale);
 const h=mode==='contain-white'?Math.round(height*scale):Math.ceil(height*scale);
 return {x:-Math.trunc((w-size)/2)||0,y:-Math.trunc((h-size)/2)||0,width:Math.max(1,w),height:Math.max(1,h),size};
}
export function prepareImageCanvas(image,mode='tm-center-crop',{flip=false}={}){
 const g=imageGeometry(image.naturalWidth||image.width,image.naturalHeight||image.height,mode);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=g.size;const context=canvas.getContext('2d');
 if(mode==='contain-white'){context.fillStyle='#ffffff';context.fillRect(0,0,g.size,g.size);}
 if(flip){context.translate(g.size,0);context.scale(-1,1);}
 context.drawImage(image,g.x,g.y,g.width,g.height);return canvas;
}
