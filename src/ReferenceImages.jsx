import {useState} from 'react';
import photos from './referencePhotos.json';
function referenceFor(piece,palette){
 if(/裙|西裝|靴|皮鞋|帽T|針織|保暖|排汗/.test(piece.label))return null;
 const index={'上衣':0,'下身':1,'鞋子':2}[piece.category],target=palette[index]||palette[0]||'#808080';
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
 return photos.filter(p=>p.category===piece.category&&p.tags.some(t=>piece.label.includes(t))).sort((a,b)=>Math.hypot(...rgb(a.color).map((v,i)=>v-rgb(target)[i]))-Math.hypot(...rgb(b.color).map((v,i)=>v-rgb(target)[i])))[0]||null;
}
function ReferencePhoto({photo}){const [broken,setBroken]=useState(false);return <>{!broken?<img loading="lazy" decoding="async" src={import.meta.env.BASE_URL+photo.file} alt={photo.label+'，公開照片參考'} onError={()=>setBroken(true)}/>:<p>圖片暫時無法顯示，可開啟原來源。</p>}<small>{photo.label} · 照片原色，非換色試穿</small><small><a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author}／來源 ↗</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a></small></>;}
export default function ReferenceImages({proposal}){return <section className="reference-photo-section" aria-label="公開服飾照片參考"><p className="small">授權圖庫的款式範例，不是生成試穿；照片顏色、版型可能與建議不同，未驗證商品庫存或尺寸。</p><div className="reference-photo-grid">{proposal.pieces.map((piece,i)=>{const photo=referenceFor(piece,proposal.palette);return <figure key={i}><strong>{piece.label}</strong>{photo?<ReferencePhoto key={photo.id} photo={photo}/>:<p className="reference-unavailable">暫無對應授權照片，保留款式文字與下方找款入口。</p>}</figure>;})}</div></section>;}
