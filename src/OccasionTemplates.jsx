import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {occasionTemplates,matchingTemplate} from './occasionTemplates.js';

function Choices({selected,onSelect,template,id}){
 return <><div className="occasion-template-grid" role="group" aria-label="常見出門情境">{occasionTemplates.map(x=><button className="quiet" type="button" key={x.id} aria-pressed={selected===x.id} aria-controls={id} onClick={()=>onSelect(x.id)}>{x.label}</button>)}</div><div id={id} className="occasion-template-preview" aria-live="polite">{template&&<><h4>{template.label} · 怎麼開始搭</h4><ul>{template.tips.map(tip=><li key={tip}>{tip}</li>)}</ul><p>會取代本次活動、風格與當天情境；天氣、指定單品和個人偏好保留。</p></>}</div></>;
}
export default function OccasionTemplates({conditions,onApply}){
 const [selected,setSelected]=useState(''),[mobile,setMobile]=useState(()=>matchMedia('(max-width:767px)').matches),[sheetOpen,setSheetOpen]=useState(false);
 const id=useId(),trigger=useRef(null),dialog=useRef(null),outside=useRef(false);
 const template=occasionTemplates.find(x=>x.id===selected),active=matchingTemplate(conditions);
 useEffect(()=>{const media=matchMedia('(max-width:767px)'),change=()=>{setMobile(media.matches);if(!media.matches)setSheetOpen(false);};media.addEventListener('change',change);return ()=>media.removeEventListener('change',change);},[]);
 useEffect(()=>{
  if(!sheetOpen)return;
  const node=dialog.current,overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';document.documentElement.classList.add('studio-template-open');
  const resize=()=>node.style.setProperty('--sheet-height',(window.visualViewport?.height||innerHeight)+'px');
  const leave=()=>setSheetOpen(false);
  resize();node.showModal();window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);window.addEventListener('hashchange',leave);
  return ()=>{window.visualViewport?.removeEventListener('resize',resize);window.removeEventListener('resize',resize);window.removeEventListener('hashchange',leave);document.body.style.overflow=overflow;document.documentElement.classList.remove('studio-template-open');if(node.open)node.close();trigger.current?.focus({preventScroll:true});};
 },[sheetOpen]);
 function apply(){if(!template)return;onApply(template.id);if(mobile)setSheetOpen(false);else{const details=trigger.current.closest('details');details.open=false;trigger.current.focus({preventScroll:true});}}
 function isOutside(event){const box=event.currentTarget.getBoundingClientRect();return event.target===event.currentTarget&&(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom);}
 return <><details className="occasion-templates" name="studio-options"><summary ref={trigger} aria-haspopup={mobile?'dialog':undefined} onClick={event=>{if(mobile){event.preventDefault();trigger.current.closest('details').open=false;const peer=trigger.current.closest('.integrated-studio')?.querySelector('.brief-adjustments');if(peer)peer.open=false;setSelected(active?.id||selected);setSheetOpen(true);}}}>出門情境範本 · {active?.label||'選一個開始'}</summary>{!mobile&&<><p>先看搭配起點，再套用並依自己的需求修改。</p><Choices selected={selected} onSelect={setSelected} template={template} id={id}/>{template&&<button type="button" className="quiet" onClick={apply}>套用這個範本</button>}</>}</details>
 {sheetOpen&&createPortal(<dialog ref={dialog} className="occasion-template-sheet" aria-labelledby={id+'-title'} onClose={()=>setSheetOpen(false)} onPointerDown={event=>{outside.current=event.button===0&&isOutside(event);}} onClick={event=>{if(outside.current&&isOutside(event))setSheetOpen(false);outside.current=false;}}><header><h2 id={id+'-title'}>選擇出門範本</h2><button type="button" className="quiet" aria-label="關閉範本" onClick={()=>setSheetOpen(false)}>×</button></header><div className="template-sheet-content"><Choices selected={selected} onSelect={setSelected} template={template} id={id}/>{!template&&<p className="small">選一個情境，預覽後再套用。</p>}</div><footer><button type="button" className="primary" disabled={!template} onClick={apply}>套用這個範本</button></footer></dialog>,document.body)}
 </>;
}
