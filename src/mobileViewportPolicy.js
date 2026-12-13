// No universal keyboard-open API exists: suppress overlays conservatively while editing.
export function mobileViewportPolicy({width,height,visualHeight=height,baselineHeight=height,scale=1,editing=false}){
 const mobile=width<=767;
 const shrink=Math.max(height,baselineHeight)-visualHeight;
 const keyboard=editing||shrink>Math.max(120,baselineHeight*.18);
 return {mobile,keyboard,suppress:!mobile||keyboard||scale>1.05||visualHeight<360};
}
export function textEntryFocused(element){
 if(!element)return false;
 if(element.isContentEditable||['TEXTAREA','SELECT'].includes(element.tagName))return true;
 return element.tagName==='INPUT'&&!['button','submit','reset','checkbox','radio','hidden','file','range','color'].includes(element.type);
}
