export function validatePhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('請選擇 JPG、PNG 或 WebP。');
 if(file.size>5*1024*1024)throw Error('照片超過 5 MB，請先縮小檔案。');
 if(!Number.isFinite(file.size)||file.size<=0)throw Error('照片檔案是空的。');
}
// Cancellation is cooperative: an in-flight save may finish; committed items stay saved.
export async function runPhotoBatch({entries,prepare,persist,signal,onProgress=()=>{},onSaved=()=>{}}){
 const queue=entries.map(e=>e?.file?{...e}:{file:e}),saved=[],failed=[],warnings=[];let index=0;
 const progress=value=>{try{onProgress(value);}catch{ /* Reporting must never convert a committed photo into a retry. */ }};
 for(;index<queue.length;index++){
  if(signal?.aborted)break;
  const entry=queue[index],file=entry.file;let prepared=entry.prepared,stage='validate';
  try{
   validatePhoto(file);stage='prepare';progress({total:queue.length,completed:index,saved:saved.length,failed:failed.length,name:file.name,stage:prepared?'save':'prepare'});
   if(!prepared){prepared=await prepare(file,{signal});entry.prepared=prepared;}
   if(signal?.aborted)break;
   stage='save';progress({total:queue.length,completed:index,saved:saved.length,failed:failed.length,name:file.name,stage});
   await persist(prepared);
  }catch(error){
   if(signal?.aborted&&(stage!=='save'||error?.name==='AbortError'))break;
   failed.push({file,prepared,stage,error:stage==='save'?'衣物未儲存，請確認空間後重試。':error?.message||'照片無法處理。'});progress({total:queue.length,completed:index+1,saved:saved.length,failed:failed.length,name:file.name,stage:'item-complete'});continue;
  }
  saved.push(prepared);try{onSaved(prepared);}catch{warnings.push(file.name+' 已儲存，但畫面更新失敗；請重新整理核對，不必重複加入。');}
  progress({total:queue.length,completed:index+1,saved:saved.length,failed:failed.length,name:file.name,stage:'item-complete'});
 }
 return {saved,failed,warnings,remaining:queue.slice(index),cancelled:Boolean(signal?.aborted),total:queue.length};
}
