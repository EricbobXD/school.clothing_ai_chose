import {garmentStyles} from './stylePreferences.js';
import {useEffect,useRef,useState} from 'react';
import {categories,subtypes,subtypesFor,fitsFor,dimensionFields,dimensionLabels,dimensions,layers,occasions,occasionsOf,categoryPatch} from './garmentSchema.js';
export default function ClassificationReviewDialog({items,onConfirm,onClose}){
 const dialog=useRef(null),[drafts,setDrafts]=useState(()=>Object.fromEntries(items.map(item=>[item.id,{...item,occasions:occasionsOf(item)}]))),[saving,setSaving]=useState(false),[error,setError]=useState('');
 useEffect(()=>{dialog.current.showModal();return()=>dialog.current?.close();},[]);
 const missing=items.filter(item=>!drafts[item.id]?.category||drafts[item.id].category==='未分類').length;
 function change(id,patch){setDrafts(current=>({...current,[id]:{...current[id],...patch}}));}
 async function confirm(){
  if(saving||missing)return;setSaving(true);setError('');
  try{if(!await onConfirm(drafts))setError('確認結果未儲存，請重試。');}
  catch{setError('確認結果未儲存，請重試。');}
  finally{setSaving(false);}
 }
 return <dialog ref={dialog} className="classification-review-dialog" aria-labelledby="classification-review-title" onCancel={event=>{event.preventDefault();if(!saving)onClose();}}>
  <header><div><p className="small">最後一步 · 確認衣物資料</p><h2 id="classification-review-title">請檢查與填寫衣物分類</h2><p>共 {items.length} 件。照片已保存；辨識失敗或跳過辨識時，請直接手動選擇分類。顏色可於衣物詳情調整；細項請確認填寫，不確定可保留未設定。衣物款式請依商品資訊或自己的定位填寫，不以模特兒性別判斷。</p></div><button type="button" className="quiet" disabled={saving} onClick={onClose}>稍後確認</button></header>
  <div className="classification-review-grid">{items.map(item=>{const draft=drafts[item.id],category=draft.category;return <article key={item.id}>
   <img loading="lazy" decoding="async" src={item.thumbnailUrl||item.url} alt={item.name}/><h3>{item.name}</h3>
   <p className="small">{item.modelAssessment?'自動分類：'+item.modelAssessment.suggestedCategory:'未能自動分類，請手動選擇'}</p>
   <fieldset disabled={saving} className="classification-review-fields"><legend className="visually-hidden">{item.name} 的衣物資料</legend>
   <label>分類<select value={category} onChange={event=>change(item.id,categoryPatch(event.target.value))}>{categories.map(value=><option key={value}>{value}</option>)}</select></label>
   {category!=='未分類'&&<>
   {[['styleCategory','衣物款式',garmentStyles],['subtype','細分類',['未設定',...subtypesFor(category,draft.subtype)]],['fit','鬆緊',fitsFor(category)],...dimensionFields(category).map(field=>[field,dimensionLabels[field],dimensions[field]]),['thickness','厚薄',['未設定','適中','輕薄','保暖']],...(['上衣','外套'].includes(category)?[['layering','套疊角色',layers]]:[])].map(([key,label,options])=><label key={key}>{label}<select value={options.includes(draft[key])?draft[key]:options[0]} onChange={event=>change(item.id,{[key]:event.target.value})}>{options.map(value=><option key={value}>{value}</option>)}</select></label>)}
   <fieldset className="review-occasions"><legend>適用場合（可複選）</legend>{occasions.map(value=><label key={value}><input type="checkbox" checked={draft.occasions.includes(value)} onChange={event=>change(item.id,{occasions:event.target.checked?[...draft.occasions,value]:draft.occasions.filter(option=>option!==value)})}/>{value}</label>)}</fieldset>
   <label className="review-notes">備註<textarea rows={2} maxLength={1000} value={draft.notes||''} onChange={event=>change(item.id,{notes:event.target.value})}/></label>
   </>}
   </fieldset>
  </article>;})}</div>
  <footer><div aria-live="polite">{error?<p role="alert">{error}</p>:missing?<p>還有 {missing} 件需要選擇分類</p>:<p>細項可保留未設定，確認後將一併儲存</p>}</div><button type="button" className="primary" disabled={saving||missing>0} onClick={confirm}>{saving?'儲存中…':'確認全部資料（'+items.length+' 件）'}</button></footer>
 </dialog>;
}
