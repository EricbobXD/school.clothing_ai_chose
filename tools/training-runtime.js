import * as tf from '@tensorflow/tfjs';
import {prepareImageCanvas} from '/src/imagePreprocessing.js';
import {assessPredictions,MODEL_LABELS} from '/src/teachablePolicy.js';
import {balancedExamples,shuffleSeeded,seededRandom,classificationMetrics,assertTrainingRecords} from './training-utils.js';
export const status=document.querySelector('#status'),log=document.querySelector('#log'),progress=document.querySelector('#progress');
export const write=x=>{log.textContent+=JSON.stringify(x)+'\n';log.scrollTop=log.scrollHeight;};
export const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function featureCache(){const open=indexedDB.open('yixu-training-features-v1',1);open.onupgradeneeded=()=>open.result.createObjectStore('features');return request(open);}
export async function inputTensor(url,mode,flip=false){const image=new Image();image.src=url;await image.decode();const canvas=prepareImageCanvas(image,mode,{flip});return tf.tidy(()=>tf.browser.fromPixels(canvas).toFloat().div(127).sub(1).expandDims());}
export async function extract(base,records,mode,cache,prefix){
 const train=[],validation=[];let hits=0;
 for(let i=0;i<records.length;i++){
  const r=records[i];for(const flip of (r.split==='train'?[false,true]:[false])){
   const key=prefix+':'+mode+':'+r.sha256+':'+flip;let values;
   if(cache)values=await request(cache.transaction('features').objectStore('features').get(key));
   if(values)hits++;else{
    const input=await inputTensor(r.url,mode,flip);const output=base.predict(input);try{values=Float32Array.from(await output.data());}finally{input.dispose();output.dispose();}
    if(cache)try{await request(cache.transaction('features','readwrite').objectStore('features').put(values,key));}catch(e){write({cacheWriteWarning:e.message});cache=null;}
   }
   (r.split==='train'?train:validation).push({...r,feature:values,flip});
  }
  status.textContent=`${mode} 特徵 ${i+1}/${records.length} · 快取 ${hits}`;progress.value=(i+1)/records.length*.35;if(i%10===0)await tf.nextFrame();
 }
 return {train,validation,cacheHits:hits};
}
function probabilityResults(rows,probs,labels){return rows.map((r,i)=>({name:r.name,sha256:r.sha256,group:r.group,cohort:r.cohort,expected:r.label,predicted:labels[probs[i].indexOf(Math.max(...probs[i]))],scores:probs[i]}));}
export async function trainHead(features,c,labels){
 const random=seededRandom(c.seed),head=tf.sequential({name:c.name.replaceAll('-','_')});
 head.add(tf.layers.dense({inputShape:[features.train[0].feature.length],units:c.units,activation:'relu',kernelInitializer:tf.initializers.glorotUniform({seed:c.seed}),...(c.l2?{kernelRegularizer:tf.regularizers.l2({l2:c.l2})}:{})}));
 if(c.dropout)head.add(tf.layers.dropout({rate:c.dropout,seed:c.seed+2}));
 head.add(tf.layers.dense({units:labels.length,activation:'softmax',kernelInitializer:tf.initializers.glorotUniform({seed:c.seed+1})}));
 head.compile({optimizer:tf.train.adam(c.learningRate),loss:'categoricalCrossentropy',metrics:['accuracy']});
 const balanced=balancedExamples(features.train,labels.length,random);const vx=tf.tensor2d(features.validation.map(r=>Array.from(r.feature)));const vy=tf.tidy(()=>tf.oneHot(tf.tensor1d(features.validation.map(r=>r.labelIndex),'int32'),labels.length));
 let bestF1=-1,bestLoss=Infinity,bestEpoch=0,bestWeights,stale=0;const epochs=[];
 try{
  for(let epoch=1;epoch<=c.maxEpochs;epoch++){
   const rows=shuffleSeeded(balanced,random),x=tf.tensor2d(rows.map(r=>Array.from(r.feature))),y=tf.tidy(()=>tf.oneHot(tf.tensor1d(rows.map(r=>r.labelIndex),'int32'),labels.length));let history;
   try{history=await head.fit(x,y,{epochs:1,batchSize:32,shuffle:false,validationData:[vx,vy]});}finally{x.dispose();y.dispose();}
   const output=head.predict(vx);let probs;try{probs=await output.array();}finally{output.dispose();}
   const metrics=classificationMetrics(probabilityResults(features.validation,probs,labels),labels),loss=history.history.val_loss[0];
   const record={epoch,loss:history.history.loss[0],validationLoss:loss,validationAccuracy:metrics.accuracy,macroF1:metrics.macroF1};epochs.push(record);write({experiment:c.name,...record});
   status.textContent=`${c.name} 第 ${epoch} 輪 · 驗證宏 F1 ${(metrics.macroF1*100).toFixed(1)}%`;
   if(metrics.macroF1>bestF1+1e-5||(Math.abs(metrics.macroF1-bestF1)<=1e-5&&loss<bestLoss-1e-4)){
    bestWeights?.forEach(w=>w.dispose());bestWeights=head.getWeights().map(w=>w.clone());bestF1=metrics.macroF1;bestLoss=loss;bestEpoch=epoch;stale=0;
   }else stale++;
   if(stale>=c.patience)break;await tf.nextFrame();
  }
  head.setWeights(bestWeights);const output=head.predict(vx);let probs;try{probs=await output.array();}finally{output.dispose();}
  const validationResults=probabilityResults(features.validation,probs,labels),validationMetrics=classificationMetrics(validationResults,labels);
  return {head,report:{config:c,bestEpoch,bestLoss,epochs,validationMetrics,validationResults,cacheHits:features.cacheHits}};
 }finally{vx.dispose();vy.dispose();bestWeights?.forEach(w=>w.dispose());}
}
export async function evaluate(model,mode,rows,labels,title){
 const results=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i],input=await inputTensor(r.url,mode),output=model.predict(input);let scores;try{scores=Array.from(await output.data());}finally{input.dispose();output.dispose();}
  const assessment=assessPredictions(labels.map((className,j)=>({className,probability:scores[j]})),'candidate').assessment;
  results.push({...probabilityResults([r],[scores],labels)[0],expectedCategory:MODEL_LABELS[r.label],predictedCategory:assessment.suggestedCategory,assessment});
  status.textContent=`${title} ${i+1}/${rows.length}`;if(i%10===0)await tf.nextFrame();
 }
 const categoryCorrect=results.filter(r=>r.expectedCategory===r.predictedCategory).length,accepted=results.filter(r=>r.assessment.accepted);
 const cohorts={};for(const cohort of new Set(results.map(r=>r.cohort||'source-holdout'))){const subset=results.filter(r=>(r.cohort||'source-holdout')===cohort);cohorts[cohort]={...classificationMetrics(subset,labels),categoryCorrect:subset.filter(r=>r.expectedCategory===r.predictedCategory).length};}
 return {...classificationMetrics(results,labels),categoryCorrect,categoryAccuracy:categoryCorrect/results.length,accepted:accepted.length,acceptedCategoryCorrect:accepted.filter(r=>r.expectedCategory===r.predictedCategory).length,cohorts,results};
}
