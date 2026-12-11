// Screen-normalized coordinates only; the stage mirrors both video and canvas.
export function drawPose(canvas,rows=[]){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
 const valid=i=>{const p=rows?.[i];return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??1)>=.5&&(p.presence??1)>=.5;};
 const indices=[0,11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32].filter(valid);
 const point=i=>[rows[i].x*canvas.width,rows[i].y*canvas.height];
 const width=Math.max(2,canvas.width/180),radius=Math.max(4,canvas.width/100);
 for(const [a,b] of [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[27,31],[28,30],[30,32],[28,32]]){
  if(!valid(a)||!valid(b))continue;ctx.beginPath();ctx.moveTo(...point(a));ctx.lineTo(...point(b));ctx.strokeStyle='#171a1c';ctx.lineWidth=width+3;ctx.stroke();ctx.strokeStyle='#f5cf86';ctx.lineWidth=width;ctx.stroke();
 }
 for(const i of indices){ctx.beginPath();ctx.arc(...point(i),radius,0,Math.PI*2);ctx.fillStyle=i===0?'#fff':'#72e0e8';ctx.fill();ctx.strokeStyle='#17242a';ctx.lineWidth=2;ctx.stroke();}
 return indices.length;
}
