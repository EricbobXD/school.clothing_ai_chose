import React from 'react';
import {interpretBrief,themes} from './stylingBrief.js';
export default function BriefPreview({activity,style,occasion,onStyle,mode,onExplore}){
 const brief=interpretBrief({customActivity:activity,customStyle:style,occasion});
 return <section className="brief-preview" aria-label="描述解析與風格範例"><div className="brief-examples" aria-label="填入風格範例">{themes.map(theme=><button type="button" className="quiet" key={theme.name} aria-pressed={style===theme.name} onClick={()=>onStyle(theme.name)}>{theme.name}</button>)}</div><div role="status" aria-live="polite" aria-atomic="true"><strong>生成前確認</strong><p>{brief.summary||'尚未填寫描述，將使用下方的活動與風格選項。'}</p>{brief.alternatives.length>0&&<p>偵測到多種風格：本次採「{brief.theme.name}」，其他方向「{brief.alternatives.join('、')}」不會混合。可點選上方範例改成單一方向。</p>}{(activity||style)&&!brief.theme&&<p>這個主題尚未對應到支援風格；可改選範例，或保留描述自行參考。系統無法保證符合活動規範。</p>}</div>{mode==='wardrobe'&&<button type="button" className="text-button" onClick={onExplore}>衣櫥沒有想要的款式？探索新風格 →</button>}</section>;
}
