import {MODEL_LABELS,assessPredictions} from './teachablePolicy.js';
import {PREPROCESSING_MODES,prepareImageCanvas} from './imagePreprocessing.js';
import {calibratedScores,validateCalibration} from './confidenceCalibration.js';
import {validateMajorMetadata,assessMajorScores} from './majorCategoryPolicy.js';
export function createGarmentPredictor(base){
let runtimePromise;
async function runtime(){
 if(!runtimePromise)runtimePromise=(async()=>{
  const tf=await import('@tensorflow/tfjs');
  await tf.ready();
  const response=await fetch(base+'metadata.json');if(!response.ok)throw new Error('無法載入模型標籤');
  const metadata=await response.json();
  if(metadata.preprocessing!=null&&!PREPROCESSING_MODES.includes(metadata.preprocessing))throw new Error('模型前處理設定不符');
  if(metadata.calibration)validateCalibration(metadata.calibration);
  if(metadata.task==='major-category')validateMajorMetadata(metadata);
  if(metadata.imageSize!==224||metadata.grayscale||metadata.task!=='major-category'&&(metadata.labels?.length!==Object.keys(MODEL_LABELS).length||new Set(metadata.labels).size!==Object.keys(MODEL_LABELS).length||metadata.labels.some(label=>!Object.hasOwn(MODEL_LABELS,label))))throw new Error('模型標籤或輸入格式不符');
  const model=await tf.loadLayersModel(base+'model.json');
  if(model.inputs[0].shape.slice(1).join(',')!=='224,224,3'||model.outputs[0].shape.at(-1)!==metadata.labels.length){model.dispose();throw new Error('模型結構不符');}
  return {tf,model,metadata};
 })().catch(error=>{runtimePromise=null;throw error;});
 return runtimePromise;
}
return async function predictGarmentImage(image){
 const {tf,model,metadata}=await runtime();
 // Match TM image's center crop and pixel / 127 - 1 normalization exactly.
 // Reference: googlecreativelab/teachablemachine-community libraries/image/src/utils/{canvas,tf}.ts
 const canvas=prepareImageCanvas(image,metadata.preprocessing||'tm-center-crop');
 const output=tf.tidy(()=>model.predict(tf.browser.fromPixels(canvas).toFloat().div(127).sub(1).expandDims(0)));
 try{
  const raw=Array.from(await output.data());
  if(metadata.task==='major-category')return assessMajorScores(raw,metadata);
  const canonical=Object.keys(MODEL_LABELS).map(label=>raw[metadata.labels.indexOf(label)]);
  const scores=metadata.calibration?calibratedScores(canonical,metadata.calibration):canonical;
  const result=assessPredictions(Object.keys(MODEL_LABELS).map((className,index)=>({className,probability:scores[index]})),metadata.timeStamp||metadata.modelName,metadata.calibration?.suggestionPolicy);
  if(metadata.calibration)result.assessment.calibrated=true;
  return result;
 }finally{output.dispose();}
};
}
export const predictGarmentImage=createGarmentPredictor(import.meta.env.BASE_URL+'models/garment-v7/');
export async function teachableClassifier(blob){
 const url=URL.createObjectURL(blob),image=new Image();
 try{image.src=url;await image.decode();return await predictGarmentImage(image);}finally{URL.revokeObjectURL(url);}
}
