// Classic worker retains importScripts for the MediaPipe WASM loader.
let analyzer;
self.onmessage=async({data})=>{
 try{
  if(data.type==='init'){
   const {createAnalyzer}=await import('./engine.mjs?v=3');analyzer=await createAnalyzer();
   self.postMessage({id:data.id,result:{ready:true}});
  }else if(data.type==='frame'){
   if(!analyzer)throw new Error('模型尚未就緒。');
   try{self.postMessage({id:data.id,result:analyzer.analyze(data.bitmap,data.clothing)});}finally{data.bitmap.close();}
  }
 }catch(error){self.postMessage({id:data.id,error:error.message||'模型無法執行。'});}
};
