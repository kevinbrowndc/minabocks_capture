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
    // The cream-background key made a few light, completely interior
    // forehead pixels translucent. Restore those pixels from their retained
    // original color so picture frames cannot show through the face.
    if(i===0&&s.width===140&&s.height===346){
      const patch=c.getImageData(58,14,24,12),px=patch.data;
      for(let j=0;j<px.length;j+=4){
        const a=px[j+3]/255;
        if(a>=.99||a<.27)continue;
        px[j]=px[j]*a+250*(1-a);px[j+1]=px[j+1]*a+232*(1-a);px[j+2]=px[j+2]*a+202*(1-a);
        px[j+3]=255;
      }
      c.putImageData(patch,58,14);
    }
    const points=guides[i].map(([ex,hx,ey,hy])=>[(ex-x0-gx)*k,(hx-x0-gx)*k,(ey-y0-gy)*k,(hy-y0-gy)*k]);
    return {viewIndex:i,base:s,pixels:c.getImageData(0,0,s.width,s.height),points,srcX:x0+gx,srcY:y0+gy,rawScale:k,foot:(shoeBottom-gy+1)*k,
      anchor:(left+(right-left)/2-gx)*k,sprites:new Map()};
  });
}
// Traced against the eight original sprite views. Keep denim, laces,
// pale stripes and gum soles in their original colors.
const shoeUppers=[
 [[[27,333],[29,328],[31,324],[40,320],[49,321],[53,325],[55,335],[52,337],[40,335],[29,336]],
  [[85,333],[86,325],[90,321],[99,319],[105,322],[106,327],[111,330],[115,335],[112,337],[103,336],[93,337],[86,336]]],
 [[[24,334],[24,324],[28,322],[37,319],[47,320],[50,327],[57,329],[61,334],[60,337],[48,336],[41,338],[31,336]],
  [[67,332],[68,321],[73,320],[87,317],[93,317],[98,324],[104,326],[115,329],[118,332],[116,334],[103,335],[89,334],[78,333]]],
 [[[13,332],[12,324],[15,322],[26,320],[37,316],[45,315],[52,319],[57,323],[64,325],[72,325],[76,328],[78,331],[75,334],[64,335],[52,336],[42,334],[31,334],[24,332]]],
 [[[17,331],[18,324],[26,323],[37,320],[42,320],[46,326],[51,329],[50,331],[45,333],[31,333],[23,332]],
  [[53,333],[54,325],[63,321],[78,320],[83,320],[91,325],[97,326],[104,331],[102,334],[91,335],[78,336],[65,335],[56,335]]],
 [[[25,334],[25,329],[30,325],[33,324],[37,326],[48,326],[53,325],[54,331],[54,337],[45,337],[35,335]],
  [[85,336],[86,330],[89,326],[101,327],[108,325],[113,328],[115,332],[113,335],[105,336],[94,337]]],
 [[[17,332],[25,329],[34,327],[42,321],[46,321],[50,325],[65,326],[68,323],[68,335],[65,337],[51,336],[38,337],[25,336]],
  [[72,329],[77,325],[80,321],[83,321],[92,324],[105,325],[107,327],[108,333],[104,334],[94,334],[84,333],[76,332]]],
 [[[12,329],[18,326],[28,325],[36,322],[40,318],[44,319],[51,322],[63,323],[71,325],[73,330],[73,335],[63,336],[53,337],[44,337],[33,336],[24,336],[15,334]],
  [[74,327],[78,326],[79,333],[77,335],[74,335]]],
 [[[17,330],[26,326],[31,325],[37,321],[42,319],[49,320],[57,323],[63,323],[65,328],[65,331],[59,333],[48,334],[39,335],[29,333],[19,333]],
  [[69,334],[74,330],[81,326],[86,320],[96,319],[102,321],[107,325],[108,334],[105,336],[96,337],[85,337],[76,337],[69,336]]]
];
function dyeShoes(frame,color,makeCanvas){
  if(!color||frame.viewIndex==null)return frame;
  const w=frame.base.width,h=frame.base.height,tile=makeCanvas(w,h);
  const ctx=tile.getContext('2d',{willReadFrequently:true}),out=ctx.createImageData(w,h);
  out.data.set(frame.pixels.data);
  const mask=makeCanvas(w,h),m=mask.getContext('2d',{willReadFrequently:true});
  m.fillStyle='black';
  for(const shape of shoeUppers[frame.viewIndex]){
    m.beginPath();shape.forEach(([x,y],i)=>i?m.lineTo(x,y):m.moveTo(x,y));m.closePath();m.fill();
  }
  const weights=m.getImageData(0,0,w,h).data,d=out.data;
  const tint=color.match(/.{2}/g).map(v=>parseInt(v,16));
  for(let i=w*316*4;i<d.length;i+=4){
    if(!d[i+3]||!weights[i+3])continue;
    const r=d[i],g=d[i+1],b=d[i+2],l=.28*r+.58*g+.14*b;
    const light=clamp((l-82)/43,0,1);
    const gum=clamp((r-b-11)/22,0,1)*clamp((r-g-3)/13,0,1);
    const amount=weights[i+3]/255*(1-light)*(1-gum)*.95;
    // Scale the dye by the original light so stitching and shadows survive.
    const shade=clamp((l+10)/60,.25,1.62);
    d[i]=mix(r,tint[0]*shade,amount);d[i+1]=mix(g,tint[1]*shade,amount);d[i+2]=mix(b,tint[2]*shade,amount);
  }
  ctx.putImageData(out,0,0);
  return {...frame,base:tile,pixels:out,sprites:new Map(),walk:new Map()};
}
function bindShoePalette(palette,onColor){
  if(!palette)return;
  const toggle=palette.querySelector('[data-shoe-toggle]'),panel=palette.querySelector('[data-shoe-panel]');
  const close=palette.querySelector('[data-shoe-close]'),custom=palette.querySelector('input[type=color]');
  const choices=Array.from(palette.querySelectorAll('[data-shoe-color]')),status=palette.querySelector('[data-shoe-status]');
  const setOpen=(open,restore=true)=>{
    panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open)(choices.find(b=>b.getAttribute('aria-pressed')==='true')??custom).focus({preventScroll:true});
    else if(restore)toggle.focus({preventScroll:true});
  };
  const setColor=(hex,choice,name)=>{
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));
    status.textContent=name+' selected.';
    onColor(hex);
  };
  toggle.addEventListener('click',()=>setOpen(panel.hidden));
  close.addEventListener('click',()=>setOpen(false));
  for(const b of choices)b.addEventListener('click',()=>setColor(b.dataset.shoeColor,b,b.textContent.trim()));
  custom.addEventListener('input',()=>setColor(custom.value.slice(1),null,'Custom color'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false);}});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!palette.contains(e.target))setOpen(false,false);});
  palette.hidden=false;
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
// Same timing and level poses as the approved preview. Times are 24fps units.
const glanceTrack=[[0,0],[3,-1],[6,-2],[9,-3],[20,-2],[23,-1],[26,0],
  [50,1],[53,2],[56,3],[67,2],[70,1],[73,0]];
