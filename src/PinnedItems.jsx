export default function PinnedItems({ids,wardrobe,onRemove,onEdit,disabled}){
 if(!ids.length)return null;
 return <section className="pinned-items" aria-label="固定單品"><header><strong>固定單品 · {ids.length} 件</strong><button type="button" className="text-button" disabled={disabled} onClick={onEdit}>調整選擇</button></header><div>{ids.map(id=>{const item=wardrobe.find(x=>x.id===id);return <figure key={id}>{item?<img src={item.thumbnailUrl||item.url} alt={item.name}/>:<span>衣物已移除</span>}<figcaption>{item?.name||'無法使用的指定單品'}{item&&!item.reviewed&&<small> · 分類待確認</small>}</figcaption><button type="button" className="quiet" aria-label={'解除固定 '+(item?.name||id)} disabled={disabled} onClick={()=>onRemove(id)}>解除固定</button></figure>;})}</div><p>兩套皆保留，重新生成時沿用；其他單品依條件挑選。</p></section>;
}
