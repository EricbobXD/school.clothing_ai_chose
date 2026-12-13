import {useEffect,useState} from 'react';
import {mobileViewportPolicy,textEntryFocused} from './mobileViewportPolicy.js';

export default function MobileGenerate({disabled,label}){
 const [state,setState]=useState({visible:false,bottom:108});
 useEffect(()=>{
  const original=document.getElementById('studio-generate'),nav=document.querySelector('.mobile-tab-bar');
  if(!original||!nav)return;
  let frame=0,baseline=innerHeight,width=innerWidth;
  const update=()=>{
   frame=0;
   if(Math.abs(innerWidth-width)>80){baseline=innerHeight;width=innerWidth;}
   const viewport=window.visualViewport,editing=textEntryFocused(document.activeElement);
   if(!editing)baseline=Math.max(baseline,innerHeight);
   const policy=mobileViewportPolicy({width:innerWidth,height:innerHeight,visualHeight:viewport?.height||innerHeight,baselineHeight:baseline,scale:viewport?.scale||1,editing});
   document.documentElement.classList.toggle('studio-input-active',policy.mobile&&policy.keyboard);
   const bar=nav.getBoundingClientRect(),box=original.getBoundingClientRect(),header=document.querySelector('.command-header')?.getBoundingClientRect();
   const originalVisible=box.bottom>(header?.bottom||0)&&box.top<bar.top-10;
   const visible=!policy.suppress&&!document.querySelector('dialog[open]')&&original.getClientRects().length>0&&!originalVisible;
   const bottom=Math.ceil(innerHeight-bar.top+10);
   setState(previous=>previous.visible===visible&&previous.bottom===bottom?previous:{visible,bottom});
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=new MutationObserver(schedule);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
  window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
  schedule();
  return ()=>{if(frame)cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);document.removeEventListener('focusin',schedule);document.removeEventListener('focusout',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);document.documentElement.classList.remove('studio-input-active');};
 },[]);
 return <button type="submit" form="styling-form" className="primary mobile-generate-button" aria-label={'浮動操作：'+label} hidden={!state.visible} disabled={disabled} style={{bottom:state.bottom}}>{label}</button>;
}
