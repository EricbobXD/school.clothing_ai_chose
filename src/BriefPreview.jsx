import React from 'react';

import {briefConfirmation} from './briefConfirmation.js';
export default function BriefPreview({activity,style,occasion,mood,onStyle,mode,onExplore}){
 const {brief,unsupported,activitySource,styleSource,unrecognizedActivity,unrecognizedStyle}=briefConfirmation({customActivity:activity,customStyle:style,occasion});
 const edit=name=>{const field=document.querySelector(`#styling-form [name="${name}"]`);const details=field?.closest('details');if(details)details.open=true;field?.focus();};
 return <section className="brief-preview" aria-label="描述解析與風格範例">
  <div role="status" aria-live="polite" aria-atomic="true"><strong>本次採用</strong>
   <dl className="brief-applied"><div><dt>場合 · {activitySource}</dt><dd>{brief.occasion}</dd></div><div><dt>風格 · {styleSource}</dt><dd>{brief.theme?.name||mood||'放鬆自在'}</dd></div></dl>
   <p>場合用於推薦，風格用於排序；必要限制未必能自動執行。</p>
   {brief.alternatives.length>0&&<p>待核對：其他方向「{brief.alternatives.join('、')}」未混合。可展開「調整條件」修改風格描述。</p>}
   {(unrecognizedActivity||unrecognizedStyle)&&<p>未辨識：{[unrecognizedActivity?'活動描述':null,unrecognizedStyle?'風格描述':null].filter(Boolean).join('、')}。目前使用上列備用選項；原文字會保存，特殊主題不保證實現。</p>}
   {unsupported.length>0&&<p className="brief-unhandled">尚未執行的限制：{unsupported.map(x=>'「'+x+'」').join('、')}。略過否定詞不等於已排除衣物；必要條件請自行核對結果。</p>}
  </div>
  <div className="brief-corrections"><button type="button" className="text-button" onClick={()=>edit('customActivity')}>修改活動描述</button><button type="button" className="text-button" onClick={()=>edit('customStyle')}>修改風格描述</button>{unrecognizedActivity&&<button type="button" className="text-button" onClick={()=>edit('occasion')}>修改備用場合</button>}{unrecognizedStyle&&<button type="button" className="text-button" onClick={()=>edit('mood')}>修改備用風格</button>}</div>
  {mode==='wardrobe'&&<button type="button" className="text-button" onClick={onExplore}>衣櫥沒有想要的款式？探索新風格 →</button>}
 </section>;
}
