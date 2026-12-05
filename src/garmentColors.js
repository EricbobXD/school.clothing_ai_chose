import {inspectPhoto} from './photoLimits.js';
import {extractColorAnalysis} from './dominantColor.js';
// An explicit null means the user removed the accent, or extraction found none.
export async function fillMissingAccent(item,analyze=analyzeBlob){
 if(Object.hasOwn(item,'secondaryColor'))return item;
 try{
  const analysis=await analyze(item.blob);
  return {...item,secondaryColor:analysis.secondary || null,colorAnalysis:{...analysis,primary:item.color}};
 }catch{return item;}
}
async function analyzeBlob(blob){
 await inspectPhoto(blob);
 const url=URL.createObjectURL(blob);
 try{const image=new Image();image.src=url;await image.decode();return extractColorAnalysis(image);}
 finally{URL.revokeObjectURL(url);}
}
