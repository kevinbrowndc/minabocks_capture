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
// Use the upright reference sneaker, whose heel and toe share a flat sole.
// All rotations below happen around a contact point on that sole.
const flatShoe=[[297,578],[309,568],[324,566],[339,569],[351,580],[383,589],[394,597],[398,612],[390,621],[316,623],[299,616],[295,604]];
const shirtCore=[[650,0],[1045,0],[1045,134],[874,134],[894,191],[892,224],[883,253],[888,325],[872,347],[810,348],[780,340],[786,276],[792,232],[797,194],[789,181],[804,140],[650,132]];
const farArm=[[857,168],[880,184],[895,220],[911,226],[925,245],[944,266],[962,278],[978,287],[989,303],[984,329],[966,334],[951,318],[938,305],[904,290],[879,278],[863,256],[847,210]];
const nearArm=[[792,147],[816,140],[839,156],[842,179],[822,196],[809,214],[798,238],[788,259],[774,277],[771,304],[762,328],[758,349],[750,364],[730,380],[719,378],[716,367],[720,351],[728,331],[739,299],[746,262],[746,246],[752,230],[760,209],[770,188],[777,168]];
const stanceFraction=.62,strideHalf=90;
const stepPhase=(phase,offset)=>{
  const t=((phase+offset)%1+1)%1;
  if(t<stanceFraction){
    const u=t/stanceFraction;
    // Brief heel contact, a long flat stance, then a small toe-off roll.
    const strike=u<.13?-.045*(1-ease(u/.13)):0;
    const release=u>.82?.14*ease((u-.82)/.18):0;
    return {x:strideHalf*(1-2*u),lift:0,roll:strike+release,pivot:strike<0?306:release>0?385:344};
  }
  const k=(t-stanceFraction)/(1-stanceFraction);
  return {x:strideHalf*(2*ease(k)-1),lift:44*Math.sin(k*Math.PI)**1.45,roll:.14*(1-k)-.045*k,pivot:k<.5?385:306};
};
function shoeGround(step,cx,ground){
  const o=[cx+step.x+(step.pivot-344),ground-step.lift];
  const a=step.roll,cos=Math.cos(a),sin=Math.sin(a);
  const dx=318-step.pivot,dy=580-615; // source ankle relative to the sole
  return {origin:o,ankle:[o[0]+dx*cos-dy*sin,o[1]+dx*sin+dy*cos]};
}
function paintShoe(c,ink,step,origin){
  c.save();c.translate(...origin);c.rotate(step.roll);c.translate(-step.pivot,-615);
  outline(c,flatShoe);c.clip();c.drawImage(ink,0,0);c.restore();
}
function paintArm(c,ink,shape,sx,sy,theta){
  c.save();c.translate(sx,sy);c.rotate(theta);c.translate(-sx,-sy);
  outline(c,shape);c.clip();c.drawImage(ink,0,0);c.restore();
}
const kneeAt=(hip,ankle,isFar)=>{
  const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],dist=Math.max(1,Math.hypot(dx,dy));
  const first=isFar?112:116,second=isFar?116:122,along=(dist*dist+first*first-second*second)/(2*dist);
  const bendSize=Math.sqrt(Math.max(0,first*first-along*along));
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
  const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  // Draw a thigh and a shin with a small round at the actual knee, rather
  // than bending the whole trouser silhouette like a flexible tube.
  c.beginPath();c.moveTo(...al);c.lineTo(...lerp(al,bl,.84));
  c.quadraticCurveTo(...bl,...lerp(bl,cl,.14));
  c.lineTo(...cl);c.quadraticCurveTo(foot[0],foot[1]+7,...cr);
  c.lineTo(...lerp(cr,br,.86));c.quadraticCurveTo(...br,...lerp(br,ar,.16));c.lineTo(...ar);
  c.closePath();c.fillStyle=g;c.fill();
  c.save();c.clip();c.globalAlpha=.31;
  c.drawImage(ink,885,480,21,43,Math.min(hip[0],foot[0],knee[0])-30,hip[1],Math.max(hip[0],knee[0],foot[0])-Math.min(hip[0],knee[0],foot[0])+60,foot[1]-hip[1]+9);
  c.globalAlpha=1;
  const upper=[knee[0]-hip[0],knee[1]-hip[1]],lower=[foot[0]-knee[0],foot[1]-knee[1]];
  const bend=Math.abs(upper[0]*lower[1]-upper[1]*lower[0])/(Math.hypot(...upper)*Math.hypot(...lower)||1);
  if(bend>.14){
    // A small denim fold follows the joint in the swing, reinforcing the hinge.
    for(const [y,thick,alpha] of [[-6,2.3,.38],[2,1.5,.23],[8,1.1,.13]]){
      c.strokeStyle='rgba(23,26,33,'+alpha*bend+')';c.lineWidth=thick;c.beginPath();
      c.moveTo(knee[0]-14,knee[1]+y);c.quadraticCurveTo(knee[0]-4,knee[1]+y+6,knee[0]+12,knee[1]+y+2);c.stroke();
    }
  }
  c.restore();
  c.strokeStyle=farLeg?'#9e816530':'#b194704f';c.lineWidth=2.6;
  c.beginPath();c.moveTo(ar[0]-7,ar[1]);c.quadraticCurveTo(br[0]-7,br[1],cr[0]-5,cr[1]-1);c.stroke();
}
function walkingFigure(c,ink,x,y,height,facing,phase){
  c.save();c.translate(x,y);const scale=height/584;c.scale(scale*facing,scale);c.translate(-830,-614);
  const bob=-8+5*Math.cos(phase*Math.PI*4),counter=Math.cos(phase*Math.PI*2);
  for(const [offset,base,footLine,hipBase] of [[.5,835,603,809],[0,849,614,835]]) {
    const step=stepPhase(phase,offset),hip=[hipBase,353+bob];
    const shoe=shoeGround(step,base,footLine);
    const knee=kneeAt(hip,shoe.ankle,!!offset);
    c.save();if(offset)c.filter='brightness(0.86)';
    paintPants(c,ink,hip,knee,shoe.ankle,!!offset);
    paintShoe(c,ink,step,shoe.origin);
    c.restore();
  }
  c.translate(0,bob);
  paintArm(c,ink,farArm,864,161,.24-.23*counter);
  c.save();outline(c,[[779,322],[883,322],[890,359],[884,377],[857,383],[832,374],[803,379],[784,363]]);
  c.clip();c.drawImage(ink,0,0);c.restore();
  c.save();outline(c,shirtCore);c.clip();c.drawImage(ink,0,0);c.restore();
  paintArm(c,ink,nearArm,808,160,-.25+.23*counter);
  c.restore();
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
        x+=dx/dist*step;y+=dy/dist*step;const paintedStep=Math.max(Math.abs(dx/dist*step),step*.46);
        const cycleTravel=size*(2*strideHalf)/(584*stanceFraction);
        phase=(phase+paintedStep/cycleTravel)%1;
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
