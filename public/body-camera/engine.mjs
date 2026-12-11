import {assess} from './rules.mjs?v=3';
export async function createAnalyzer(){
 const {FilesetResolver,PoseLandmarker}=await import('./vendor/vision_bundle.mjs');
 const response=await fetch(new URL('./models/pose_landmarker_lite.task',import.meta.url));
 if(!response.ok)throw new Error('姿態模型下載失敗，請檢查網路後重試。');
 const model=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',model)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!=='59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a')throw new Error('模型驗證失敗，請重新整理。');
 const files=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',import.meta.url).href);
 const pose=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate:'CPU'},runningMode:'IMAGE',numPoses:2,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.65,outputSegmentationMasks:true});
 const canvas=new OffscreenCanvas(1,1),ctx=canvas.getContext('2d',{willReadFrequently:true});
 return {close:()=>pose.close(),analyze(bitmap,clothing){
  const w=bitmap.width,h=bitmap.height;canvas.width=w;canvas.height=h;ctx.drawImage(bitmap,0,0);bitmap.close();
  let answer;
  pose.detect(canvas,result=>{
   const points=result.landmarks.map(rows=>rows.map(p=>({x:p.x*w/h,screen_x:p.x,y:p.y,z:p.z*w/h,visibility:p.visibility,presence:p.presence??p.visibility})));
   let silhouette=null;
   if(points.length===1&&result.segmentationMasks?.length){
    const mask=result.segmentationMasks[0],mw=mask.width,mh=mask.height,data=mask.getAsFloat32Array();
    let left=mw,right=-1,top=mh,bottom=-1;
    for(let y=0;y<mh;y++)for(let x=0;x<mw;x++)if(data[y*mw+x]>.65){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    const p=points[0],sy=(p[11].y+p[12].y)/2,hy=(p[23].y+p[24].y)/2,cx=Math.min(mw-1,Math.max(0,Math.floor((p[23].screen_x+p[24].screen_x)/2*mw)));
    const span=y=>{
     const values=[];for(const offset of [-.008,0,.008]){const row=Math.min(mh-1,Math.max(0,Math.floor((y+offset)*mh)));if(data[row*mw+cx]<=.65)continue;let l=cx,r=cx;while(l>0&&data[row*mw+l-1]>.65)l--;while(r<mw-1&&data[row*mw+r+1]>.65)r++;values.push((r-l+1)/mw*w/h);}
     values.sort((a,b)=>a-b);return values.length?values[Math.floor(values.length/2)]:0;
    };
    if(right>=0)silhouette={left:left/mw,right:right/mw,top:top/mh,bottom:bottom/mh,upper:span(sy+(hy-sy)*.25),hip:span(hy+.02)};
   }
   const pixels=ctx.getImageData(0,0,w,h).data,gray=new Float32Array(w*h);let sum=0;
   for(let i=0;i<gray.length;i++){gray[i]=(pixels[i*4]+pixels[i*4+1]+pixels[i*4+2])/3;sum+=gray[i];}
   let lap=0,sq=0,n=0;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,v=gray[i-w]+gray[i+w]+gray[i-1]+gray[i+1]-4*gray[i];lap+=v;sq+=v*v;n++;}
   answer=assess(points,silhouette,{clothing,brightness:sum/gray.length,sharpness:n?sq/n-(lap/n)**2:0});
  });
  return answer;
 }};
}
