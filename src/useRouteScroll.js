import {useLayoutEffect,useRef} from 'react';
export default function useRouteScroll(page,loading){
 const closetPosition=useRef(0),previous=useRef(page),restoring=useRef(false);
 function remember(){if(previous.current==='closet'&&!restoring.current)closetPosition.current=window.scrollY;}
 function resetCloset(){closetPosition.current=0;}
 useLayoutEffect(()=>{
  const destination=page==='closet'?closetPosition.current:0;previous.current=page;restoring.current=true;
  window.scrollTo({top:destination,behavior:'instant'});
  const frame=requestAnimationFrame(()=>{if(page==='closet'&&!loading)window.scrollTo({top:destination,behavior:'instant'});restoring.current=false;});
  return()=>cancelAnimationFrame(frame);
 },[page,loading]);
 return {remember,resetCloset};
}
