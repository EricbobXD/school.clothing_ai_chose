'use strict';
const $=id=>document.getElementById(id),video=$('video'),overlay=$('overlay');
let token='',session='',stream=null,running=false,generation=0,result=null,controller=null;
const clothing=()=>document.querySelector('input[name=clothing]:checked').value;
function setup(){document.getElementById('setup').hidden=false;for(const el of document.querySelectorAll('.heading,.workspace,.privacy'))el.hidden=true;}
function status(title,detail='',kind=''){ $('status-title').textContent=title;$('status-detail').textContent=detail;$('status-box').className='status '+kind; }
function progress(n){$('progress').value=n;$('count').textContent=`${n} / 6`;}
function clearCamera(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;overlay.getContext('2d').clearRect(0,0,overlay.width,overlay.height);$('camera-state').textContent='鏡頭已關閉';$('stop').disabled=true;$('facing').disabled=false;}
function stop(){generation++;running=false;if(controller)controller.abort();clearCamera();$('start').disabled=!token;$('again').hidden=true;progress(0);status('已停止','影像未保存，可重新開始。');}
async function reset(){const response=await fetch('/api/reset',{method:'POST',headers:{'X-Camera-Token':token,'X-Camera-Session':session}});if(!response.ok)throw new Error('本機工作階段無法建立，請重新整理。');}
function points(rows){const ctx=overlay.getContext('2d');overlay.width=video.videoWidth;overlay.height=video.videoHeight;ctx.clearRect(0,0,overlay.width,overlay.height);if(!rows?.length)return;const pairs=[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]];ctx.strokeStyle='#f0d3a3';ctx.fillStyle='#fff';ctx.lineWidth=3;for(const [a,b]of pairs){ctx.beginPath();ctx.moveTo(rows[a].x*overlay.width,rows[a].y*overlay.height);ctx.lineTo(rows[b].x*overlay.width,rows[b].y*overlay.height);ctx.stroke();}for(const i of [11,12,23,24,27,28]){ctx.beginPath();ctx.arc(rows[i].x*overlay.width,rows[i].y*overlay.height,5,0,Math.PI*2);ctx.fill();}}
function finish(data){result=data;running=false;clearCamera();$('start').disabled=false;$('start').textContent='再分析一次';progress(6);$('result').hidden=false;$('result-title').textContent=data.title;$('tips').replaceChildren(...data.tips.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));$('preference').textContent=`可自行參考的比例偏好：${data.suggestedPreference}（不會自動更改網站設定）`;$('basis').textContent=data.basis;status('本次建議已完成','鏡頭已自動關閉，建議可下載或重新分析。','success');}
async function frame(run){if(!running||run!==generation)return;try{
 if(video.readyState<2)throw new Error('鏡頭畫面尚未就緒，請重新開始。');
 const canvas=document.createElement('canvas'),scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));if(!blob)throw new Error('無法擷取畫面，請重試。');
 controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
 let response;try{response=await fetch('/api/frame',{method:'POST',headers:{'Content-Type':'image/jpeg','X-Camera-Token':token,'X-Camera-Session':session,'X-Clothing-Fit':clothing()},body:blob,signal:controller.signal});}finally{clearTimeout(timeout);}
 if(!running||run!==generation)return;
 const data=await response.json();if(!response.ok)throw new Error(data.message||'本機分析失敗，請重試。');
 if(data.status==='complete'){finish(data);return;}points(data.points);progress(data.progress||0);status(data.status==='sample'?'保持這個姿態': '請調整畫面',data.message,data.status==='sample'?'':'error');
 setTimeout(()=>frame(run),650);
 }catch(error){if(!running||run!==generation)return;running=false;clearCamera();$('start').disabled=false;progress(0);status('本次分析未完成',error.name==='AbortError'?'本機推論逾時，請重試或重新啟動 Python。':error.message,'error');}}
async function start(){if(running||!token)return;if(clothing()!=="close"){status("請先確認衣物輪廓","請換成可看清輪廓的合身衣褲；寬鬆或不確定時，暫不開鏡頭分析。","error");return;}const run=++generation;running=true;result=null;$('result').hidden=true;$('start').disabled=true;$('facing').disabled=true;progress(0);status('正在開啟鏡頭','允許鏡頭後，請退至全身完整入鏡。');try{
 session=crypto.randomUUID();await reset();
 if(!navigator.mediaDevices?.getUserMedia)throw new Error('瀏覽器不支援鏡頭；請用電腦 Chrome／Edge 開啟 localhost。');
 const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:$('facing').value},width:{ideal:720},height:{ideal:960}},audio:false});
 if(!running||run!==generation){next.getTracks().forEach(t=>t.stop());return;}stream=next;video.srcObject=stream;await video.play();
 if(!running||run!==generation)return;$('guide').hidden=true;$('stop').disabled=false;$('camera-state').textContent='僅在此電腦處理';frame(run);
 }catch(error){if(run!==generation)return;running=false;clearCamera();$('start').disabled=false;status('無法開啟鏡頭',error.name==='NotAllowedError'?'鏡頭權限被拒絕。請在網址列允許鏡頭，再按開始。':error.name==='NotFoundError'?'找不到鏡頭，請確認已連接裝置。':error.message,'error');}}
$('start').onclick=start;$('stop').onclick=stop;$('again').onclick=start;
document.querySelectorAll('input[name=clothing]').forEach(input=>input.onchange=()=>{if(running){stop();status('衣物條件已變更','請重新開始，避免沿用剛才的畫面。');}result=null;$('result').hidden=true;progress(0);});
$('download').onclick=()=>{if(!result)return;const blob=new Blob([JSON.stringify({...result,createdAt:new Date().toISOString(),clothingSelfConfirmed:true},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='yixu-proportion-advice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
addEventListener('pagehide',()=>{generation++;running=false;if(controller)controller.abort();clearCamera();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop();});
(async()=>{if(!['127.0.0.1','localhost'].includes(location.hostname)||location.protocol!=='http:'){ $('setup').hidden=false;status('需要本機 Python 工具','請依上方步驟啟動後，從 localhost 使用鏡頭。');return;}try{const response=await fetch('/api/health');if(!response.ok)throw new Error();const data=await response.json();if(!data.ready||!data.token)throw new Error();token=data.token;$('start').disabled=false;status('準備好了','確認衣物狀態，按開始後才會使用鏡頭。');}catch{$('setup').hidden=false;status('本機服務尚未啟動','請在終端機執行 python tools/body_camera.py，再開啟顯示的網址。','error');}})();
