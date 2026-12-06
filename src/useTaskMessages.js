import {useEffect,useRef,useState} from 'react';
import {taskMessage,messagePage} from './taskMessages.js';
export default function useTaskMessages(page){
 const [messages,setMessages]=useState({}),[toast,setToast]=useState(null),serial=useRef(0);
 function publish(text,options){const entry={...taskMessage(text,options),id:++serial.current};setMessages(current=>({...current,[entry.task]:entry}));setToast(entry.kind==='error'?entry:null);}
 function clearTask(task){setMessages(current=>({...current,[task]:null}));setToast(current=>current?.task===task?null:current);}
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(current=>current?.id===toast.id?null:current),5500);return()=>clearTimeout(timer);},[toast]);
 // Navigating away also dismisses the transient notification, never the local error.
 useEffect(()=>{setToast(current=>current&&messagePage(current.task)!==page?null:current);},[page]);
 return {messages,publish,clearTask,toast:toast&&messagePage(toast.task)===page?toast:null,dismissToast:()=>setToast(null)};
}
