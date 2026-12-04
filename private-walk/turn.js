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
    const full=makeCanvas(w,h);
    for(let yy=Math.max(0,shoeBottom-9);yy<=bottom;yy++)for(let xx=left;xx<=right;xx++){
      const k=(yy*w+xx)*4;
      if(d[k]>150&&d[k+1]>125&&d[k+2]>95&&d[k]-d[k+2]>16){
        d[k+3]=Math.round(d[k+3]*(1-clamp((d[k]-150)/46,0,1)*.85));
      }
    }
    full.getContext('2d').putImageData(pix,0,0);
    const k=.68,s=makeCanvas(Math.round(boxW*k),Math.round(boxH*k)),c=s.getContext('2d',{willReadFrequently:true});
    c.drawImage(full,gx,gy,boxW,boxH,0,0,s.width,s.height);
    const points=guides[i].map(([ex,hx,ey,hy])=>[(ex-x0-gx)*k,(hx-x0-gx)*k,(ey-y0-gy)*k,(hy-y0-gy)*k]);
    const collar=[110,108,106,111,640,640,648,648][i];
    const headEnd=clamp(Math.round((collar-y0-gy)*k),25,Math.floor(s.height*.25));
    return {base:s,pixels:c.getImageData(0,0,s.width,s.height),points,headEnd,heads:new Map(),foot:(shoeBottom-gy+1)*k,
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
const capView=(view,w,h,base)=>{
  const zoom=clamp(view.zoom,1,3),extra=zoom-1,size=base*zoom;
  const maxX=Math.max(0,(size*.48-w)/2)+w*.12*extra;
  const maxY=Math.max(0,(size-h)/2)+h*.10*extra;
  return {zoom,x:clamp(view.x,-maxX,maxX),y:clamp(view.y,-maxY,maxY)};
};
const zoomViewAbout=(view,factor,w,h,base,ax=w/2,ay=h/2,bx=ax,by=ay)=>{
  const zoom=clamp(view.zoom*factor,1,3),ratio=zoom/view.zoom;
  return capView({zoom,x:bx-w/2-(ax-w/2-view.x)*ratio,y:by-h/2-(ay-h/2-view.y)*ratio},w,h,base);
};
// One stationary floor plane, cached between camera changes.
function renderFloor(tile,w,h,ground,origin,scale){
  const back=ground-scale*.215;
  const start=Math.max(0,Math.floor(back)),height=Math.max(0,h-start);
  if(!height)return null;
  const step=Math.max(1,w/700,h/720),tw=Math.max(1,Math.ceil(w/step)),th=Math.max(1,Math.ceil(height/step));
  tile.width=tw;tile.height=th;
  const ctx=tile.getContext('2d'),pixels=ctx.createImageData(tw,th),a=pixels.data;
  const fract=v=>v-Math.floor(v);
  const hash=v=>fract(Math.sin(v*127.1+19.2)*43758.5453);
  const left=origin, anchor=Math.max(24,scale);
  for(let j=0;j<th;j++){
    const y=start+(j+.5)*height/th;
    const blend=clamp((y-back)/Math.max(2,anchor*.016),0,1);
    const z=(y-ground)/anchor, depth=Math.max(.20,1+z*2.3);
    for(let i=0;i<tw;i++){
      const x=((i+.5)*w/tw-left)/anchor;
      const px=x/depth,pz=z/depth;
      const u=(px*.95+pz*.32)*7.6, v=(-px*.32+pz*.95)*11.5;
      const row=Math.floor(v), vf=fract(v), stagger=hash(row+4)*3.8;
      const col=Math.floor((u+stagger)/3.7), along=fract((u+stagger)/3.7);
      const seed=row*23.51+col*71.17, shade=hash(seed), variant=hash(seed+.13);
      const edge=clamp(Math.min(vf,1-vf)/.017,0,1);
      const end=clamp(Math.min(along,1-along)/.003,0,1);
      const knotX=(along-.30-.35*variant)*9,knotY=(vf-.5)*3.6;
      const knot=Math.exp(-(knotX*knotX+knotY*knotY)*1.6);
      const warp=.08*Math.sin(u*2.0+row)+.04*Math.sin(u*4.3+v*1.1)+knot*.24;
      const r1=Math.sin((vf+warp)*77+shade*5);
      const r2=Math.sin((vf+warp*.47)*163+u*2.3);
      const r3=Math.sin((vf+warp*.57)*29+shade*19);
      const dirt=hash(i+j*787)*2.6;
      const light=7*Math.exp(-3.1*(px*px+.65*pz*pz));
      const val=57+shade*13+variant*7+r1*2.0+r2*1.2+r3*3.2+dirt-knot*9+light-(1-edge)*17-(1-end)*14;
      const k=(j*tw+i)*4;
      a[k]=val+8;a[k+1]=val+1;a[k+2]=val-9;a[k+3]=Math.round(255*blend);
    }
  }
  ctx.putImageData(pixels,0,0);
  return {start,height};
}
// A short left/right glance, followed by a much longer hold at neutral.
const glanceKeys=[[0,0],[430,-1],[900,-1],[1520,1],[1980,1],[2450,0]];
function glanceValue(elapsed){
  if(elapsed<0||elapsed>=2450)return 0;
  for(let i=1;i<glanceKeys.length;i++){
    const [t,b]=glanceKeys[i];
    if(elapsed<=t){const [start,a]=glanceKeys[i-1];const x=(elapsed-start)/(t-start);return mix(a,b,x*x*(3-2*x));}
  }
  return 0;
}
function idleGlances(now,random=Math.random){
  let next=now+5600+random()*2400;
  return time=>{
    if(time>=next+2450)next=time+13000+random()*14000;
    return glanceValue(time-next);
  };
}
function headPatch(frame,amount,makeCanvas){
  const q=Math.round(amount*12);
  if(!q)return null;
  if(frame.heads.has(q))return frame.heads.get(q);
  const w=frame.base.width,h=frame.headEnd,head=makeCanvas(w,h),g=head.getContext('2d');
  const a=frame.pixels.data,d=g.createImageData(w,h);
  for(let y=0;y<h;y++){
    let left=w,right=0;
    for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>100){left=Math.min(left,x);right=Math.max(right,x);}
    const center=(left+right)/2,half=Math.max(1,(right-left)/2);
    const taper=clamp((h-y-1)/(h*.33),0,1);
    const cheek=clamp(y/(h*.40),.30,1);
    for(let x=0;x<w;x++){
      const nx=(x-center)/half;
      const s=clamp(x-q/12*half*.35*taper*cheek*(.40+.60*Math.max(0,1-nx*nx)),0,w-1);
      const ss=Math.floor(s),k=(y*w+ss)*4,k2=(y*w+Math.min(w-1,ss+1))*4;
      const f=s-ss,idx=(y*w+x)*4;
      for(let j=0;j<4;j++)d.data[idx+j]=mix(a[k+j],a[k2+j],f);
    }
  }
  g.putImageData(d,0,0);
  frame.heads.set(q,head);
  return head;
}
function scene(canvas,frames,makeCanvas,toolbar){
  const c=canvas.getContext('2d'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,queued=0,w=0,h=0,base=1,view={zoom:1,x:0,y:0};
  const floor=makeCanvas(1,1),glance=idleGlances(performance.now());let floorInfo=null,floorKey='';
  const pointers=new Map();
  let mode=null,initial=null,pinch=null;
  const smaller=toolbar?.querySelector('[data-zoom="out"]'),larger=toolbar?.querySelector('[data-zoom="in"]');
  const reset=toolbar?.querySelector('[data-zoom="reset"]');
  function redraw(now){
    c.fillStyle=cream;c.fillRect(0,0,w,h);
    const frame=frames[whichView(angle)],image=quiet.matches?frame.base:poseOf(frame,now/2550,makeCanvas);
    const size=base*view.zoom,scale=size/frame.foot;
    const x=w/2+view.x,y=(h+size)*.5+view.y;
    const key=[w,h,x,y,size].join('/');
    if(key!==floorKey){floorInfo=renderFloor(floor,w,h,y,x,size);floorKey=key;}
    if(floorInfo)c.drawImage(floor,0,floorInfo.start,w,floorInfo.height);
    const shadowWidth=Math.max(3,image.width*scale*.39),shadowHeight=Math.max(2,size*.018);
    c.save();c.translate(x,y-1);c.scale(shadowWidth,shadowHeight);
    const shade=c.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(22,16,12,.57)');shade.addColorStop(1,'rgba(22,16,12,0)');
    c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
    const head=quiet.matches?null:headPatch(frame,glance(now),makeCanvas);
    const left=x-frame.anchor*scale,top=y-frame.foot*scale;
    if(head){
      const cut=head.height;
      c.drawImage(head,left,top,head.width*scale,cut*scale);
      c.drawImage(image,0,cut,image.width,image.height-cut,left,top+cut*scale,image.width*scale,(image.height-cut)*scale);
    }else c.drawImage(image,left,top,image.width*scale,image.height*scale);
  }
  function show(next){
    view=next;
    if(smaller)smaller.disabled=view.zoom<=1;
    if(larger)larger.disabled=view.zoom>=3;
    if(reset){const pct=Math.round(view.zoom*100);reset.textContent=pct+'%';reset.setAttribute('aria-label','Reset zoom, currently '+pct+' percent');}
    redraw(performance.now());
  }
  const zoomBy=(factor,ax=w/2,ay=h/2,bx=ax,by=ay)=>show(zoomViewAbout(view,factor,w,h,base,ax,ay,bx,by));
  const panBy=(x,y)=>show(capView({...view,x:view.x+x,y:view.y+y},w,h,base));
  const resetZoom=()=>show({zoom:1,x:0,y:0});
  const spin=steps=>{angle=wrap(angle+steps,angles);redraw(performance.now());};
  function resize(){
    w=innerWidth;h=innerHeight;const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    c.setTransform(dpr,0,0,dpr,0,0);base=Math.max(24,Math.min(h*.70,w*1.30,530));show(capView(view,w,h,base));
  }
  function animate(now){redraw(now);queued=requestAnimationFrame(animate);}
  const currentPinch=()=>{
    const [a,b]=pointers.values();if(!a||!b)return null;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(pointers.size>=2||e.button>0)return;
    const p={x:e.clientX,y:e.clientY};
    if(!pointers.size){initial=p;mode=null;}
    pointers.set(e.pointerId,p);
    if(pointers.size===2){pinch=currentPinch();mode='pinch';}
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{
    const before=pointers.get(e.pointerId);if(!before)return;
    const next={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,next);
    if(mode==='pinch'){
      const point=currentPinch();
      if(point&&pinch)zoomBy(point.distance/pinch.distance,pinch.x,pinch.y,point.x,point.y);
      pinch=point;return;
    }
    let dx=next.x-before.x,dy=next.y-before.y;
    if(!mode){
      const totalX=next.x-initial.x,totalY=next.y-initial.y;
      if(Math.hypot(totalX,totalY)<5)return;
      mode=view.zoom>1&&(e.shiftKey||Math.abs(totalY)>Math.abs(totalX))?'pan':'spin';
      dx=totalX;dy=totalY;
    }
    if(mode==='pan')panBy(dx,dy);
    if(mode==='spin')spin(dx*angles/Math.max(235,w*.76));
  });
  const end=e=>{pointers.delete(e.pointerId);if(!pointers.size){mode=null;pinch=null;initial=null;}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end);
  canvas.addEventListener('wheel',e=>{
    const units=e.deltaMode===1?17:e.deltaMode===2?110:1;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta)return;e.preventDefault();
    if(e.ctrlKey||e.metaKey)zoomBy(Math.exp(clamp(-delta*units*.003,-.42,.42)),e.clientX,e.clientY);
    else spin(clamp(delta*units/94,-1.5,1.5));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='=')zoomBy(1.25);
    else if(e.key==='-')zoomBy(1/1.25);
    else if(e.key==='0')resetZoom();
    else if(e.key==='Home'){angle=0;redraw(performance.now());}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')spin(Math.round(angle)-angle+(e.key==='ArrowLeft'?-1:1));
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      if(view.zoom>1)panBy(0,e.key==='ArrowUp'?52:-52);
      else spin(Math.round(angle)-angle+(e.key==='ArrowUp'?-1:1));
    }else return;
    e.preventDefault();
  });
  smaller?.addEventListener('click',()=>zoomBy(1/1.25));
  larger?.addEventListener('click',()=>zoomBy(1.25));reset?.addEventListener('click',resetZoom);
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
  const button=form.querySelector('button'),toolbar=document.querySelector('.viewZoom');let opening=false;
  async function unlock(key){
    if(opening)return;opening=true;button.disabled=true;status.textContent='';
    try{const frames=await openSprite(key.trim());input.value='';form.hidden=true;canvas.hidden=false;if(toolbar)toolbar.hidden=false;scene(canvas,frames,makeCanvas,toolbar);}
    catch{form.hidden=false;status.textContent='Could not open the viewer. Use the access code from your private link.';}
    finally{opening=false;button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();unlock(input.value);});
  const key=location.hash.slice(1);
  if(key)await unlock(key);else form.hidden=false;
}
if(typeof document!=='undefined')start();
