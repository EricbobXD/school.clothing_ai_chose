// Experimental visible-outline rules; matches the optional Python reference.
export const VERSION='body-camera-browser-2';
const blocked=(code,message,points=[])=>({status:'adjust',code,message,points,version:VERSION});
export function assess(poses,s,{clothing='unknown',sharpness=100,brightness=128}={}){
 if(!Array.isArray(poses))return blocked('invalid_pose','姿態資料不完整，請重新開始分析。');
 if(!poses.length)return blocked('no_person','找不到完整人物。請後退，讓頭頂與鞋底都進入畫面。');
 if(poses.length!==1)return blocked('multiple_people','畫面中偵測到多個人，請只留一人。');
 const p=poses[0],required=[0,11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32];
 if(!Array.isArray(p)||p.length!==33||p.some(r=>!r||!Number.isFinite(r.screen_x)||!Number.isFinite(r.y))||required.some(i=>['x','screen_x','y','z','visibility','presence'].some(k=>!Number.isFinite(p[i]?.[k]))||['visibility','presence'].some(k=>p[i][k]<0||p[i][k]>1)))return blocked('invalid_pose','姿態資料不完整，請重新站定位。');
 const overlay=p.map(r=>({x:r.screen_x,y:r.y,visibility:r.visibility,presence:r.presence}));
 if(required.some(i=>p[i].screen_x<0||p[i].screen_x>1||p[i].y<0||p[i].y>1))return blocked('cropped','關鍵部位超出畫面，請讓全身完整入鏡。',overlay);
 if(required.some(i=>Math.min(p[i].visibility,p[i].presence)<.65))return blocked('occluded','頭部、手腳或關節被遮住。請讓全身清楚入鏡。',overlay);
 if(!s||['left','right','top','bottom','upper','hip'].some(k=>!Number.isFinite(s[k]))||s.left>=s.right||s.top>=s.bottom)return blocked('silhouette_missing','輪廓不清楚，請換成與衣物有對比的背景。',overlay);
 if(s.top<.025||s.bottom>.975||s.left<.025||s.right>.975)return blocked('cropped','人物貼近畫面邊緣，可能被截斷；請後退並置中。',overlay);
 if(s.bottom-s.top<.53||s.bottom-s.top>.94)return blocked('distance','請調整距離，讓全身約佔畫面高度的六至九成。',overlay);
 if(!Number.isFinite(brightness)||!Number.isFinite(sharpness)||brightness<40||brightness>225||sharpness<18)return blocked('image_quality','畫面太暗、過曝或模糊。請補光、擦拭鏡頭並保持不動。',overlay);
 const shoulder=Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y),hips=Math.hypot(p[23].x-p[24].x,p[23].y-p[24].y);
 const sy=(p[11].y+p[12].y)/2,hy=(p[23].y+p[24].y)/2,torso=hy-sy,leg=(p[27].y+p[28].y)/2-hy;
 if(shoulder<=0||hips<=0||torso<=0||leg<=0)return blocked('posture','請站直並正面朝向鏡頭。',overlay);
 if(shoulder/torso<.6||Math.abs(p[11].z-p[12].z)/shoulder>.65||Math.abs(p[23].z-p[24].z)/hips>.8)return blocked('not_front','目前可能側身；請正面朝向鏡頭，鏡頭保持水平。',overlay);
 if(Math.abs(p[11].y-p[12].y)/shoulder>.15||Math.abs(p[23].y-p[24].y)/hips>.18)return blocked('tilted','請放平鏡頭、雙肩自然放平，不要歪身。',overlay);
 const left=Math.min(p[11].x,p[12].x,p[23].x,p[24].x),right=Math.max(p[11].x,p[12].x,p[23].x,p[24].x);
 if([15,16].some(i=>p[i].y<sy+torso*.3)||Math.min(p[15].x,p[16].x)>left-.025||Math.max(p[15].x,p[16].x)<right+.025)return blocked('arms','手臂遮住腰側輪廓；請雙手自然垂下、稍微離開身體。',overlay);
 for(const [hip,knee,ankle] of [[23,25,27],[24,26,28]]){
  const t=(p[knee].y-p[hip].y)/(p[ankle].y-p[hip].y||1);
  if(t<=.25||t>=.78||Math.abs(p[knee].x-(p[hip].x+t*(p[ankle].x-p[hip].x)))>leg*.15)return blocked('bent_legs','請站直、雙腳自然分開，不要蹲坐或交叉雙腿。',overlay);
 }
 if(clothing!=='close')return blocked('clothing','請穿可看清輪廓的合身衣褲；寬鬆或不確定時暫不分析。',overlay);
 if(s.upper<=0||s.hip<=0||s.upper/shoulder>1.65||s.hip/hips>2.4)return blocked('clothing_outline','衣物或手臂可能撐大輪廓。請換成可見輪廓的合身衣褲後重試。',overlay);
 const ratio=s.upper/s.hip,axis=leg/torso;
 if(ratio<=.65||ratio>=1.7||axis<=.75||axis>=2.5)return blocked('uncertain','輪廓或透視差異太大；請將鏡頭放在腰部附近並保持水平。',overlay);
 return {status:'sample',message:'姿態可供粗略參考，請保持不動。',points:overlay,metrics:{outlineRatio:ratio,legTorsoRatio:axis},version:VERSION};
}
const median=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return (s[Math.floor((n-1)/2)]+s[Math.floor(n/2)])/2;};
export function summarize(samples){
 if(!Array.isArray(samples)||samples.length<6||samples.some(s=>s?.status!=='sample'||!s.metrics||!Number.isFinite(s.metrics.outlineRatio)||!Number.isFinite(s.metrics.legTorsoRatio)))return blocked('insufficient','請保持姿態，重新收集連續畫面。');
 const ratios=samples.map(s=>s.metrics.outlineRatio),axes=samples.map(s=>s.metrics.legTorsoRatio);
 if([...ratios,...axes].some(x=>!Number.isFinite(x))||Math.max(...ratios)-Math.min(...ratios)>.12||Math.max(...axes)-Math.min(...axes)>.2)return blocked('unstable','輪廓仍在變動，請保持不動並確認衣物沒有飄動。');
 const ratio=median(ratios),axis=median(axes);let title,suggestedPreference='自然',tips;
 if(ratio>1.12){title='可見上半身輪廓較寬';suggestedPreference='平衡肩線';tips=['若想平衡上下輪廓，可試直筒或寬版下身。','上衣選自然肩線，配合你喜歡的風格即可。'];}
 else if(ratio<.9){title='可見下半身輪廓較寬';tips=['若想增加上半身存在感，可試有結構的肩線或淺色上衣。','下身保留舒適活動量，試穿直筒或順身剪裁。'];}
 else {title='可見上下輪廓較接近';tips=['從場合與穿著偏好出發，嘗試不同上下身份量。','想強調腰線時，可自選紮衣或合身剪裁。'];}
 if(axis<1.2)tips.push('若想呈現較長下身比例，可試高腰下身與較短上衣；以試穿效果為準。');
 tips.push('鏡頭透視與衣物會改變結果；這不是身體尺寸或身材定型。');
 return {status:'complete',title,suggestedPreference,tips,version:VERSION,basis:'二維可見輪廓與姿態關節，非體脂、腰圍或真實肩髖測量。',metrics:{outlineRatio:+ratio.toFixed(3),legTorsoRatio:+axis.toFixed(3)}};
}
