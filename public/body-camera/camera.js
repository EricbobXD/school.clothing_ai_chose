import {summarize} from './rules.mjs?v=3';
import {drawPose} from './overlay.mjs?v=1';
const $=id=>document.getElementById(id),video=$('video'),overlay=$('overlay');
const analysisAvailable=Boolean(globalThis.Worker&&globalThis.OffscreenCanvas&&globalThis.createImageBitmap&&globalThis.WebAssembly);
let worker=null,serial=0,pending=new Map(),stream=null,running=false,previewing=false,generation=0,result=null,samples=[];
let lastPoints=[],analysisTimer=null,lastReason='尚未取得可用畫面';
function incomplete(reason){generation++;running=false;release();samples=[];progress(0);$('start').disabled=!analysisAvailable;$('start').textContent='重新檢查';status('本次分析未完成',reason+' 鏡頭已關閉；調整後按「重新檢查」，或返回個人設定手動選擇比例偏好。','error');}

const clothing=()=>document.querySelector('input[name=clothing]:checked').value;
function status(title,detail='',kind=''){$('status-title').textContent=title;$('status-detail').textContent=detail;$('status-box').className='status '+kind;}
function progress(n){$('progress').value=n;$('count').textContent=`${n} / 6`;}
function release(){
 clearTimeout(analysisTimer);analysisTimer=null;document.body.dataset.analysisState='idle';
 stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
 if(worker)worker.terminate();worker=null;
 for(const item of pending.values()){clearTimeout(item.timer);item.reject(new Error('本次分析已停止。'));}pending.clear();
 lastPoints=[];drawPose(overlay);$('landmark-state').textContent='點位尚未偵測';
 $('camera-state').textContent='鏡頭已關閉';$('stop').disabled=true;$('facing').disabled=false;$('device').disabled=false;$('preview').disabled=false;previewing=false;$('guide').hidden=false;
}
function stop(){generation++;running=false;release();samples=[];progress(0);$('start').disabled=!analysisAvailable;status('已停止','影像未保存，可重新開始。');}
function cameraError(error){return error.name==='NotAllowedError'?'鏡頭權限被拒絕，請在網站權限允許後重試。':error.name==='NotFoundError'?'找不到鏡頭，請確認電腦或手機鏡頭可用。':error.name==='NotReadableError'?'鏡頭可能被其他程式占用，請關閉其他視訊程式後重試。':error.name==='OverconstrainedError'?'指定鏡頭無法使用，請改選自動或另一個鏡頭。':error.message;}
async function openCamera(run){
 if(stream?.getVideoTracks().some(t=>t.readyState==='live'))return true;
 const device=$('device').value;
 const next=await navigator.mediaDevices.getUserMedia({video:{...(device?{deviceId:{exact:device}}:{facingMode:{ideal:$('facing').value}}),width:{ideal:720},height:{ideal:960}},audio:false});
 if(run!==generation){next.getTracks().forEach(t=>t.stop());return false;}
 stream=next;video.srcObject=stream;await video.play();if(run!==generation)return false;
 document.querySelector('.stage').dataset.facing=stream.getVideoTracks()[0]?.getSettings?.().facingMode||$('facing').value;
 $('guide').hidden=true;$('camera-state').textContent='鏡頭已開啟 · 僅在本機處理';
 try{const devices=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==='videoinput');const selected=$('device').value;$('device').replaceChildren(new Option('自動（依鏡頭方向）',''),...devices.map((x,i)=>new Option(x.label||`鏡頭 ${i+1}`,x.deviceId)));$('device').value=selected;}catch{ /* Facing mode remains usable if enumeration is unavailable. */ }
 return run===generation&&Boolean(stream?.getVideoTracks().some(t=>t.readyState==='live'));
}
async function preview(){
 if(running||previewing)return;result=null;samples=[];$('result').hidden=true;progress(0);previewing=true;const run=++generation;$('preview').disabled=true;$('start').disabled=true;$('stop').disabled=false;$('facing').disabled=true;$('device').disabled=true;document.body.dataset.analysisState='preview';
 status('正在開啟鏡頭','只開預覽，不載入分析模型、不保存比例結果。');
 try{if(!await openCamera(run))return;$('landmark-state').textContent='僅預覽：按「開始檢查」才會偵測點位';status('鏡頭預覽中',analysisAvailable?'目前不偵測點位；確認選對鏡頭與衣物，再按「開始檢查」。':'目前僅支援預覽；比例分析需更新瀏覽器，仍可手動選擇穿搭偏好。');}
 catch(error){if(run!==generation)return;release();status('無法開啟鏡頭',cameraError(error),'error');}
 finally{if(run===generation){previewing=false;$('start').disabled=!analysisAvailable;$('preview').disabled=false;$('facing').disabled=false;$('device').disabled=false;}}
}
function call(type,extra={},transfer=[]){
 const id=++serial;
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(id);reject(new Error(type==='init'?'模型載入逾時，請檢查網路後重試。':'裝置推論逾時，請重試或換用效能較好的裝置。'));},type==='init'?90000:20000);
  pending.set(id,{resolve,reject,timer});worker.postMessage({type,id,...extra},transfer);
 });
}
async function init(){
 worker=new Worker(new URL('./pose-worker.js?v=3',import.meta.url));
 worker.onmessage=({data})=>{const task=pending.get(data.id);if(!task)return;pending.delete(data.id);clearTimeout(task.timer);data.error?task.reject(new Error(data.error)):task.resolve(data.result);};
 worker.onerror=()=>{for(const task of pending.values()){clearTimeout(task.timer);task.reject(new Error('瀏覽器模型無法執行，請更新瀏覽器後重試。'));}pending.clear();};
 await call('init');
}
function points(rows){
 lastPoints=Array.isArray(rows)?rows:[];overlay.width=video.videoWidth;overlay.height=video.videoHeight;
 const count=drawPose(overlay,$('show-points').checked?lastPoints:[]);
 $('landmark-state').textContent=!$('show-points').checked?'點位已隱藏（分析仍進行）':count?`已標示 ${count} 個關節點 · 不代表比例已通過`:'尚無可信點位，請依右側提示調整';
}
$('show-points').onchange=()=>{if(running)points(lastPoints);};
function finish(data){
 result=data;running=false;release();progress(6);$('start').disabled=false;$('start').textContent='再分析一次';
 document.body.dataset.analysisState='complete';
 $('result').hidden=false;$('result-title').textContent=data.title;
 $('apply-style').textContent='套用比例與配色';
 $('tips').replaceChildren(...data.tips.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
 $('preference').textContent=`可參考的比例偏好：${data.suggestedPreference}。按「套用比例與配色」才會保存粗略輪廓方向，個人偏好仍由你選擇。`;
 $('basis').textContent=data.basis;status('本次建議已完成','鏡頭已自動關閉，影像沒有上傳。','success');
 requestAnimationFrame(()=>{if(matchMedia('(max-width:740px)').matches){$('result').tabIndex=-1;$('result').focus({preventScroll:true});$('result').scrollIntoView({block:'start',behavior:'instant'});}});
}
async function frame(run){
 if(!running||run!==generation)return;
 try{
  if(video.readyState<2)throw new Error('鏡頭畫面尚未就緒，請重新開始。');
  const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  const bitmap=await createImageBitmap(canvas);if(!running||run!==generation){bitmap.close();return;}
  const data=await call('frame',{bitmap,clothing:clothing()},[bitmap]);if(!running||run!==generation)return;
  lastReason=data.message||'尚未取得穩定輪廓';
  if(data.status==='sample'){
   samples.push(data);samples=samples.slice(-6);
   if(samples.length===6){const final=summarize(samples);if(final.status==='complete'){finish(final);return;}samples=[];status('請保持穩定',final.message,'error');}
   else status('保持這個姿態',data.message);
  }else {samples=[];status('請調整畫面',data.message+' 需連續6張穩定畫面；60秒仍未完成會停止，可調整後重試。','error');}
  points(data.points);progress(samples.length);setTimeout(()=>frame(run),650);
 }catch(error){if(!running||run!==generation)return;running=false;release();samples=[];progress(0);$('start').disabled=false;status('本次分析未完成',error.message,'error');}
}
async function start(){
 if(running)return;
 if(clothing()!=='close'){status('請先確認衣物輪廓','請換成可看清輪廓的合身衣褲；寬鬆或不確定時暫不分析。','error');return;}
 const run=++generation;running=true;result=null;samples=[];$('result').hidden=true;progress(0);$('start').disabled=true;$('preview').disabled=true;$('stop').disabled=false;$('facing').disabled=true;$('device').disabled=true;
 document.body.dataset.analysisState='running';
 status('正在載入瀏覽器模型','首次約需下載 17 MB，依網路與裝置可能等待一段時間；不用安裝環境。');
 try{
  await init();if(!running||run!==generation)return;
  status('正在開啟鏡頭','允許後，請退至全身完整入鏡。');
  if(!await openCamera(run)||!running||run!==generation)return;
  $('guide').hidden=true;$('camera-state').textContent='僅在此瀏覽器處理';lastReason='尚未取得可用畫面';
  analysisTimer=setTimeout(()=>{if(running&&run===generation)incomplete('60秒內尚未收集到連續6張穩定畫面。最近原因：'+lastReason);},60000);frame(run);
 }catch(error){
  if(run!==generation)return;running=false;release();$('start').disabled=false;
  status('無法開始分析',cameraError(error),'error');
 }
}
$('start').onclick=start;$('preview').onclick=preview;$('stop').onclick=stop;$('again').onclick=start;
$('facing').onchange=()=>{if(stream||running||previewing)stop();$('device').value='';};$('device').onchange=()=>{if(stream||running||previewing)stop();};
  $('apply-style').onclick=()=>{
   if(!result||result.status!=='complete'||clothing()!=='close')return;
   const ratio=result.metrics.outlineRatio,axis=result.metrics.legTorsoRatio;
   const reference={version:1,source:'browser-pose-outline',confirmed:true,clothingSelfConfirmed:true,createdAt:new Date().toISOString(),outline:ratio>1.12?'upper':ratio<.9?'lower':'balanced',axis:axis<1.2?'shorter':'neutral',colorFamily:'earth'};
   try{const prior=JSON.parse(localStorage.getItem('yixu-body-style-reference-v1'));if(['earth','blue','mono'].includes(prior?.colorFamily))reference.colorFamily=prior.colorFamily;}catch{}
   try{localStorage.setItem('yixu-body-style-reference-v1',JSON.stringify(reference));$('apply-style').textContent='已套用，可返回個人設定';status('比例與配色參考已保存','只保存粗略方向，不保存照片或身體尺寸。可在個人設定清除或改選色系。','success');}catch{status('無法保存參考','請檢查瀏覽器儲存空間後重試。','error');}
  };
document.querySelectorAll('input[name=clothing]').forEach(input=>input.onchange=()=>{if(running)stop();result=null;samples=[];$('result').hidden=true;progress(0);});
$('download').onclick=()=>{
 if(!result)return;
 const blob=new Blob([JSON.stringify({...result,createdAt:new Date().toISOString(),clothingSelfConfirmed:true},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='yixu-proportion-advice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
addEventListener('pagehide',()=>{generation++;running=false;release();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(running||stream||previewing))stop();});
if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){status('需要安全連線與鏡頭支援','請以最新版瀏覽器開啟 HTTPS 網站；內網 HTTP 無法請求鏡頭。','error');}
else if(!analysisAvailable){$('preview').disabled=false;status('此瀏覽器僅支援預覽','可開啟鏡頭預覽；比例分析需更新 Chrome、Edge 或 Safari，仍可手動選擇穿搭偏好。','error');}
else {$('start').disabled=false;$('preview').disabled=false;status('準備好了','可先開啟電腦／手機鏡頭預覽；確認衣物後按開始檢查才載入模型。');}
