import {useState,useId} from 'react';
import {occasionTemplates,matchingTemplate} from './occasionTemplates.js';
export default function OccasionTemplates({conditions,onApply}){
 const [selected,setSelected]=useState(''),id=useId(),template=occasionTemplates.find(x=>x.id===selected),active=matchingTemplate(conditions);
 return <details className="occasion-templates"><summary>出門情境範本 · 選一個開始</summary><p>先看搭配起點，再套用並依自己的需求修改。</p><div className="occasion-template-grid" role="group" aria-label="常見出門情境">{occasionTemplates.map(x=><button className="quiet" type="button" key={x.id} aria-pressed={selected===x.id} aria-controls={id} onClick={()=>setSelected(x.id)}>{x.label}</button>)}</div><div id={id} className="occasion-template-preview" aria-live="polite">{template&&<><h4>{template.label} · 怎麼開始搭</h4><ul>{template.tips.map(tip=><li key={tip}>{tip}</li>)}</ul><p>會取代本次活動、風格與當天情境；天氣、指定單品和個人偏好保留。衣物仍依目前建議來源挑選。</p><button type="button" className="quiet" onClick={()=>onApply(template.id)}>套用這個範本</button>{active?.id===selected&&<p role="status">已套用，可繼續調整文字與選項。</p>}</>}</div></details>;
}
