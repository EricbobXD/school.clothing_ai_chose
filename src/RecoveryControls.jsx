import {useEffect,useState} from 'react';
import {loadTrash} from './wardrobeStore.js';
export default function RecoveryControls({refreshToken,onRestore,disabled}){
 const [items,setItems]=useState([]),[error,setError]=useState('');
 useEffect(()=>{let active=true;loadTrash().then(rows=>{if(active)setItems(rows.sort((a,b)=>b.deletedAt.localeCompare(a.deletedAt)));}).catch(()=>{if(active)setError('無法讀取回收區，請重新整理後再試。');});return()=>{active=false;};},[refreshToken]);
 return <details className="recovery-controls"><summary>已移除衣物 · {items.length} 件</summary><p className="small">衣物暫存於本機，重新開啟仍可復原；未復原前不參與推薦，也不包含在完整備份；照片仍占用本機空間。</p>{error&&<p role="alert">{error}</p>}{!items.length?<p>目前沒有待復原衣物。</p>:<ul>{items.map(item=><li key={item.id}><div><strong>{item.name}</strong><span>{item.category} · {new Date(item.deletedAt).toLocaleString('zh-TW')}</span></div><button type="button" className="quiet" disabled={disabled} onClick={async()=>{setError('');if(!await onRestore(item.id))setError('復原失敗，可能已在其他分頁復原，或已有相同衣物。請重新整理後確認。');}}>復原</button></li>)}</ul>}</details>;
}
