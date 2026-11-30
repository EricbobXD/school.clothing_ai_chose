import {useEffect,useRef,useState} from 'react';
import {exportWardrobe,parseWardrobeBackup,planWardrobeImport,MAX_BACKUP_BYTES} from './wardrobeBackup.js';
export default function BackupControls({items,disabled,onImport,compact=false}){
  const input=useRef(null),dialog=useRef(null),[pending,setPending]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{if(pending)dialog.current.showModal();},[pending]);
  useEffect(()=>{setMessage('');},[items.length]);
  async function download(){setBusy(true);setMessage('');try{
    const text=await exportWardrobe(items),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='yixu-wardrobe-'+new Intl.DateTimeFormat('sv-SE').format(new Date())+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){setMessage(error.message);}finally{setBusy(false);}}
  async function choose(event){const file=event.target.files[0];if(!file)return;setBusy(true);setMessage('');try{
    if(file.size>MAX_BACKUP_BYTES)throw new Error('備份檔最大 200 MB。');
    const records=parseWardrobeBackup(await file.text());setPending(records);
  }catch(error){setMessage(error.message);}finally{event.target.value='';setBusy(false);}}
  async function confirm(){setBusy(true);try{
    const result=await onImport(pending);if(result){setMessage(`已加入 ${result.added} 件，略過 ${result.skipped} 件已存在衣物。`);setPending(null);}else setMessage('匯入失敗，現有衣櫥未變更，請確認空間後重試。');
  }catch{setMessage('匯入失敗，請重試。');}finally{setBusy(false);}}
  const plan=pending?planWardrobeImport(items,pending):null;
  return <section className={'backup-controls'+(compact?' backup-compact':'')} aria-label="衣櫥備份">{!compact&&<div><strong>帶著衣櫥走</strong><p>備份包含照片與標籤，可在其他裝置或正式網站匯入。</p></div>}<div className="backup-actions">{!compact&&<button type="button" className="quiet" disabled={disabled||busy||!items.length} onClick={download}>{busy?'處理中…':'↓ 匯出備份'}</button>}<button type="button" className="quiet" disabled={disabled||busy} onClick={()=>input.current.click()}>↑ 匯入備份</button><input ref={input} className="visually-hidden" type="file" accept=".json,application/json" aria-label="選擇衣櫥備份檔" onChange={choose}/></div>{message&&<p className="backup-message" role={message.startsWith("已加入")?"status":"alert"}>{message}</p>}{pending&&<dialog ref={dialog} onClose={()=>{if(!busy)setPending(null);}} onCancel={event=>{if(busy)event.preventDefault();}} aria-labelledby="import-title"><h2 id="import-title">匯入衣櫥備份</h2><p>新增 {plan.items.length} 件，略過 {plan.skipped} 件已存在衣物。</p><p>現有照片與標籤會保留。同一識別碼的衣物不會被覆寫。</p><p className="small">僅在此瀏覽器讀取與保存，不會上傳到伺服器。</p>{message&&<p role="alert">{message}</p>}<div className="dialog-actions"><button type="button" className="quiet" disabled={busy} onClick={()=>setPending(null)}>取消</button><button type="button" className="primary" disabled={busy||disabled} onClick={confirm}>{busy?'匯入中…':'確認匯入'}</button></div></dialog>}</section>;
}
