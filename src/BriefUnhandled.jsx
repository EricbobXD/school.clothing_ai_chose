import React from 'react';
export default function BriefUnhandled({items}){
 if(!items.length)return null;
 return <details className="brief-unhandled"><summary>未處理 {items.length} 項<span>查看內容</span></summary><ul>{items.map((item,i)=><li key={i}><span>{item.text}</span><small>{item.reason}</small></li>)}</ul><p>不會自動執行這些需求，請修改採用條件或核對結果。</p></details>;
}
