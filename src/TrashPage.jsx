import {useCallback,useEffect,useRef,useState} from 'react';
import {loadTrash,restoreTrashBatch,deleteTrashBatch,TRASH_LIMIT} from './wardrobeStore.js';

function TrashPhoto({item}){
 const [url,setUrl]=useState('');
 useEffect(()=>{const blob=item.thumbnail||item.blob;if(!(blob instanceof Blob))return;const value=URL.createObjectURL(blob);setUrl(value);return()=>URL.revokeObjectURL(value);},[item]);
 return url?<img src={url} alt={item.name} loading="lazy"/>:<span className="trash-photo-placeholder">{item.category}</span>;
}
export default function TrashPage({onChanged,disabled}){
 const [items,setItems]=useState([]),[selected,setSelected]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[pending,setPending]=useState([]),[deleteError,setDeleteError]=useState('');
 const confirmation=useRef(null),all=useRef(null),noticeFocus=useRef(null),alive=useRef(true),sequence=useRef(0);
 const refresh=useCallback(async()=>{const turn=++sequence.current;const rows=(await loadTrash()).sort((a,b)=>b.deletedAt.localeCompare(a.deletedAt));if(!alive.current||turn!==sequence.current)return;setItems(rows);setSelected(old=>old.filter(x=>rows.some(row=>row.id===x.id&&row.deletedAt===x.deletedAt&&(row.revision||0)===(x.revision||0))));},[]);
 useEffect(()=>{alive.current=true;refresh().catch(()=>setError('無法讀取垃圾桶，請按重新讀取。')).finally(()=>setLoading(false));const sync=()=>refresh().catch(()=>setError('同步失敗，請重新讀取垃圾桶。'));window.addEventListener('focus',sync);const channel='BroadcastChannel' in window?new BroadcastChannel('yixu-wardrobe-updates'):null;if(channel)channel.onmessage=sync;return()=>{alive.current=false;window.removeEventListener('focus',sync);channel?.close();};},[refresh]);
 useEffect(()=>{if(all.current)all.current.indeterminate=selected.length>0&&selected.length<items.length;},[selected,items]);
 useEffect(()=>{if(notice)noticeFocus.current?.focus({preventScroll:true});},[notice]);
 const locked=busy||disabled||loading;
 const snapshot=item=>({id:item.id,deletedAt:item.deletedAt,revision:item.revision||0});
 function toggle(item){setSelected(old=>old.some(x=>x.id===item.id)?old.filter(x=>x.id!==item.id):[...old,snapshot(item)]);}
 function askDelete(rows){setDeleteError('');setPending(rows.map(snapshot));confirmation.current.showModal();}
 async function perform(selection,action){
  if(busy||disabled||!selection.length)return;setBusy(true);setError('');setDeleteError('');setNotice('');let committed=false;
  try{
   await (action==='restore'?restoreTrashBatch:deleteTrashBatch)(selection);committed=true;
   setSelected(old=>old.filter(x=>!selection.some(y=>y.id===x.id)));setPending([]);confirmation.current.close();
   setNotice(`已${action==='restore'?'還原':'永久清除'} ${selection.length} 件衣物。`);
   await refresh();await onChanged();
  }catch(cause){const message=committed?'操作已完成，但畫面同步失敗；請重新讀取，勿重複操作。':cause.name==='QuotaExceededError'?'儲存空間不足，這次未處理任何衣物；釋放空間後可重試。':cause.message||'操作未完成，請重試。';if(action==='delete'&&!committed)setDeleteError(message);else setError(message);}
  finally{setBusy(false);}
 }
 return <section className="trash-page" aria-labelledby="trash-page-title" aria-busy={busy||loading}>
  <header className="trash-page-heading"><div><h1 id="trash-page-title">垃圾桶 <small>{items.length} / {TRASH_LIMIT}</small></h1><p>不參與推薦，不包含在備份中；永久清除無法復原。</p></div><button type="button" className="quiet" disabled={locked} onClick={async()=>{setError('');try{await refresh();await onChanged();}catch{setError('重新讀取失敗，請稍後重試。');}}}>重新讀取</button></header>
  {error&&<p className="trash-error" role="alert">{error}</p>}<p ref={noticeFocus} tabIndex={-1} className="trash-notice" role="status">{notice}</p>
  {loading?<p>正在讀取垃圾桶…</p>:items.length?<><div className="trash-selection"><label><input ref={all} type="checkbox" disabled={locked} checked={selected.length===items.length} onChange={e=>setSelected(e.target.checked?items.map(snapshot):[])}/>全選回收衣物</label><span>已選 {selected.length} 件</span><button type="button" className="quiet" disabled={locked||!selected.length} onClick={()=>perform(selected,'restore')}>還原所選</button><button type="button" className="quiet danger" disabled={locked||!selected.length} onClick={()=>askDelete(items.filter(x=>selected.some(y=>y.id===x.id)))}>清除所選</button></div>
  <ul className="trash-grid">{items.map(item=><li key={item.id} className={selected.some(x=>x.id===item.id)?'is-selected':''}><label className="trash-select"><input type="checkbox" aria-label={'選取 '+item.name} checked={selected.some(x=>x.id===item.id)} disabled={locked} onChange={()=>toggle(item)}/><span>選取</span></label><div className="trash-photo"><TrashPhoto item={item}/></div><h2>{item.name}</h2><p>{item.category} · {new Date(item.deletedAt).toLocaleString('zh-TW')}</p><div className="trash-item-actions"><button type="button" className="quiet" aria-label={'還原 '+item.name} disabled={locked} onClick={()=>perform([snapshot(item)],'restore')}>還原</button><button type="button" className="quiet danger" aria-label={'清除 '+item.name} disabled={locked} onClick={()=>askDelete([item])}>清除</button></div></li>)}</ul></>:<div className="trash-empty"><h2>垃圾桶是空的</h2><p>從衣櫥移除的衣物會顯示在這裡。</p><a href="#closet" className="quiet">返回衣櫥</a></div>}
  <dialog ref={confirmation} className="trash-delete-dialog" aria-labelledby="trash-delete-title" onCancel={e=>{if(busy)e.preventDefault();}} onClose={()=>{setPending([]);setDeleteError('');}}><h2 id="trash-delete-title">永久清除 {pending.length} 件衣物？</h2><p>照片與標籤將從本機刪除，無法復原。</p><ul>{pending.map(x=><li key={x.id}>{items.find(y=>y.id===x.id)?.name||x.id}</li>)}</ul>{deleteError&&<p role="alert">{deleteError}</p>}<div className="dialog-actions"><button type="button" className="quiet" disabled={busy} onClick={()=>confirmation.current.close()}>取消</button><button type="button" className="primary" disabled={busy} onClick={()=>perform(pending,'delete')}>{busy?'處理中…':'確認永久清除'}</button></div></dialog>
 </section>;
}
