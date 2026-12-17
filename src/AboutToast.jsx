import {useEffect,useRef,useState} from 'react';
export default function AboutToast(){
 const reopen=useRef(null),openTimer=useRef(null),foldTimer=useRef(null),finishTimer=useRef(null),paused=useRef(false),focusAfterFold=useRef(false);
 const [open,setOpen]=useState(false),[visible,setVisible]=useState(true),[folding,setFolding]=useState(false);
 function clear(){clearTimeout(openTimer.current);clearTimeout(foldTimer.current);clearTimeout(finishTimer.current);}
 function fold(manual=false){clear();focusAfterFold.current=manual;setOpen(false);setFolding(true);finishTimer.current=setTimeout(()=>{setVisible(false);setFolding(false);},300);}
 function scheduleFold(){clearTimeout(foldTimer.current);if(!paused.current)foldTimer.current=setTimeout(()=>fold(false),9000);}
 function pause(){paused.current=true;clearTimeout(foldTimer.current);}
 function resume(e){if(e.currentTarget.contains(document.activeElement))return;paused.current=false;scheduleFold();}
 useEffect(()=>{openTimer.current=setTimeout(()=>{setOpen(true);scheduleFold();},450);return clear;},[]);
 useEffect(()=>{if(!visible&&focusAfterFold.current){reopen.current?.focus();focusAfterFold.current=false;}},[visible]);
 function toggle(){clear();setOpen(v=>!v);scheduleFold();}
 function show(){clear();setVisible(true);setOpen(false);setFolding(false);paused.current=false;requestAnimationFrame(()=>document.querySelector('.about-toast-heading button')?.focus({preventScroll:true}));openTimer.current=setTimeout(()=>{setOpen(true);scheduleFold();},350);}
 if(!visible)return <button ref={reopen} className="about-toast-reopen" type="button" onClick={show} aria-label="顯示關於衣序">i</button>;
 return <aside className={'about-toast minecraft-toast'+(folding?' is-folding':'')} aria-label="關於衣序" onMouseEnter={pause} onMouseLeave={resume} onFocusCapture={pause} onBlurCapture={resume}><div className="about-toast-heading"><button type="button" aria-label="關於衣序" aria-expanded={open} aria-controls="about-toast-detail" onClick={toggle}><span aria-hidden="true">i</span><strong>關於衣序</strong><span aria-hidden="true">{open?'−':'＋'}</span></button><button type="button" aria-label="關閉關於衣序" onClick={()=>fold(true)}>×</button></div><div id="about-toast-detail" className="about-toast-collapse" data-open={open} aria-hidden={!open} inert={!open}><div className="about-toast-detail-inner"><p>依天氣、場合與偏好，從你的衣櫥整理搭配。模型分類需自行確認。</p><p>照片、設定與紀錄僅存於此瀏覽器；清除網站資料會遺失，請定期備份。辨識與推薦受模型、衣物數量及標籤完整度影響。</p></div></div></aside>;
}
