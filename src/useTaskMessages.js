import {useEffect,useRef,useState} from 'react';
import {taskMessage,messagePage} from './taskMessages.js';
export default function useTaskMessages(page){
 const [messages,setMessages]=useState({}),[toast,setToast]=useState(null),serial=useRef(0),timer=useRef(null),current=useRef(null);
 function dismissToast(){clearTimeout(timer.current);current.current=null;setToast(null);}
 function pauseToast(){clearTimeout(timer.current);}
 function resumeToast(){clearTimeout(timer.current);const entry=current.current;if(entry)timer.current=setTimeout(()=>{if(current.current?.id===entry.id)dismissToast();},entry.actions.length?12000:6000);}
 function publish(text,options){const entry={...taskMessage(text,options),id:++serial.current};entry.page=messagePage(entry.task)||page;current.current=entry;setMessages(v=>({...v,[entry.task]:entry}));setToast(entry);resumeToast();}
 function clearTask(task){setMessages(v=>({...v,[task]:null}));if(current.current?.task===task)dismissToast();}
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{if(current.current&&current.current.page!==page)dismissToast();},[page]);
 return {messages,publish,clearTask,toast:toast?.page===page?toast:null,dismissToast,pauseToast,resumeToast};
}
