'use strict';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const wrap=(n,m)=>(n%m+m)%m;
const mix=(a,b,t)=>a+(b-a)*t;
const angles=8,poses=12;
const whichView=angle=>wrap(Math.round(angle),angles);
const cream='#f6ebd6';
// Cuff and hand centers in each full-resolution illustrated view.
const guides=[
  [[112,110,204,316],[248,250,205,317]],
  [[475,487,208,321],[590,602,203,315]],
  [[885,904,207,323]],
  [[1203,1208,214,308],[1313,1328,212,318]],
  [[114,112,751,862],[255,255,751,862]],
  [[493,473,750,862],[607,592,751,847]],
  [[905,881,750,865]],
  [[1208,1197,748,861],[1319,1304,749,862]]
];
function artFrames(img,makeCanvas){
  const atlas=makeCanvas(img.width,img.height),g=atlas.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,0,0);
  return Array.from({length:angles},(_,i)=>{
    const x0=Math.round(i%4*img.width/4),x1=Math.round((i%4+1)*img.width/4);
    const y0=Math.round(Math.floor(i/4)*img.height/2),y1=Math.round((Math.floor(i/4)+1)*img.height/2);
    const w=x1-x0,h=y1-y0;
    const pix=g.getImageData(x0,y0,w,h),d=pix.data;
    let left=w,top=h,right=0,bottom=0,shoeBottom=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const p=(y*w+x)*4,r=d[p],gg=d[p+1],b=d[p+2];
      const a=clamp(Math.max((230-r)/27,(202-gg)/27,(169-b)/25),0,1);
      d[p+3]=Math.round(a*255);
      if(a>.04&&a<.97){d[p]=clamp((r-250*(1-a))/a,0,255);d[p+1]=clamp((gg-232*(1-a))/a,0,255);d[p+2]=clamp((b-202*(1-a))/a,0,255);}
      if(a>.65){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
      if(a>.90)shoeBottom=Math.max(shoeBottom,y);
    }
    if(right-left<40||bottom-top<140)throw Error('Turnaround frame missing.');
    const gx=Math.max(0,left-14),gy=Math.max(0,top-4),boxW=Math.min(w,right+15)-gx,boxH=Math.min(h,bottom+6)-gy;
    const full=makeCanvas(w,h);full.getContext('2d').putImageData(pix,0,0);
    const k=.68,s=makeCanvas(Math.round(boxW*k),Math.round(boxH*k)),c=s.getContext('2d',{willReadFrequently:true});
    c.drawImage(full,gx,gy,boxW,boxH,0,0,s.width,s.height);
    const points=guides[i].map(([ex,hx,ey,hy])=>[(ex-x0-gx)*k,(hx-x0-gx)*k,(ey-y0-gy)*k,(hy-y0-gy)*k]);
    return {base:s,pixels:c.getImageData(0,0,s.width,s.height),points,foot:(shoeBottom-gy+1)*k,
      anchor:(left+(right-left)/2-gx)*k,sprites:new Map()};
  });
}
function armOffset(x,y,points,phase){
  let vx=0,vy=0;
  const h=Math.sin(phase*2*Math.PI),soft=Math.sin(phase*2*Math.PI+.75);
  for(let i=0;i<points.length;i++){
    const [elbow,hand,start,end]=points[i],leg=(y-start)/(end-start);
    if(leg<-.47||leg>1.17)continue;
    const near=mix(elbow,hand,clamp(leg,0,1)),width=mix(16,12,clamp(leg,0,1));
    const mask=clamp(1-((x-near)/width)**2,0,1)**1.3;
    const loosen=clamp((leg+.41)/1.36,0,1)**1.55*clamp((1.18-leg)/.21,0,1);
    const orient=points.length===2?(i===0?-1:1):1;
    vx+=mask*loosen*orient*(3.8*h+1.3*soft*clamp((leg-.58)*3,0,1));
    vy+=mask*loosen*(i===0?1:-1)*.80*soft;
  }
  return [vx,vy];
}
function poseOf(frame,phase,makeCanvas){
  const key=wrap(Math.round(phase*poses),poses);
  if(frame.sprites.has(key))return frame.sprites.get(key);
  const w=frame.base.width,h=frame.base.height,out=makeCanvas(w,h),c=out.getContext('2d');
  const result=c.createImageData(w,h);const d=result.data,src=frame.pixels.data;d.set(src);
  const phase01=key/poses,yStart=Math.max(0,Math.floor(Math.min(...frame.points.map(a=>a[2]-(a[3]-a[2])*.47))));
  const yEnd=Math.min(h-2,Math.ceil(Math.max(...frame.points.map(a=>a[3]+(a[3]-a[2])*.17))));
  for(let y=yStart;y<=yEnd;y++)for(let x=1;x<w-1;x++){
    const [u,v]=armOffset(x,y,frame.points,phase01);
    if(Math.abs(u)+Math.abs(v)<.045)continue;
    const xx=clamp(x-u,0,w-2),yy=clamp(y-v,0,h-2),xi=Math.floor(xx),yi=Math.floor(yy),dx=xx-xi,dy=yy-yi;
    const from=(yi*w+xi)*4,p=(y*w+x)*4;
    for(let b=0;b<4;b++)d[p+b]=mix(mix(src[from+b],src[from+4+b],dx),mix(src[from+4*w+b],src[from+4*w+4+b],dx),dy);
  }
  c.putImageData(result,0,0);frame.sprites.set(key,out);return out;
}
function scene(canvas,frames,makeCanvas){
  const c=canvas.getContext('2d'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,pointer=null,last=0,queued=0,w=0,h=0;
  function redraw(now){
    c.fillStyle=cream;c.fillRect(0,0,w,h);
    const frame=frames[whichView(angle)],image=quiet.matches?frame.base:poseOf(frame,now/2550,makeCanvas);
    const size=Math.max(24,Math.min(h*.70,w*1.30,530)),scale=size/frame.foot;
    const x=w/2,y=(h+size)*.5;
    c.fillStyle='#6b4f3017';c.beginPath();c.ellipse(x,y-1,image.width*scale*.23,size*.013,0,0,Math.PI*2);c.fill();
    c.drawImage(image,x-frame.anchor*scale,y-frame.foot*scale,image.width*scale,image.height*scale);
  }
  function resize(){
    w=innerWidth;h=innerHeight;const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    c.setTransform(dpr,0,0,dpr,0,0);redraw(performance.now());
  }
  function animate(now){redraw(now);queued=requestAnimationFrame(animate);}
  const spin=steps=>{angle=wrap(angle+steps,angles);redraw(performance.now());};
  canvas.addEventListener('pointerdown',e=>{
    if(pointer!==null)return;
    pointer=e.pointerId;last=e.clientX;
    try{canvas.setPointerCapture(pointer);}catch{}
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;const dx=e.clientX-last;last=e.clientX;spin(dx*angles/Math.max(235,w*.76));});
  const end=e=>{if(e.pointerId===pointer)pointer=null;};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end);
  canvas.addEventListener('wheel',e=>{
    const units=e.deltaMode===1?17:e.deltaMode===2?110:1;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta)return;e.preventDefault();spin(clamp(delta*units/94,-1.5,1.5));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();if(e.key==='Home')angle=0;else angle=wrap(Math.round(angle)+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1),angles);redraw(performance.now());
  });
  addEventListener('resize',resize);
  const setIdle=()=>{cancelAnimationFrame(queued);queued=0;if(!document.hidden&&!quiet.matches)queued=requestAnimationFrame(animate);else if(!document.hidden)redraw(performance.now());};
  document.addEventListener('visibilitychange',setIdle);quiet.addEventListener?.('change',setIdle);
  resize();setIdle();
}
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function decodeKey(value){
  if(!/^[A-Za-z0-9_-]{43}$/.test(value))throw Error('Invalid access code.');
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
}
async function openSprite(value){
  const bytes=decodeKey(value),key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  const res=await fetch('./turn-subtle.enc',{referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Asset unavailable.');
  const packed=new Uint8Array(await res.arrayBuffer());
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(0,12)},key,packed.slice(12));
  const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
  try {const img=new Image();img.src=url;await img.decode();return artFrames(img,makeCanvas);}
  finally{URL.revokeObjectURL(url);}
}
async function start(){
  const canvas=document.querySelector('canvas'),form=document.querySelector('form'),input=form.querySelector('input'),status=form.querySelector('[role=status]');
  const button=form.querySelector('button');let opening=false;
  async function unlock(key){
    if(opening)return;opening=true;button.disabled=true;status.textContent='';
    try{const frames=await openSprite(key.trim());input.value='';form.hidden=true;canvas.hidden=false;scene(canvas,frames,makeCanvas);}
    catch{form.hidden=false;status.textContent='Could not open the viewer. Use the access code from your private link.';}
    finally{opening=false;button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();unlock(input.value);});
  const key=location.hash.slice(1);
  if(key)await unlock(key);else form.hidden=false;
}
if(typeof document!=='undefined')start();
