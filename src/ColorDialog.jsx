import {useEffect,useId,useRef,useState} from 'react';
import {extractColorAnalysis} from './dominantColor.js';
import {pulseError} from './errorFeedback.js';
import CropColorDialog from './CropColorDialog.jsx';

export default function ColorDialog({item,onUpdate,disabled,onClose,conflict,onReload}) {
  const dialog=useRef(null);
  const [draft,setDraft]=useState(()=>({color:item.color,secondaryColor:Object.hasOwn(item,'secondaryColor')?item.secondaryColor:item.colorAnalysis?.secondary || null,colorAnalysis:item.colorAnalysis,colorSource:item.colorSource,colorCrop:item.colorCrop}));
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[cropping,setCropping]=useState(false);
  const [tool,setTool]=useState(null),[lastTool,setLastTool]=useState("retake");
  const toolsId=useId(),toolButtons=useRef({});
  function toggleTool(value){setLastTool(value);setTool(current=>current===value?null:value);}
  function closeTool(){toolButtons.current[tool]?.focus();setTool(null);}
  const locked=disabled||busy;
  useEffect(()=>{dialog.current.showModal();},[]);
  function fail(message){setError(message);pulseError(dialog.current);}
  function patch(value){setDraft(current=>({...current,...value}));setError('');}
  async function reanalyze(){
    setBusy(true);setError('');
    try{const image=new Image();image.src=item.url;await image.decode();const analysis=extractColorAnalysis(image);if(!analysis.primary)throw new Error();patch({color:analysis.primary,secondaryColor:analysis.secondary || null,colorAnalysis:analysis,colorSource:'image',colorCrop:null});}
    catch{fail('無法重新取色，請框選衣物或手動設定。');}finally{setBusy(false);}
  }
  async function save(){
    setBusy(true);setError('');
    try{const saved=await onUpdate(item.id,{...draft,colorAnalysis:{...draft.colorAnalysis,primary:draft.color,secondary:draft.secondaryColor}});if(saved)onClose();else fail('顏色未儲存，請重試。');}
    catch{fail('顏色未儲存，請重試。');}finally{setBusy(false);}
  }
  return <><dialog ref={dialog} className={"color-dialog color-editor"+(tool?" has-tool-panel":"")} aria-labelledby="color-title" onClose={onClose} onCancel={event=>{event.preventDefault();if(!locked)onClose();}}>
    <div className="color-editor-heading"><div><h2 id="color-title">調整衣物顏色</h2><p>{item.name}</p></div><button type="button" className="quiet" aria-label="關閉顏色編輯" disabled={locked} onClick={onClose}>×</button></div>
    <div className="color-editor-body">{conflict&&<div role="alert" className="field-conflict"><p>{conflict.message}</p><button type="button" className="quiet" onClick={onReload}>載入其他分頁版本（捨棄本次草稿）</button></div>}<div className="color-photo-preview"><img src={item.url} alt={item.name+'，顏色對照照片'} /></div><div className="color-editor-controls">
      <div className="color-pair">{[['color','主色'],['secondaryColor','輔色']].map(([field,label])=><div className="color-slot" key={field}><label className="color-picker-label"><span>{label}</span><span className={'large-color-swatch'+(!draft[field]?' no-color':'')} style={draft[field]?{background:draft[field]}:undefined}><input type="color" aria-label={'修改'+label} disabled={locked} value={draft[field] || draft.color} onChange={event=>patch({[field]:event.target.value,colorSource:'manual'})}/></span><span className="color-hex">{draft[field]?.toUpperCase() || '無輔色'}</span></label>{field==='secondaryColor'&&<button type="button" className="color-text-action" disabled={locked||!draft.secondaryColor} onClick={()=>patch({secondaryColor:null})}>移除輔色</button>}</div>)}</div>
      <button type="button" className="quiet color-swap" disabled={locked||!draft.secondaryColor} onClick={()=>patch({color:draft.secondaryColor,secondaryColor:draft.color,colorSource:'manual'})}>⇄ 交換主輔色</button>
      <p className="color-edit-hint">點擊色球修改，儲存後才會更新衣物。</p>
      <div className="color-tool-triggers">{[['retake','重新取色'],['candidates','其他偵測色']].filter(([value])=>value!=='candidates'||draft.colorAnalysis?.colors?.length).map(([value,label])=><button ref={element=>{toolButtons.current[value]=element;}} type="button" className="quiet" key={value} aria-expanded={tool===value} aria-controls={toolsId} onClick={()=>toggleTool(value)}>{label}<span aria-hidden="true">{tool===value?'−':'→'}</span></button>)}</div>
    </div><div className="color-tool-panel" id={toolsId} inert={!tool} aria-hidden={!tool}><div className="color-tool-panel-inner">
      <div className="color-tool-heading"><h3>{lastTool==='retake'?'重新取色':'其他偵測色'}</h3><button type="button" className="quiet" aria-label="收起取色工具" onClick={closeTool}>×</button></div>
      {lastTool==='retake'?<div className="color-retake-options"><p>選擇取色範圍，結果會先保留在草稿。</p><button type="button" className="quiet" disabled={locked} onClick={reanalyze}>{busy?'處理中…':'整張照片辨識'}</button><button type="button" className="quiet" disabled={locked} onClick={()=>setCropping(true)}>框選衣物取色</button><p>背景雜亂時建議框選衣物，不會裁切原圖。</p></div>:<><p>照片色群占比包含背景，不代表衣物占比。</p><div className="candidate-list">{draft.colorAnalysis?.colors?.map(sample=><div className="candidate-row" key={sample.color}><i style={{background:sample.color}}/><span>{sample.color.toUpperCase()} · {Math.round(sample.share*100)}%</span><button type="button" className="quiet" disabled={locked} onClick={()=>patch({color:sample.color,colorSource:'manual'})}>設為主色</button><button type="button" className="quiet" disabled={locked} onClick={()=>patch({secondaryColor:sample.color,colorSource:'manual'})}>設為輔色</button></div>)}</div></>}
    </div></div></div>
    <p role="alert" data-error-managed="true" className="color-editor-error">{error}</p>
    <div className="color-editor-actions"><button type="button" className="quiet" disabled={locked} onClick={onClose}>取消</button><button type="button" className="primary" disabled={locked} onClick={save}>{busy?'處理中…':'儲存顏色'}</button></div>
  </dialog>{cropping&&<CropColorDialog item={{...item,...draft}} onSave={async(id,value)=>{patch(value);return true;}} onClose={()=>setCropping(false)}/>}</>;
}

