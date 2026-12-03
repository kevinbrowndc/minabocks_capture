'use strict';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ease=t=>t*t*(3-2*t);

// Source coordinates refer to the original illustration, not the room photos.
function maskedSource(image, makeCanvas) {
  const surface=makeCanvas(image.width,image.height),c=surface.getContext('2d',{willReadFrequently:true});
  c.drawImage(image,0,0);
  const b=c.getImageData(0,0,surface.width,surface.height),d=b.data;
  for(let i=0;i<d.length;i+=4) {
    const r=d[i],g=d[i+1],v=d[i+2];
    // The parchment is lighter and less saturated than fabric, skin and hair.
    // Key the paper in the renderer; the stored illustration remains intact.
    const a=clamp(Math.max((231-r)/23,(205-g)/24,(172-v)/23),0,1);
    if(a<1) {
      if(a>.04) {
        d[i]=clamp((r-249*(1-a))/a,0,255);
        d[i+1]=clamp((g-229*(1-a))/a,0,255);
        d[i+2]=clamp((v-194*(1-a))/a,0,255);
      }
      d[i+3]=Math.round(a*255);
    }
  }
  c.putImageData(b,0,0);return surface;
}
function outline(c,points){
  c.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i];i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();
}
function patch(c,surface,poly,A,B,P,Q,stretch=true) {
  const oldD=Math.hypot(B[0]-A[0],B[1]-A[1]),newD=Math.hypot(Q[0]-P[0],Q[1]-P[1]);
  if(oldD<1||newD<1)return;
  c.save();c.translate(P[0],P[1]);c.rotate(Math.atan2(Q[1]-P[1],Q[0]-P[0]));
  c.scale(stretch?newD/oldD:1,1);c.rotate(-Math.atan2(B[1]-A[1],B[0]-A[0]));c.translate(-A[0],-A[1]);
  outline(c,poly);c.clip();c.drawImage(surface,0,0);c.restore();
}
const far={
  hip:[815,358],knee:[766,457],ankle:[717,552],
  thigh:[[780,338],[841,354],[844,392],[806,447],[775,483],[735,466],[744,432],[761,397]],
  shin:[[738,439],[786,449],[774,480],[740,522],[740,553],[692,577],[683,558],[700,526],[719,490]],
  shoe:[[682,554],[703,545],[735,544],[744,568],[761,582],[778,584],[780,601],[753,615],[700,601],[675,581]],
};
const near={
  hip:[835,355],knee:[875,454],ankle:[922,554],
  thigh:[[801,337],[867,330],[903,387],[903,435],[919,475],[857,491],[825,445],[799,394]],
  shin:[[849,431],[918,444],[928,499],[954,540],[951,566],[904,588],[887,567],[878,537],[858,489]],
  shoe:[[895,553],[942,540],[969,551],[1008,552],[1018,575],[995,593],[944,609],[913,616],[893,594]],
};
const torso=[[650,0],[1045,0],[1045,330],[923,330],[900,328],[886,352],[860,362],[836,362],[816,361],[804,348],[780,337],[761,366],[705,366],[705,306],[650,306]];
const stepPhase=(phase,offset)=>{
  const t=((phase+offset)%1+1)%1, stance=.62;
  if(t<stance) return {x:94-188*t/stance, lift:0};
  const k=(t-stance)/(1-stance);
  return {x:-94+188*ease(k),lift:31*Math.sin(k*Math.PI)**1.25};
};
const kneeAt=(hip,ankle,bend=1)=>{
  const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],dist=Math.max(1,Math.hypot(dx,dy));
  const first=107,second=113,along=(dist*dist+first*first-second*second)/(2*dist);
  const bendSize=Math.sqrt(Math.max(0,first*first-along*along))*bend;
  return [hip[0]+dx*along/dist+dy*bendSize/dist, hip[1]+dy*along/dist-dx*bendSize/dist];
};
function paintPants(c,ink,hip,knee,foot,farLeg){
  const points=[hip,knee,foot], widths=farLeg?[27,21,16]:[31,23,18];
  const t=points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(2,i+1)],length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    const nx=(b[1]-a[1])/length*widths[i],ny=(a[0]-b[0])/length*widths[i];
    return [[p[0]-nx,p[1]-ny],[p[0]+nx,p[1]+ny]];
  });
  const [[al,ar],[bl,br],[cl,cr]]=t;
  const g=c.createLinearGradient(knee[0]-35,knee[1]-5,knee[0]+35,knee[1]+4);
  (farLeg?['#1c2029','#303542','#4c4f55','#242936']:['#252936','#343d4c','#585c64','#262e3d'])
    .forEach((color,i)=>g.addColorStop([0,.32,.69,1][i],color));
  c.beginPath();c.moveTo(...al);
  c.quadraticCurveTo(bl[0]-1,bl[1],(bl[0]+cl[0])/2,(bl[1]+cl[1])/2);
  c.lineTo(...cl);c.quadraticCurveTo(foot[0],foot[1]+7,...cr);
  c.lineTo((br[0]+cr[0])/2,(br[1]+cr[1])/2);c.quadraticCurveTo(br[0]+3,br[1],...ar);
  c.closePath();c.fillStyle=g;c.fill();
  c.save();c.clip();c.globalAlpha=.31;
  c.drawImage(ink,885,480,21,43,Math.min(hip[0],foot[0],knee[0])-30,hip[1],Math.max(hip[0],knee[0],foot[0])-Math.min(hip[0],knee[0],foot[0])+60,foot[1]-hip[1]+9);c.restore();
  c.strokeStyle=farLeg?'#9e816530':'#b194704f';c.lineWidth=2.6;
  c.beginPath();c.moveTo(ar[0]-7,ar[1]);c.quadraticCurveTo(br[0]-7,br[1],cr[0]-5,cr[1]-1);c.stroke();
}
function walkingFigure(c,ink,x,y,height,facing,phase){
  c.save();c.translate(x,y);const scale=height/584;c.scale(scale*facing,scale);c.translate(-831,-608);
  const bob=4*Math.cos(phase*Math.PI*4);
  for(const [leg,timing,ground,shade] of [[far,.5,563,.88],[near,0,553,1]]) {
    const step=stepPhase(phase,timing),hip=[leg.hip[0],leg.hip[1]+bob],foot=[831+step.x,ground-step.lift];
    const knee=kneeAt(hip,foot,1);
    c.save();c.filter=shade===1?'none':'brightness(0.88)';
    paintPants(c,ink,hip,knee,foot,leg===far);
    const toe=[foot[0]+80,foot[1]+(step.lift>1?-step.lift*.33:0)];
    const sourceToe=leg===near?[998,563]:[766,581];
    patch(c,ink,leg.shoe,leg.ankle,sourceToe,foot,toe,false);
    c.restore();
  }
  c.translate(0,bob);
  c.save();outline(c,[[779,322],[883,322],[890,359],[884,377],[857,383],[832,374],[803,379],[784,363]]);
  c.clip();c.drawImage(ink,0,0);c.restore();
  c.save();outline(c,torso);c.clip();c.drawImage(ink,0,0);c.restore();c.restore();
}
function restingFigure(c,ink,x,y,height,facing){
  c.save();c.translate(x,y);c.scale(facing,1);
  const scale=height/602;
  c.drawImage(ink,175,18,250,612,-125*scale,-610*scale,250*scale,612*scale);
  c.restore();
}
function nextPoint(w,h,height,current,random=Math.random){
  const margin=Math.min(w/2,Math.max(35,height*.32)), top=Math.min(h*.65,Math.max(height+15,h*.37)), bottom=Math.max(top,h-24);
  let best=[w*.70,(top+bottom)/2], bestD=0;
  for(let i=0;i<20;i++){
    const p=[margin+(w-margin*2)*random(),top+(bottom-top)*random()];
    const d=Math.hypot(p[0]-current[0],p[1]-current[1]);
    if(d>bestD){best=p;bestD=d;}
    if(d>Math.min(180,w*.30))return p;
  }
  return best;
}
function scene(canvas,ink){
  const c=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,size,x,y,tx,ty,phase=0,facing=1,prevTime=0,pause=.35,queued=0;
  const target=()=>{[tx,ty]=nextPoint(w,h,size,[x,y]);};
  function resize(){
    w=innerWidth;h=innerHeight;const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    c.setTransform(dpr,0,0,dpr,0,0);size=clamp(Math.min(h*.34,w*.42),60,244);
    x=clamp(x??w*.42,Math.min(w/2,size*.34),Math.max(w/2,w-size*.34));y=clamp(y??h*.68,Math.min(h*.66,size+15),Math.max(h*.66,h-24));target();
  }
  function frame(now){
    const dt=prevTime?clamp((now-prevTime)/1000,0,.045):0;prevTime=now;
    let moving=false;
    if(!reduced.matches&&pause<=0&&dt){
      const dx=tx-x,dy=ty-y,dist=Math.hypot(dx,dy);
      if(dist<1){pause=.34+Math.random()*.4;target();}
      else{
        const speed=clamp(size*.37,34,88),step=Math.min(dist,dt*speed);
        x+=dx/dist*step;y+=dy/dist*step;phase=(phase+step/(size*.54))%1;
        if(Math.abs(dx)>Math.max(6,Math.abs(dy)*.12))facing=dx<0?-1:1;
        moving=true;
      }
    }else pause=Math.max(0,pause-dt);
    c.clearRect(0,0,w,h);c.fillStyle='#f6ebd6';c.fillRect(0,0,w,h);
    c.fillStyle='#6b4f3020';c.beginPath();c.ellipse(x,y-1,size*.13,size*.024,0,0,Math.PI*2);c.fill();
    if(moving)walkingFigure(c,ink,x,y,size,facing,phase);else restingFigure(c,ink,x,y,size,facing);
    queued=requestAnimationFrame(frame);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(reduced.matches)return;
    const margin=Math.min(w/2,size*.33);tx=clamp(e.clientX,margin,w-margin);ty=clamp(e.clientY,Math.min(h*.66,size+15),Math.max(h*.66,h-24));pause=0;
  });
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(queued);prevTime=0;}else queued=requestAnimationFrame(frame);});
  resize();queued=requestAnimationFrame(frame);
}
function decodeKey(value){
  if(!/^[A-Za-z0-9_-]{43}$/.test(value))throw Error('Invalid access code.');
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
}
async function openSprite(value){
  const bytes=decodeKey(value), key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  const res=await fetch('./sprite.enc',{referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Asset unavailable.');
  const packed=new Uint8Array(await res.arrayBuffer());
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(0,12)},key,packed.slice(12));
  const blob=new Blob([data],{type:'image/webp'});const url=URL.createObjectURL(blob);
  try {
    const img=new Image();img.src=url;await img.decode();
    return maskedSource(img,(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
  }finally{URL.revokeObjectURL(url);}
}
async function start(){
  const canvas=document.querySelector('canvas'),form=document.querySelector('form'),input=form.querySelector('input'),status=form.querySelector('[role=status]');
  let opening=false;
  async function unlock(key){
    if(opening)return;opening=true;form.querySelector('button').disabled=true;status.textContent='';
    try{
      const ink=await openSprite(key.trim());
      input.value='';form.hidden=true;canvas.hidden=false;scene(canvas,ink);
    }catch{
      form.hidden=false;status.textContent='Could not open the animation. Use the access code from your private link.';
    }finally{opening=false;form.querySelector('button').disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();unlock(input.value);});
  const key=location.hash.slice(1);
  if(key)await unlock(key);else form.hidden=false;
}
if(typeof document!=='undefined')start();
