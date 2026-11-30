const selectors='.weather-location,.profile-settings,.backup-controls,.item,.picker-dialog,.color-dialog,.crop-dialog,.add-dialog,.preparation-card,.feedback-page,.panel,dialog';
const activeTimers=new Map();
export function pulseError(element){
 if(!(element instanceof Element))return;
 const region=element.closest(selectors)||element.closest('[role="alert"]')||element;
 clearTimeout(activeTimers.get(region));
 region.classList.remove('error-feedback');
 void region.offsetWidth;
 region.classList.add('error-feedback');
 activeTimers.set(region,setTimeout(()=>{region.classList.remove('error-feedback');activeTimers.delete(region);},900));
}
export function installErrorFeedback(root=document){
 function invalid(event){pulseError(event.target);event.target.setAttribute('aria-invalid','true');}
 function corrected(event){if(event.target instanceof HTMLInputElement&&event.target.validity.valid)event.target.removeAttribute('aria-invalid');}
 function blur(event){if(event.target instanceof HTMLInputElement&&!event.target.validity.valid)invalid(event);}
 root.addEventListener('invalid',invalid,true);root.addEventListener('focusout',blur,true);root.addEventListener('input',corrected,true);
 const observer=new MutationObserver(records=>{
  const alerts=new Set();
  for(const record of records){const element=record.target.nodeType===Node.ELEMENT_NODE?record.target:record.target.parentElement;
   const closest=element?.closest('[role="alert"]');if(closest)alerts.add(closest);
   for(const node of record.addedNodes || [])if(node instanceof Element){if(node.matches('[role="alert"]'))alerts.add(node);node.querySelectorAll('[role="alert"]').forEach(alert=>alerts.add(alert));}
  }
  for(const alert of alerts){if(!alert.textContent.trim()||alert.hasAttribute('data-error-managed'))continue;
   const local=alert.closest(selectors);pulseError(local || (document.activeElement?.closest(selectors)) || alert);
  }
 });
 observer.observe(root.documentElement || root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['role']});
 return ()=>{observer.disconnect();root.removeEventListener('invalid',invalid,true);root.removeEventListener('focusout',blur,true);root.removeEventListener('input',corrected,true);for(const [region,timer] of activeTimers){clearTimeout(timer);region.classList.remove('error-feedback');}activeTimers.clear();};
}
