import {useEffect,useRef,useState} from 'react';
export default function AddGarmentsDialog({onFiles,onClose}){
  const dialog=useRef(null),[manual,setManual]=useState(false);
  useEffect(()=>{dialog.current.showModal();},[]);
  function chosen(event){if(event.target.files.length){onFiles(event,manual);onClose();}}
  return <dialog className="add-dialog" ref={dialog} onClose={onClose} aria-labelledby="add-title"><h2 id="add-title">新增衣物</h2><p>選擇加入方式，照片會自動分類、取色並保存於本機，完成後請確認分類。</p><label className="manual-add-choice"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/>手動新增（跳過模型辨識）</label><p className="small">辨識失敗時可勾選此項，選照片後手動填分類；仍會保存照片與取色結果。</p><div className="add-options"><label className="add-option">↥<strong>選擇照片</strong><span>可一次加入多張</span><input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chosen}/></label><label className="add-option">▣<strong>拍照加入</strong><span>依裝置支援開啟相機</span><input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={chosen}/></label></div><p className="small">每張最多 5 MB／3600 萬像素 · JPG、PNG、WebP</p><button type="button" className="quiet" onClick={onClose}>取消</button></dialog>;
}
