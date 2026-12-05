import {useEffect,useRef} from 'react';
import {canCombine} from './garmentSchema.js';
import {matchesStyleRange} from './stylePreferences.js';
export default function ReplacementDialog({target,selected,wardrobe,onSelect,onClose,styleRange,error}){
 const dialog=useRef(null);useEffect(()=>{dialog.current.showModal();},[]);
 const candidates=wardrobe.filter(item=>matchesStyleRange(item,styleRange)&&item.category===target.category&&!selected.some(other=>other.id===item.id)&&canCombine(selected.map(other=>other.id===target.id?item:other)));
 return <dialog ref={dialog} className="picker-dialog replacement-dialog" onClose={onClose} aria-labelledby="replacement-title"><h2 id="replacement-title">更換這件{target.category}</h2><p>正在更換「{target.name}」。其他單品與指定衣物會保留。</p>{error&&<p role="alert">{error}</p>}{candidates.length?<div className="picker-grid">{candidates.map(item=><button type="button" className="picker-item quiet" key={item.id} aria-label={'換成 '+item.name} onClick={()=>onSelect(item.id)}><div className="picker-photo"><img loading="lazy" decoding="async" src={item.thumbnailUrl||item.url} alt={item.name}/></div><span>{item.name}</span><small>{item.subtype!=='未設定'?item.subtype:item.category}</small></button>)}</div>:<p>目前沒有可替換的同分類衣物，可先到衣櫥加入或調整套疊角色。</p>}<div className="dialog-actions"><button type="button" className="quiet" onClick={onClose}>取消更換</button></div></dialog>;
}
