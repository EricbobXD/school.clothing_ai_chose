import {Fragment,useEffect,useRef,useState} from 'react';
import {garmentCompleteness,renamePatch} from './closetOrganization.js';
import {categories,subtypes,subtypesFor,fitsFor,occasions,occasionsOf,layers,categoryPatch,dimensions,dimensionFields,dimensionLabels} from './garmentSchema.js';
import {garmentStyles} from './stylePreferences.js';
import ColorSwatches from './ColorSwatches.jsx';
import ColorDialog from './ColorDialog.jsx';
const conflictLabels={name:'名稱',notes:'備註',color:'主色',secondaryColor:'輔色',category:'分類',styleCategory:'款式',subtype:'細分類',fit:'鬆緊',thickness:'厚薄',layering:'套疊',reviewed:'確認狀態',...dimensionLabels};
export default function ItemEditor({item,onUpdate:writeItem,onRemove,onStyle,disabled,selectionMode,selected,onSelect,onEditStart,onEditEnd}) {
  const baseline=useRef({...item}),conflictRef=useRef(null);
  const [conflict,setConflict]=useState(null);
  function beginEdit(){baseline.current={...item};conflictRef.current=null;setConflict(null);onEditStart();}
  function reloadConflict(){const latest=conflictRef.current?item:null;if(!latest)return;clearTimeout(noteTimer.current);baseline.current={...latest};nameRef.current=lastSavedName.current=latest.name;notesRef.current=lastSavedNotes.current=latest.notes||'';setNameDraft(latest.name);setNotes(latest.notes||'');setConflict(null);conflictRef.current=null;setSaveState('已載入其他分頁版本，本次草稿已捨棄。');}
  const [colorOpen,setColorOpen]=useState(false);
  const [editing,setEditing]=useState(false);
  const editorRef=useRef(null);
  const [notes,setNotes]=useState(item.notes || "");
  const [nameDraft,setNameDraft]=useState(item.name);const nameRef=useRef(item.name),lastSavedName=useRef(item.name);
  const completeness=garmentCompleteness(item);
  const [saveState,setSaveState]=useState(''),[pending,setPending]=useState(0);
  const queue=useRef(Promise.resolve()),notesRef=useRef(item.notes||''),noteTimer=useRef(null),lastSavedNotes=useRef(item.notes||'');
  useEffect(()=>()=>clearTimeout(noteTimer.current),[]);
  useEffect(()=>{if(notesRef.current===lastSavedNotes.current){notesRef.current=item.notes||'';lastSavedNotes.current=item.notes||'';setNotes(item.notes||'');}},[item.notes]);
  function onUpdate(id,patch){
    setPending(n=>n+1);setSaveState('儲存中…');
    const task=queue.current.catch(()=>{}).then(async()=>{if(conflictRef.current)return false;const keys=patch.reviewed===true?Object.keys(baseline.current).filter(k=>!['id','url','thumbnailUrl','blob','thumbnail','revision','updatedAt','processing','prediction','modelAssessment','colorAnalysis'].includes(k)):Object.keys(patch).filter(k=>k!=='occasionToggle');const expected=Object.fromEntries(keys.map(k=>[k,baseline.current[k]]));try{const ok=await writeItem(id,patch,{expected});if(ok)baseline.current={...baseline.current,...patch};return ok;}catch(error){if(error.code==='FIELD_CONFLICT'){error.attempted={...patch};conflictRef.current=error;setConflict(error);}setSaveState(error.message||'儲存失敗');return false;}});queue.current=task;
    return task.then(ok=>{setSaveState(ok?'✓ 已儲存':'儲存失敗，修改尚未保存，請重試');return ok;}).finally(()=>setPending(n=>n-1));
  }
  useEffect(()=>{if(nameRef.current===lastSavedName.current){nameRef.current=item.name;lastSavedName.current=item.name;setNameDraft(item.name);}},[item.name]);
  async function flushNotes(){clearTimeout(noteTimer.current);if(nameRef.current!==lastSavedName.current){let patch;try{patch=renamePatch(nameRef.current);}catch(error){setSaveState('儲存失敗：'+error.message);return false;}const submitted=nameRef.current;const ok=await onUpdate(item.id,patch);if(!ok)return false;lastSavedName.current=patch.name;if(nameRef.current===submitted){nameRef.current=patch.name;setNameDraft(patch.name);}}if(notesRef.current!==lastSavedNotes.current){const value=notesRef.current;const ok=await onUpdate(item.id,{notes:value});if(!ok)return false;lastSavedNotes.current=value;}await queue.current;return true;}

  useEffect(()=>{if(editing)editorRef.current?.showModal();},[editing]);
  async function closeEditor(){if(!await flushNotes())return;editorRef.current?.close();setEditing(false);onEditEnd();}
  const stateLabel=item.reviewed?'已確認':item.processing?.classification==='failed'?'辨識失敗 · 待確認':'待確認';
  return <div className={"item wardrobe-card"+(selected?" is-selected":"")}>
    {selectionMode&&<label className="garment-selection"><input type="checkbox" checked={selected} onChange={onSelect} aria-label={'選取 '+item.name}/><span>選取</span></label>}
    <button type="button" className="garment-open" onClick={()=>{if(selectionMode)onSelect();else{beginEdit();setEditing(true);}}} aria-label={(selectionMode?'選取衣物 ':'編輯衣物 ')+item.name}>
      <span className="garment-image"><img loading="lazy" decoding="async" src={item.thumbnailUrl||item.url} alt={item.name}/></span>
      <span className="garment-name">{item.name}</span>
      <span className="garment-summary"><span>{item.category}{item.subtype&&item.subtype!=='未設定'?' · '+item.subtype:''}</span><span className={'garment-state'+(item.reviewed?' confirmed':'')}>{stateLabel}</span></span>
    </button>
    <p className="garment-completeness" title={completeness.missing.length?'建議補充：'+completeness.missing.join('、'):'建議欄位均已填寫，仍需核對正確性'}>{completeness.missing.length?'建議欄位 '+completeness.filled+'/'+completeness.total+' · 缺'+completeness.missing.slice(0,2).join('、')+(completeness.missing.length>2?'等':''):'建議欄位已填齊'}</p>
    <button type="button" className="style-from-item" disabled={disabled||item.category==='未分類'} title={item.category==='未分類'?'請先確認衣物分類':'固定這件，前往搭配設定'} onClick={()=>onStyle(item)}>以這件搭配</button>
    <button type="button" className="garment-colors" aria-label={'修改主輔色 '+item.name} onClick={()=>{beginEdit();setColorOpen(true);}}><ColorSwatches item={item}/></button>
    {editing&&<dialog className="garment-detail" ref={editorRef} aria-label={'衣物詳情 '+item.name} onCancel={event=>{event.preventDefault();closeEditor();}} onClose={()=>{setEditing(false);onEditEnd();}}>
      <header className="garment-detail-header"><div><h2>衣物詳情</h2><p>{item.name}</p></div><button type="button" className="quiet" onClick={closeEditor} aria-label="返回衣櫥">← 返回衣櫥</button></header>
      <div className="garment-detail-body">{conflict&&<div className="field-conflict" role="alert"><p>{conflict.message} 本次內容尚未覆寫其他分頁。</p><p className="conflict-draft">本次修改：{Object.entries(conflict.attempted||{}).filter(([key])=>key in conflictLabels).map(([key,value])=>conflictLabels[key]+'：'+(key==='reviewed'?(value?'已確認':'待確認'):String(value??'未設定'))).join('；')}</p><button type="button" className="quiet" onClick={reloadConflict}>載入其他分頁版本（捨棄本次草稿）</button></div>}<div className="garment-detail-overview"><img decoding="async" className="garment-detail-photo" src={item.url} alt={item.name}/><p className="garment-detail-status" role={saveState.includes('失敗')?'alert':'status'}>{stateLabel} · {saveState||'修改會自動儲存'}</p>
      <label className="garment-name-edit">衣物名稱<input aria-label="衣物名稱" maxLength={120} value={nameDraft} onChange={event=>{setNameDraft(event.target.value);nameRef.current=event.target.value;setSaveState('尚未儲存');clearTimeout(noteTimer.current);noteTimer.current=setTimeout(()=>flushNotes(),600);}} onBlur={flushNotes}/></label><button type="button" className="quiet" onClick={()=>{nameRef.current=item.name;lastSavedName.current=item.name;setNameDraft(item.name);setSaveState('');}}>還原名稱輸入</button>
      <p className="garment-detail-completeness">{completeness.missing.length?'建議補充：'+completeness.missing.join('、'):'建議欄位已填齊，請依實際衣物確認。'}（填齊不代表已確認分類）</p>
      <button type="button" className="quiet" onClick={()=>setColorOpen(true)}>調整主輔色</button>
      {!item.reviewed&&item.modelAssessment&&<p className="model-assessment">分類候選：{item.modelAssessment.suggestedCategory}{item.modelAssessment.subtypeAccepted?"／"+item.modelAssessment.suggestedSubtype:""} · {item.modelAssessment.calibrated?"校準分數":"分數"} {Math.round(item.modelAssessment.score*100)}%<span>分數不代表準確率；請確認主體與分類，其他欄位可手動補充。{item.modelAssessment.confidenceReason==="insufficient-calibration-samples"&&" 此類校準樣本不足，請手動確認。"}</span>{item.modelAssessment.accepted&&item.category==="未分類"&&<button type="button" className="quiet accept-model-category" disabled={disabled} onClick={()=>onUpdate(item.id,{...categoryPatch(item.modelAssessment.suggestedCategory),reviewed:true,...(item.modelAssessment.subtypeAccepted&&subtypes[item.modelAssessment.suggestedCategory]?.includes(item.modelAssessment.suggestedSubtype)?{subtype:item.modelAssessment.suggestedSubtype}:{})})}>確認此分類</button>}</p>}</div><div className="garment-fields"><fieldset disabled={disabled}>{[['category','分類',categories],['styleCategory','衣物款式',garmentStyles],['subtype','細分類',['未設定',...subtypesFor(item.category,item.subtype)]],['fit','鬆緊',fitsFor(item.category)],...dimensionFields(item.category).map(field=>[field,dimensionLabels[field],dimensions[field]]),['thickness','厚薄',['未設定','適中','輕薄','保暖']]].map(([field,label,options])=><Fragment key={field}>{field==='category'&&<h3 className="garment-field-heading">基本分類</h3>}{field==='fit'&&<h3 className="garment-field-heading">版型與穿著</h3>}<label>{label}<select value={options.includes(item[field])?item[field]:'未設定'} onChange={event=>onUpdate(item.id,field==='category'?categoryPatch(event.target.value):{[field]:event.target.value})}>{options.map(value=><option key={value}>{value}</option>)}</select></label></Fragment>)}{['上衣','外套'].includes(item.category)&&<label>套疊角色<select value={item.layering || '不可套疊'} onChange={event=>onUpdate(item.id,{layering:event.target.value})}>{layers.map(value=><option key={value}>{value}</option>)}</select><span className="small">內層貼身、中層疊穿、外層罩穿。同分類不同層可組合；仍需確認尺寸。</span></label>}<fieldset className="occasion-options"><legend>適用場合（可複選）</legend><p className="small">不勾選表示不限；其他需求可填備註。</p>{occasions.map(value=><label key={value}><input type="checkbox" checked={occasionsOf(item).includes(value)} onChange={event=>onUpdate(item.id,{occasionToggle:{value,checked:event.target.checked}})} />{value}</label>)}</fieldset><label>備註<textarea aria-label="備註" rows={3} maxLength={1000} value={notes} placeholder="例如：容易皺、適合搭哪件衣物…" onChange={event=>{const value=event.target.value;setNotes(value);notesRef.current=value;setSaveState('尚未儲存');clearTimeout(noteTimer.current);noteTimer.current=setTimeout(()=>flushNotes(),600);}} onBlur={flushNotes} /></label></fieldset></div>
      </div><footer className="garment-detail-footer"><button type="button" className="quiet" disabled={disabled} onClick={async()=>{if(!await flushNotes())return;try{await onRemove(item.id);}catch(error){setSaveState('移除失敗：'+(error.message||'請重試，衣物仍保留。'));}}}>移除此衣物</button><button type="button" className="primary" disabled={disabled||item.category==='未分類'} onClick={async()=>{if(!await flushNotes())return;const saved=await onUpdate(item.id,{reviewed:true});if(saved)closeEditor();}}>確認衣物資料</button></footer>
    </dialog>}
    {colorOpen&&<ColorDialog conflict={conflict} onReload={()=>{reloadConflict();setColorOpen(false);if(!editing)onEditEnd();}} item={item} onUpdate={onUpdate} disabled={disabled} onClose={()=>{setColorOpen(false);if(!editing)onEditEnd();}}/>}
  </div>;
}

