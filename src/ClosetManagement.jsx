import {useEffect,useRef} from 'react';
import BackupControls from './BackupControls.jsx';
export default function ClosetManagement({items,disabled,onImport,onClear}){
 const root=useRef(null),trigger=useRef(null);
 useEffect(()=>{
  function pointer(event){if(root.current?.open&&!root.current.contains(event.target)&&!document.querySelector('dialog[open]'))root.current.open=false;}
  function keyboard(event){if(event.key!=='Escape'||!root.current?.open||document.querySelector('dialog[open]'))return;event.preventDefault();root.current.open=false;trigger.current?.focus();}
  function focus(event){if(root.current?.open&&!root.current.contains(event.target)&&!document.querySelector('dialog[open]'))root.current.open=false;}
  document.addEventListener('pointerdown',pointer);document.addEventListener('keydown',keyboard);document.addEventListener('focusin',focus);
  return()=>{document.removeEventListener('pointerdown',pointer);document.removeEventListener('keydown',keyboard);document.removeEventListener('focusin',focus);};
 },[]);
 return <details className="closet-management" ref={root}><summary ref={trigger}>管理衣櫥</summary><div><BackupControls items={items} disabled={disabled} onImport={onImport}/><button type="button" className="quiet" disabled={disabled||!items.length} onClick={onClear}>清空衣櫥</button></div></details>;
}