const glanceEnd=73*1000/24;
function approvedPose(ms){
  if(ms<0||ms>=glanceEnd)return 0;
  const frame=ms*24/1000;
  for(let i=glanceTrack.length-1;i>=0;i--)if(frame>=glanceTrack[i][0])return glanceTrack[i][1];
  return 0;
}
function occasionalGlance(now,random=Math.random){
  let next=now+9000+random()*6000,watching=true;
  return (time,frontal)=>{
    if(!frontal){watching=false;return 0;}
    if(!watching){watching=true;next=time+9000+random()*6000;}
    if(time>=next+glanceEnd)next=time+26000+random()*22000;
    return approvedPose(time-next);
  };
}
function isolateAngles(atlas,makeCanvas){
  if(!atlas)return null;
  const source=makeCanvas(570,228),g=source.getContext('2d');
  g.drawImage(atlas,0,0);
  return Array.from({length:6},(_,i)=>{
    const patch=makeCanvas(190,114);
    patch.getContext('2d').putImageData(g.getImageData(190*(i%3),114*Math.floor(i/3),190,114),0,0);
    return patch;
  });
}
// One fixed backdrop behind the avatar. Fill the plain edges rather than tiling the room.
function paintCouch(tile,art,w,h,x,y,size){
  const k=Math.max(1,w/1400,h/1400);
  tile.width=Math.ceil(w/k);tile.height=Math.ceil(h/k);
  const g=tile.getContext('2d');g.scale(tile.width/w,tile.height/h);
  const ah=size*1.05,aw=ah*art.width/art.height;
  const end=y-size*.109, top=end-ah, left=x-aw/2, right=left+aw;
  const iw=art.width,ih=art.height;
  if(end<=0)return;
  const xs=[0,Math.round(iw*.125),Math.round(iw*.875),iw];
  const ys=[0,Math.round(ih*.15),ih];
  const xTo=[Math.min(0,left),left+aw*xs[1]/iw,left+aw*xs[2]/iw,Math.max(w,right)];
  const yTo=[Math.min(0,top),top+ah*ys[1]/ih,end];
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){
    g.drawImage(art,xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j],
      xTo[i],yTo[j],xTo[i+1]-xTo[i]+(i<2?.35:0),yTo[j+1]-yTo[j]+(j===0?.35:0));
  }
  const fade=size*.071, f=g.createLinearGradient(0,end-fade,0,end);
  f.addColorStop(0,'transparent');f.addColorStop(1,'black');
  g.globalCompositeOperation='destination-out';g.fillStyle=f;g.fillRect(0,end-fade,w,fade+1);
}
// Two discrete footfalls, with one foot fixed while the other swings.
const approachDepth=.186,approachEnd=3800;
const swingEase=t=>t*t*(3-2*t);
function couchApproach(ms){
  if(ms<0)return null;
  if(ms<780)return {angle:4*swingEase(ms/780),depth:0};
  if(ms<1060)return {angle:4,depth:0};
  if(ms<2600){
    const step=ms<1830?0:1;
    const t=clamp((ms-(1060+step*770))/770,0,1);
    const phase=Math.round(t*18)/18;
    const z=swingEase(phase)*approachDepth;
    const lift=Math.sin(phase*Math.PI)**1.25*.029;
    const left=step===0?z:approachDepth,right=step===0?0:z;
    const depth=(left+right)/2;
    return {angle:4,depth,left,right,lift,step,phase};
  }
  if(ms<2890)return {angle:4,depth:approachDepth};
  return {angle:4+4*swingEase(clamp((ms-2890)/(approachEnd-2890),0,1)),depth:approachDepth};
}
// Articulated rear pose: the hip stays attached, the knee flexes, and the
// shoe follows a separate path without rotating the entire leg or torso.
function rearFootfall(frame,action,makeCanvas){
  if(action.step==null)return frame.base;
  const key=action.step*19+Math.round(action.phase*18);
  const cache=frame.walk??=new Map();
  if(cache.has(key))return cache.get(key);
  const w=frame.base.width,h=frame.base.height;
  const out=makeCanvas(w,h+45),c=out.getContext('2d');
  const pix=c.createImageData(w,h+45),src=frame.pixels.data,d=pix.data;
  const hip=193,knee=256,ankle=320,sole=frame.foot;
  const normal=1-action.depth*.48;
  for(let y=0;y<h+45;y++)for(let x=0;x<w;x++){
    let ox=x,oy=y;
    if(y>hip){
      const side=x>=frame.anchor?1:0;
      const swinging=side===action.step;
      const ground=side?action.right:action.left;
      const footDelta=(action.depth-ground-(swinging?action.lift:0))*sole/normal;
      const raised=swinging?Math.sin(Math.PI*action.phase):0;
      const hipY=hip,kneeY=knee+footDelta*.42-raised*2.5,ankleY=ankle+footDelta;
      oy=y<=kneeY?mix(hip,knee,(y-hipY)/(kneeY-hipY)):
        y<=ankleY?mix(knee,ankle,(y-kneeY)/(ankleY-kneeY)):ankle+y-ankleY;
      const bend=clamp((oy-hip)/(ankle-hip),0,1);
      const kneeBend=Math.max(0,1-Math.abs(oy-knee)/60);
      ox=x+(side?1:-1)*raised*(2.1*bend+1.3*kneeBend);
    }
    if(oy<0||oy>=h-1||ox<0||ox>=w-1)continue;
    const ax=Math.floor(ox),ay=Math.floor(oy),u=ox-ax,v=oy-ay;
    const a=(ay*w+ax)*4,b=(y*w+x)*4;
    for(let k=0;k<4;k++)d[b+k]=mix(mix(src[a+k],src[a+4+k],u),
      mix(src[a+w*4+k],src[a+w*4+4+k],u),v);
  }
  c.putImageData(pix,0,0);cache.set(key,out);return out;
}
// The seated body is alternate art; the face and glasses stay the actual
// original frontal sprite, sampled unscaled in character coordinates.
const sitStart=3910,sitDuration=1710,settleDuration=850,sitHeight=253,sitCrop=66,seatHip=164,seatKnee=190,seatWidth=188;
function sitProgress(elapsed){
  const u=clamp((elapsed-sitStart)/sitDuration,0,1);
  if(u<.22)return .12*swingEase(u/.22);
  if(u<.84)return .12+.89*swingEase((u-.22)/.62);
  return 1+.01*(1-swingEase((u-.84)/.16));
}
function articulatedSit(c,frame,seat,tile,x,ground,scale,t){
  const stand=frame.base,bodyHeight=mix(frame.foot,sitHeight,t),shape=Math.min(1,t),cx=seatWidth/2;
  const top=ground-bodyHeight*scale,cut=sitCrop,hip=mix(180,seatHip,shape);
  const knee=mix(253,seatKnee,shape);
  // Leading with the shoulders and shifting weight before settling into the cushion.
  const lean=3.8*Math.sin(Math.PI*Math.min(1,shape/.86))* Math.max(0,1-shape*.52);
  const seatWeight=.9*swingEase(shape),headOffset=lean+seatWeight;
  const g=tile.getContext('2d');
  g.clearRect(0,0,tile.width,tile.height);
  const footOut=swingEase(clamp((shape-.038)/.51,0,1));
  const rows=(img,source,goal,left,isSeated)=>{
    for(let i=1;i<source.length;i++){
      const sy=source[i-1],dy=goal[i-1],sh=source[i]-sy,dh=goal[i]-dy;
      if(i===1){g.drawImage(img,0,sy,img.width,sh,left+headOffset,dy,img.width,dh);continue;}
      const center=Math.floor(img.width/2);
      const f=(isSeated?footOut-1:footOut)*20;
      const lower=i===3,N=lower?14:7;
      for(let j=0;j<N;j++){
        const phase=j/N,weight=lower?mix(.54,1,phase):phase*.54;
        const sx=(lower?0:headOffset*.45)*(1-phase);
        const shift=weight*f,v=dy+dh*phase,strip=sy+sh*phase;
        if(!lower)g.drawImage(img,0,strip,img.width,sh/N,left+sx-shift,v,img.width+shift*2,dh/N+.05);
        else{
          g.drawImage(img,0,strip,center,sh/N,left-shift,v,center,dh/N+.05);
          g.drawImage(img,center,strip,img.width-center,sh/N,left+center+shift,v,img.width-center,dh/N+.05);
        }
      }
    }
  };
  const goal=[cut,hip,knee,bodyHeight];
  const blend=swingEase(clamp((shape-.31)/.41,0,1)),left=cx-frame.anchor;
  if(blend<1){
    g.save();g.globalAlpha=1-blend;
    rows(stand,[cut,180,253,frame.foot],goal,left,false);g.restore();
  }
  if(blend>0){
    // Combine the two opaque interiors before compositing onto the room.
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=blend;
    rows(seat,[cut,seatHip,seatKnee,sitHeight],goal,0,true);g.restore();
  }
  c.drawImage(tile,x-cx*scale,top,tile.width*scale,tile.height*scale);
  c.drawImage(stand,0,0,stand.width,cut,x+(headOffset-frame.anchor)*scale,top,stand.width*scale,cut*scale);
}
// Match the bend and brace seen in the reference video. Each cell is a
// single registered body pose; the original head is never redrawn.
const descentAnchors=[[343.0,0.0],[342.486,-0.129],[341.035,-0.491],[338.784,-1.054],[335.871,-1.782],[332.431,-2.642],[328.603,-3.599],[324.522,-4.619],[320.327,-5.668],[316.153,-6.712],[312.138,-7.715],[308.419,-8.645],[305.133,-9.467],[302.417,-10.146],[300.407,-10.648],[299.241,-10.94],[298.919,-10.979],[297.697,-10.66],[295.194,-10.007],[291.654,-9.084],[287.323,-7.954],[282.444,-6.681],[277.262,-5.329],[272.021,-3.962],[266.966,-2.643],[262.341,-1.437],[258.391,-0.406],[255.36,0.384],[253.492,0.872],[252.776,1.0],[251.938,1.0],[252.044,1.0],[253.0,1.0]];
const plantedAnchors=[[299,-11.0],[299,-10.965],[298,-10.862],[297,-10.699],[296,-10.481],[294,-10.215],[292,-9.906],[289,-9.561],[287,-9.185],[284,-8.785],[281,-8.367],[278,-7.936],[276,-7.5],[273,-7.064],[270,-6.633],[267,-6.215],[264,-5.815],[262,-5.439],[259,-5.094],[257,-4.785],[255,-4.519],[254,-4.301],[253,-4.138],[252,-4.035],[252,-4.0]];
function originalHead(frame,makeCanvas,angleArt=null){
  const tile=makeCanvas(frame.base.width,75),g=tile.getContext('2d');
  if(angleArt){
    // Re-register the same approved turn drawing to the original head's
    // canvas. The seated neck, shoulders and shoes are separate layers.
    const k=frame.rawScale;
    g.drawImage(angleArt,(84-frame.srcX)*k,(12-frame.srcY)*k,190*k,114*k);
  }else g.drawImage(frame.base,0,0,frame.base.width,75,0,0,frame.base.width,75);
  const feather=g.createLinearGradient(0,65,0,74);
  feather.addColorStop(0,'transparent');feather.addColorStop(1,'black');
  g.globalCompositeOperation='destination-out';g.fillStyle=feather;g.fillRect(0,65,tile.width,10);
  return tile;
}
// Copy the shoes directly from the original front-facing art, unwarped.
function originalSneakers(frame,makeCanvas){
  const parts=[[22,42],[77,46]];
  return parts.map(([sx,w])=>{
    const img=makeCanvas(w,27),g=img.getContext('2d');
    g.drawImage(frame.base,sx,319,w,27,0,0,w,27);
    g.globalCompositeOperation='destination-out';
    const fade=g.createLinearGradient(0,0,0,6);
    fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,0,w,6);
    return {img,x:sx-frame.anchor};
  });
}
function drawSneakers(c,shoes,x,ground,scale,plant){
  if(!shoes)return;
  for(const [i,part] of shoes.entries()){
    const sx=part.x+(i===0?-5.3:1.2)*plant;
    c.drawImage(part.img,x+sx*scale,ground-(342.72-319)*scale,part.img.width*scale,part.img.height*scale);
  }
}
function videoDescent(c,frame,head,shoes,atlas,planted,x,ground,scale,progress){
  const lock=.43;
  let height,dx;
  if(planted&&progress>=lock){
    const i=Math.round(clamp((progress-lock)/(1-lock),0,1)*(plantedAnchors.length-1));
    [height,dx]=plantedAnchors[i];
    const top=ground-height*scale;
    const span=Math.max(0,height-66-17);
    c.drawImage(planted,188*(i%5),300*Math.floor(i/5)+66,188,span,
      x-94*scale,top+66*scale,188*scale,span*scale);
  }else{
    const i=Math.round((planted?clamp(progress/lock,0,1)*16:clamp(progress,0,1)*(descentAnchors.length-1)));
    [height,dx]=descentAnchors[i];
    const top=ground-height*scale;
    const span=Math.max(0,height-66-17);
    c.drawImage(atlas,188*(i%6),348*Math.floor(i/6)+66,188,span,
      x-94*scale,top+66*scale,188*scale,span*scale);
  }
  drawSneakers(c,shoes,x,ground,scale,swingEase(clamp(progress/.43,0,1)));
  c.drawImage(head,x+(dx-frame.anchor)*scale,ground-height*scale,head.width*scale,head.height*scale);
}
// The existing landing is unchanged. Ease the upper body into the backrest
// afterwards while retaining the exact pelvis, shoes and original face.
function restBack(c,frame,head,shoes,atlas,shoulder,x,ground,scale,progress){
  const i=Math.round(clamp(progress,0,1)*19),t=swingEase(i/19),top=ground-252*scale;
  const col=i%5,row=Math.floor(i/5),left=x-94*scale;
  const part=(a,sx,sy,w,h,dx,dy)=>c.drawImage(a,sx,sy,w,h,left+dx*scale,top+dy*scale,w*scale,h*scale);
  if(shoulder&&i>2){
    // Replace this rectangle, don't overlay it: the old silhouette is not drawn.
    part(atlas,188*col,252*row+66,30,44,0,66);
    part(atlas,188*col+88,252*row+66,100,44,88,66);
    part(atlas,188*col,252*row+110,188,125,0,110);
    part(shoulder,58*col,44*row,58,44,30,66);
  }else part(atlas,188*col,252*row+66,188,169,0,66);
  drawSneakers(c,shoes,x,ground,scale,1);
  c.save();
  c.translate(x+mix(-4,-12,t)*scale,top+(65+mix(0,5,t))*scale);
  c.rotate(-.075*t);
  c.drawImage(head,-frame.anchor*scale,-65*scale,head.width*scale,head.height*scale);
  c.restore();
}
// Timing follows the encrypted recording's media clock, not frame count.
const mouthTrack=[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[1,1],[2,1],[4,1],[4,1],[4,1],[4,1],[4,1],[5,1],[5,1],[5,1],[4,0],[3,0],[1,0],[0,0],[1,2],[1,2],[1,2],[1,2],[2,0],[4,0],[5,0],[4,1],[4,1],[4,1],[4,1],[2,1],[1,1],[0,1],[0,1],[0,2],[0,2],[0,2],[2,0],[4,0],[5,0],[5,0],[4,0],[2,0],[3,0],[3,0],[1,0],[1,0],[3,0],[4,0],[3,0],[3,0],[3,0],[1,0],[0,2],[0,2],[2,0],[2,0],[2,0],[2,0],[1,0],[2,0],[3,0],[2,0],[3,0],[3,0],[3,0],[3,0],[2,0],[1,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]];
const stopMouthTrack=[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[1,0],[2,0],[3,1],[2,1],[3,1],[5,1],[5,0],[5,0],[5,0],[5,0],[5,0],[5,0],[4,1],[3,1],[3,1],[3,1],[3,1],[3,1],[1,1],[0,0],[0,0],[5,2],[5,2],[5,2],[5,2],[5,2],[5,2],[5,2],[5,2],[4,2],[0,0],[0,0],[0,0]];
function speakingPose(t){
  if(t<.10||t>=3.10)return 0;
  if(t<.21||t>=2.99)return 1;
  if(t<.34||t>=2.89)return 2;
  return 3;
}
function speakingHead(base,makeCanvas,t,memo,track=mouthTrack){
  const [amount,shape]=track[Math.min(track.length-1,Math.max(0,Math.floor(t*30)))]??[0,0];
  if(!amount)return base;
  const k=amount*3+shape;
  if(memo.has(k))return memo.get(k);
  const tile=makeCanvas(base.width,base.height),g=tile.getContext('2d');
  g.drawImage(base,0,0);
  const w=shape===1?9.6:shape===2?8.0:11.0;
  const l=81.6-w/2,r=81.6+w/2,baseY=44.05,open=.48+amount*.55;
  // Only this small mouth shape moves. Keep the eyes, glasses, beard
  // and head angle exactly as in the approved right look.
  g.fillStyle='rgba(58,32,29,.78)';
  g.beginPath();g.moveTo(l,baseY-.15);
  g.quadraticCurveTo(81.5,baseY-1.3,r,baseY+.1);
  g.quadraticCurveTo(81.8,baseY+open*1.5,l,baseY-.15);g.fill();
  if(amount>=3&&shape!==2){
    g.strokeStyle='rgba(226,199,168,.57)';g.lineWidth=.57;
    g.beginPath();g.moveTo(l+2,baseY+.06);
    g.quadraticCurveTo(81.4,baseY+.6,r-2,baseY+.27);g.stroke();
  }
  memo.set(k,tile);return tile;
}
// Play the public streaming sources published in the Archive's official
// player. A single media element serves the voice and concert, so the
// original Speak gesture authorizes the continuous queue.
const concertTracks=[["Bertha","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t01.mp3"],["Playing In The Band","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t02.mp3"],["Loser","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t03.mp3"],["Mr. Charlie","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t04.mp3"],["El Paso","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t05.mp3"],["Cumberland Blues","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t06.mp3"],["Brokedown Palace","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t07.mp3"],["Me And Bobby McGee","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t08.mp3"],["Hard To Handle","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t09.mp3"],["Casey Jones","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d1t10.mp3"],["Saint Stephen","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t01.mp3"],["Truckin' ->","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t02.mp3"],["Drums ->","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t03.mp3"],["The Other One ->","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t04.mp3"],["Me And My Uncle ->","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t05.mp3"],["The Other One","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t06.mp3"],["Deal","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t07.mp3"],["Sugar Magnolia","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t08.mp3"],["Morning Dew","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d2t09.mp3"],["Turn On Your Lovelight","/download/gd1971-08-06.sbd.miller.96541.sbeok.flac16/gd71-08-06d3t01.mp3"]];
function concertPlayer(audio){
  if(!audio)return null;
  const lineURL=audio.src;
  let index=-1,generation=0,onChange=()=>{};
  const active=()=>index>=0;
  function close(){
    if(!active())return;
    generation++;index=-1;
    audio.pause();audio.src=lineURL;onChange();
  }
  function track(next){
    if(next>=concertTracks.length){close();return;}
    const token=++generation;
    index=next;
    audio.src=new URL(concertTracks[index][1],'https://archive.org').href;
    onChange();
    const failed=()=>{if(token===generation)close();};
    try{audio.play()?.catch(failed);}catch{failed();}
  }
  return {open(){track(0);},close,next(){if(active())track(index+1);},active,failedStream:close,onChange(fn){onChange=fn;}};
}
function scene(canvas,frames,makeCanvas,toolbar,headAngles=null,backdrop=null,walkButton=null,seat=null,descent=null,planted=null,settledAtlas=null,shoulder=null,line=null,speakButton=null,concert=null,stopAudio=null,stopButton=null,shoePalette=null){
  const c=canvas.getContext('2d'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,queued=0,w=0,h=0,base=1,view={zoom:1,x:0,y:0};
  let shoeColor='',variants=new Map(),dyedSneakers=null;
  const shoeFrame=i=>{
    if(!shoeColor)return frames[i];
    if(!variants.has(i))variants.set(i,dyeShoes(frames[i],shoeColor,makeCanvas));
    return variants.get(i);
  };
  const floor=makeCanvas(1,1),room=backdrop?makeCanvas(1,1):null,glance=occasionalGlance(performance.now());let floorInfo=null,floorKey='';
  const pointers=new Map(),anglePatches=isolateAngles(headAngles,makeCanvas),sitTile=seat?makeCanvas(seatWidth,348):null,headSprite=descent?originalHead(frames[0],makeCanvas):null,shoes=descent?originalSneakers(frames[0],makeCanvas):null;
  const seatedHeads=headSprite&&anglePatches?anglePatches.map(art=>originalHead(frames[0],makeCanvas,art)):null;
  let mode=null,initial=null,pinch=null,position=0,seated=false;
  let walkAt=Infinity;
  let speaking=false,stopping=false,stopReturnAt=-Infinity,stopRun=0;
  const mouths=new Map();
  const updateSpeech=()=>{
    if(walkButton)walkButton.hidden=!backdrop||seated;
    if(speakButton){
      speakButton.hidden=!seated||!line||!seatedHeads||!settledAtlas;
      speakButton.disabled=!seated||speaking||stopping||speakButton.hidden;
    }
    if(stopButton){
      stopButton.hidden=!stopping&&!concert?.active?.();
      stopButton.disabled=stopping;
    }
  };
  const finishLine=()=>{speaking=false;updateSpeech();if(!document.hidden)redraw(performance.now());};
  // The media element for the command is independent. Keep the concert
  // playing until the end of the line, then cancel the entire queue.
  function finishStop(returnToCenter){
    if(!stopping)return;
    stopping=false;stopRun++;
    if(returnToCenter)stopReturnAt=performance.now();
    stopAudio.pause();
    concert.close();
    updateSpeech();
    if(!document.hidden)redraw(performance.now());
  }
  concert?.onChange?.(updateSpeech);
  if(stopButton&&concert){
    stopAudio?.addEventListener('ended',()=>finishStop(true));
    stopAudio?.addEventListener('error',()=>finishStop(false));
    stopButton.addEventListener('click',()=>{
      if(stopping||!concert.active())return;
      if(!stopAudio||!seatedHeads||!settledAtlas){concert.close();return;}
      // Keep Stop available even if the viewer has been rotated manually.
      if(!seated){
        seated=true;position=approachDepth;angle=0;walkAt=Infinity;
        if(walkButton)walkButton.disabled=false;
      }
      stopping=true;stopReturnAt=-Infinity;
      const token=++stopRun;
      const failed=()=>{if(token===stopRun)finishStop(false);};
      updateSpeech();
      try{
        stopAudio.currentTime=0;
        stopAudio.play()?.catch(failed);
        redraw(performance.now());
      }catch{failed();}
    });
  }
  const stopLine=()=>{
    if(stopping)finishStop(false);
    stopReturnAt=-Infinity;
    if(!speaking)return;
    line.pause();speaking=false;updateSpeech();
  };
  if(line&&speakButton){
    line.addEventListener('ended',()=>{
      if(concert?.active?.()){concert.next();return;}
      const finished=speaking&&seated;
      finishLine();
      if(finished)concert?.open();
    });
    line.addEventListener('error',()=>{
      if(concert?.active?.())concert.failedStream();
      else finishLine();
    });
    speakButton.addEventListener('click',()=>{
      if(!seated||speaking||stopping||!seatedHeads||!settledAtlas)return;
      try{
        concert?.close();stopReturnAt=-Infinity;
        line.currentTime=0;speaking=true;updateSpeech();
        line.play()?.catch(finishLine);
        redraw(performance.now());
      }catch{finishLine();}
    });
  }
  updateSpeech();

  const cancelWalk=(now)=>{
    stopLine();
    if(seated)seated=false;
    updateSpeech();
    if(walkAt===Infinity)return;
    const action=couchApproach(now-walkAt);
    if(action){angle=action.angle;position=action.depth;}
    walkAt=Infinity;
    if(walkButton)walkButton.disabled=false;
  };
  if(walkButton){
    if(!seat)walkButton.textContent="Walk to the couch";
    walkButton.addEventListener('click',()=>{
      if(!backdrop)return;
      const now=performance.now();
      concert?.close();stopLine();position=0;angle=0;seated=false;
      if(quiet.matches){position=approachDepth;seated=!!seat;walkAt=Infinity;}
      else {walkAt=now+280;walkButton.disabled=true;}
      updateSpeech();redraw(now);
    });
  }
  const smaller=toolbar?.querySelector('[data-zoom="out"]'),larger=toolbar?.querySelector('[data-zoom="in"]');
  const reset=toolbar?.querySelector('[data-zoom="reset"]');
  function redraw(now){
    c.fillStyle=cream;c.fillRect(0,0,w,h);
    if(walkAt!==Infinity&&now>=walkAt+(seat?sitStart+sitDuration+(settledAtlas?settleDuration:0):approachEnd)){
      walkAt=Infinity;position=approachDepth;angle=0;seated=!!seat;
      if(walkButton)walkButton.disabled=false;
      updateSpeech();
    }
    const returning=now-stopReturnAt;
    const canLook=!speaking&&!stopping&&returning>=270&&!quiet.matches&&!pointers.size&&seated&&settledAtlas&&seatedHeads;
    const seatedCue=walkButton?glance(now,canLook):0;
    const headIndex=seatedCue<0?seatedCue+3:seatedCue+2;
    const sitT=seated?1:seat&&walkAt!==Infinity?sitProgress(now-walkAt):0;
    const videoT=seated?1:clamp((now-walkAt-sitStart)/sitDuration,0,1);
    const settleT=seated?1:clamp((now-walkAt-sitStart-sitDuration)/settleDuration,0,1);
    const action=walkAt!==Infinity?couchApproach(now-walkAt):null;
    const depth=action?.depth??position,heading=whichView(action?.angle??angle);
    const frame=shoeFrame(heading),image=action?.step!=null?rearFootfall(frame,action,makeCanvas):
      quiet.matches?frame.base:poseOf(frame,now/2550,makeCanvas);
    const size=base*view.zoom,scale=size*(1-depth*.48)/frame.foot;
    const x=w/2+view.x,y=(h+size)*.5+view.y;
    const key=[w,h,x,y,size].join('/');
    if(key!==floorKey){
      floorInfo=renderFloor(floor,w,h,y,x,size);
      if(room)paintCouch(room,backdrop,w,h,x,y,size);
      floorKey=key;
    }
    if(floorInfo)c.drawImage(floor,0,floorInfo.start,w,floorInfo.height);
    if(room)c.drawImage(room,0,0,w,h);
    const bob=action?.step!=null?Math.sin(action.phase*2*Math.PI)*size*.0035:0;
    const actorY=y-size*depth+bob;
    function shadow(sx,sy,sw,sh,alpha){
      c.save();c.translate(sx,sy-1);c.scale(sw,sh);
      const shade=c.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'rgba(22,16,12,'+alpha+')');shade.addColorStop(1,'rgba(22,16,12,0)');
      c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
    }
    if(action?.step!=null){
      const spread=frame.base.width*scale*.192;
      for(let side=0;side<2;side++){
        const foot=side?action.right:action.left,swing=side===action.step;
        shadow(x+(side?spread:-spread),y-foot*size,Math.max(3,size*.038),Math.max(2,size*.011),swing?.34:.63);
      }
    }else if(sitT<=0)shadow(x,actorY,Math.max(3,image.width*scale*.39),Math.max(2,size*.018),.57);
    if(sitT>0){
      const activeShoes=shoeColor&&shoes?(dyedSneakers??=originalSneakers(shoeFrame(0),makeCanvas)):shoes;
      const spread=swingEase(clamp((sitT-.038)/.51,0,1));
      const ls=planted?33:mix(29,49,spread),rs=planted?34:mix(30,49,spread);
      shadow(x-ls*scale,actorY-2*scale,Math.max(3,20*scale),Math.max(2,4*scale),.61);
      shadow(x+rs*scale,actorY,Math.max(3,20*scale),Math.max(2,4*scale),.63);
      shadow(x,actorY-size*.205,Math.max(3,size*.122),Math.max(2,size*.022),.67*swingEase(clamp((sitT-.36)/.64,0,1)));
      if(settledAtlas&&headSprite&&settleT>0){
        const touch=swingEase(clamp((settleT-.45)/.55,0,1));
        if(touch>0)shadow(x-72*scale,actorY-83*scale,15*scale,3*scale,.39*touch);
        let face=seatedCue?seatedHeads[headIndex]:headSprite;
        if(speaking&&!quiet.matches){
          const t=line.currentTime,pose=speakingPose(t);
          if(pose===3)face=speakingHead(seatedHeads[5],makeCanvas,t,mouths);
          else if(pose)face=seatedHeads[pose+2];
        }else if(!quiet.matches&&(stopping||returning<270)){
          if(stopping){
            const t=stopAudio.currentTime;
            if(t>=.34)face=speakingHead(seatedHeads[5],makeCanvas,t,mouths,stopMouthTrack);
            else if(t>=.10)face=seatedHeads[t>=.21?4:3];
          }else{
            face=seatedHeads[returning<66?5:returning<165?4:3];
          }
        }
        restBack(c,frames[0],face,activeShoes,settledAtlas,shoulder,x,actorY,scale,settleT);
      }
      else if(descent)videoDescent(c,frames[0],headSprite,activeShoes,descent,planted,x,actorY,scale,videoT);
      else articulatedSit(c,shoeFrame(0),seat,sitTile,x,actorY,scale,sitT);
      return;
    }
    const cue=!walkButton&&anglePatches&&!quiet.matches?glance(now,heading===0&&walkAt===Infinity&&!pointers.size):0;
    const left=x-frame.anchor*scale,top=actorY-frame.foot*scale;
    if(cue){
      const index=cue<0?cue+3:cue+2,rawToScreen=frame.rawScale*scale;
      const cut=Math.min(image.height,Math.max(0,(126-frame.srcY)*frame.rawScale));
      c.drawImage(anglePatches[index],
        left+(84-frame.srcX)*rawToScreen,top+(12-frame.srcY)*rawToScreen,190*rawToScreen,114*rawToScreen);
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
  const spin=steps=>{const now=performance.now();cancelWalk(now);angle=wrap(angle+steps,angles);redraw(now);};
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
    else if(e.key==='Home'){const now=performance.now();cancelWalk(now);angle=0;redraw(now);}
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
  const setIdle=()=>{cancelAnimationFrame(queued);queued=0;if(quiet.matches)cancelWalk(performance.now());if(!document.hidden&&!quiet.matches)queued=requestAnimationFrame(animate);else if(!document.hidden)redraw(performance.now());};
  document.addEventListener('visibilitychange',setIdle);quiet.addEventListener?.('change',setIdle);
  resize();setIdle();
  bindShoePalette(shoePalette,hex=>{
    if(hex&&!/^[a-f0-9]{6}$/i.test(hex))return;
    shoeColor=hex;variants=new Map();dyedSneakers=null;
    redraw(performance.now());
  });
}
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function decodeKey(value){
  if(!/^[A-Za-z0-9_-]{43}$/.test(value))throw Error('Invalid access code.');
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
}
async function openSprite(value,line,stopAudio){
  const bytes=decodeKey(value),key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  async function unpack(path){
    const res=await fetch(path,{referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('Asset unavailable.');
    const packed=new Uint8Array(await res.arrayBuffer());
    return crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(0,12)},key,packed.slice(12));
  }
  async function imageAt(path){
    const data=await unpack(path);
    const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
    try {const img=new Image();img.src=url;await img.decode();return img;}
    finally {URL.revokeObjectURL(url);}
  }
  const [sprite,headAngles,backdrop,seat,descent,planted,settledAtlas,shoulder,lineData,stopData]=await Promise.all([imageAt('./turn-subtle.enc'),imageAt('./head-angles.enc').catch(()=>null),imageAt('./couch-wall.enc').catch(()=>null),imageAt('./couch-legged.enc').catch(()=>null),imageAt('./couch-descent.enc').catch(()=>null),imageAt('./couch-plant.enc').catch(()=>null),imageAt('./couch-clean.enc').catch(()=>null),imageAt('./couch-shoulder.enc').catch(()=>null),line?unpack('./couch-line.enc').catch(()=>null):null,stopAudio?unpack('./couch-stop.enc').catch(()=>null):null]);
  if(line&&lineData){
    line.src=URL.createObjectURL(new Blob([lineData],{type:'audio/mpeg'}));
  }
  if(stopAudio&&stopData)stopAudio.src=URL.createObjectURL(new Blob([stopData],{type:'audio/mpeg'}));
  return {frames:artFrames(sprite,makeCanvas),backdrop,line:lineData?line:null,stopAudio:stopData?stopAudio:null,shoulder:shoulder?.width===290&&shoulder?.height===176?shoulder:null,settledAtlas:settledAtlas?.width===940&&settledAtlas?.height===1008?settledAtlas:null,planted:planted?.width===940&&planted?.height===1500?planted:null,descent:descent?.width===1128&&descent?.height===2088?descent:null,seat:seat?.width===seatWidth&&seat?.height===sitHeight+1?seat:null,headAngles:headAngles?.width===570&&headAngles?.height===228?headAngles:null};
}
async function start(){
  const canvas=document.querySelector('canvas'),form=document.querySelector('form'),input=form.querySelector('input'),status=form.querySelector('[role=status]');
  const button=form.querySelector('button'),toolbar=document.querySelector('.viewZoom'),walkButton=document.querySelector('[data-walk]'),audio=document.querySelector('[data-line]'),speakButton=document.querySelector('[data-speak]'),stopButton=document.querySelector('[data-stop]'),stopMedia=document.querySelector('[data-stop-line]'),shoePalette=document.querySelector('[data-shoe-palette]');let opening=false;
  async function unlock(key){
    if(opening)return;opening=true;button.disabled=true;status.textContent='';
    try{const {frames,headAngles,backdrop,seat,descent,planted,settledAtlas,shoulder,line,stopAudio}=await openSprite(key.trim(),audio,stopMedia);input.value='';form.hidden=true;canvas.hidden=false;if(toolbar)toolbar.hidden=false;const concert=concertPlayer(line);scene(canvas,frames,makeCanvas,toolbar,headAngles,backdrop,walkButton,seat,descent,planted,settledAtlas,shoulder,line,speakButton,concert,stopAudio,stopButton,shoePalette);}
    catch{form.hidden=false;status.textContent='Could not open the viewer. Use the access code from your private link.';}
    finally{opening=false;button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();unlock(input.value);});
  const key=location.hash.slice(1);
  if(key)await unlock(key);else form.hidden=false;
}
if(typeof document!=='undefined')start();
