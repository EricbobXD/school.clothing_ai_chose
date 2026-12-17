import React from 'react';
import {briefConfirmation} from './briefConfirmation.js';
import {themes} from './stylingBrief.js';
import {occasions} from './occasionTaxonomy.js';
export default function BriefPreview({activity,style,occasion,mood,briefOccasion='',briefTheme='',onChoice}){
 const report=briefConfirmation({customActivity:activity,customStyle:style,occasion,briefOccasion,briefTheme});
 const {brief,unhandled,evidence,manualOccasion,manualTheme}=report;
 const automatic=briefConfirmation({customActivity:activity,customStyle:style,occasion});
 const source=(manual,words)=>manual?'手動指定':words.length?'辨識到「'+words.join('、')+'」':activity||style?'未辨識，使用備用':'使用備用';
 return <section className="brief-preview brief-confirmation" aria-label="需求整理">
  <div className="brief-confirmation-heading"><strong>本次採用</strong><span>可直接修改</span>{(manualOccasion||manualTheme)&&<button type="button" className="text-button" onClick={()=>onChoice({briefOccasion:'',briefTheme:''})}>回到自動</button>}</div>
  <dl className="brief-applied">
   <div><dt><label htmlFor="applied-occasion">場合</label><small>{source(manualOccasion,evidence.occasion)}</small></dt><dd><select id="applied-occasion" aria-label="採用場合" value={briefOccasion} onChange={e=>onChoice({briefOccasion:e.target.value})}><option value="">自動 · {automatic.brief.occasion}</option>{occasions.map(value=><option key={value}>{value}</option>)}</select></dd></div>
   <div><dt><label htmlFor="applied-theme">風格</label><small>{source(manualTheme,evidence.style)}</small></dt><dd><select id="applied-theme" aria-label="採用風格" value={briefTheme} onChange={e=>onChoice({briefTheme:e.target.value})}><option value="">自動 · {automatic.brief.theme?.name||mood}</option>{themes.map(t=><option key={t.name}>{t.name}</option>)}<option value="default">依備用風格 · {mood}</option></select></dd></div>
  </dl>
  <span className="visually-hidden" role="status" aria-live="polite">採用場合：{brief.occasion}；風格：{brief.theme?.name||mood}；未處理 {unhandled.length} 項。</span>
  {unhandled.length>0&&<details className="brief-unhandled"><summary>未處理 {unhandled.length} 項<span>查看內容</span></summary><ul>{unhandled.map((item,i)=><li key={i}><span>{item.text}</span><small>{item.reason}</small></li>)}</ul><p>不會自動執行這些需求，請修改上列條件或核對結果。</p></details>}
 </section>;
}
