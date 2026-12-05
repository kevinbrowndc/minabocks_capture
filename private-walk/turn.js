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
function bindShirtPalette(palette,onOutfit){
  if(!palette)return;
  const toggle=palette.querySelector('[data-shirt-toggle]'),panel=palette.querySelector('[data-shirt-panel]');
  const custom=palette.querySelector('input[type=color]'),colors=[...palette.querySelectorAll('[data-shirt-color]')];
  const patterns=[...palette.querySelectorAll('[data-shirt-pattern]')],status=palette.querySelector('[data-shirt-status]');
  let color='',pattern='plaid',choice=null,colorName='Original';
  const setOpen=(open,restore=true)=>{
    if(open)palette.dispatchEvent(new CustomEvent('wardrobe-open',{bubbles:true}));
    panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open)(choice??colors[0]).focus({preventScroll:true});
    else if(restore)toggle.focus({preventScroll:true});
  };
  const set=()=>{
    colors.forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));
    patterns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shirtPattern===pattern)));
    panel.style.setProperty('--fabric','#'+(color||'91634c'));
    status.textContent=colorName+', '+pattern+'.';
    onOutfit(color||pattern!=='plaid'?{color:color||'91634c',pattern}:null);
  };
  toggle.addEventListener('click',()=>setOpen(panel.hidden));
  palette.querySelector('[data-shirt-close]').addEventListener('click',()=>setOpen(false));
  for(const b of colors)b.addEventListener('click',()=>{color=b.dataset.shirtColor;choice=b;colorName=b.textContent.trim();set();});
  for(const b of patterns)b.addEventListener('click',()=>{pattern=b.dataset.shirtPattern;set();});
  custom.addEventListener('input',()=>{color=custom.value.slice(1);choice=null;colorName='Custom color';set();});
  palette.querySelector('[data-shirt-reset]').addEventListener('click',()=>{color='';pattern='plaid';choice=colors[0];colorName='Original';set();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false);}});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!palette.contains(e.target))setOpen(false,false);});
  document.addEventListener('wardrobe-open',e=>{if(!panel.hidden&&e.target!==palette)setOpen(false,false);});
  choice=colors[0];palette.hidden=false;
}
function bindShoePalette(palette,onColor){
  if(!palette)return;
  const toggle=palette.querySelector('[data-shoe-toggle]'),panel=palette.querySelector('[data-shoe-panel]');
  const close=palette.querySelector('[data-shoe-close]'),custom=palette.querySelector('input[type=color]');
  const choices=Array.from(palette.querySelectorAll('[data-shoe-color]')),status=palette.querySelector('[data-shoe-status]');
  const setOpen=(open,restore=true)=>{
    if(open)palette.dispatchEvent(new CustomEvent('wardrobe-open',{bubbles:true}));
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
  document.addEventListener('wardrobe-open',e=>{if(!panel.hidden&&e.target!==palette)setOpen(false,false);});
  palette.hidden=false;
}
// Shirt panels traced in sprite coordinates. Each seated atlas follows the
// shoulders, cuffs and hem separately, leaving head, hands and jeans alone.
const standingShirts=[
 [[8,138],[9,106],[21,77],[35,63],[51,62],[58,60],[63,72],[71,75],[78,63],[96,59],[110,69],[129,106],[132,133],[114,138],[106,132],[107,172],[100,179],[79,182],[48,179],[35,174],[33,133],[26,138]],
 [[8,140],[9,102],[17,81],[32,66],[47,59],[55,60],[60,69],[67,73],[71,62],[88,65],[104,82],[114,110],[115,134],[100,138],[102,173],[96,179],[73,181],[48,178],[36,173],[30,145],[26,135]],
 [[10,167],[10,115],[12,88],[18,68],[28,57],[42,55],[52,59],[58,76],[66,87],[75,113],[77,176],[68,179],[52,170],[45,157],[35,154],[32,132],[21,131],[19,150],[22,173],[11,175]],
 [[8,132],[10,107],[23,77],[39,58],[69,55],[88,62],[98,85],[104,105],[105,130],[91,139],[84,134],[91,173],[67,179],[31,181],[15,175],[15,137]],
 [[9,139],[10,117],[18,91],[28,71],[44,60],[60,58],[81,57],[104,64],[124,87],[132,118],[131,142],[116,144],[108,139],[108,172],[103,177],[83,181],[59,181],[34,176],[30,145],[27,138]],
 [[16,134],[20,106],[31,84],[42,65],[55,57],[79,56],[96,63],[110,83],[117,113],[116,140],[103,147],[99,139],[100,173],[87,179],[58,179],[36,173],[30,145],[28,134]],
 [[10,180],[10,124],[14,102],[22,84],[23,69],[33,60],[47,59],[62,57],[69,61],[76,80],[77,114],[77,177],[71,179],[53,170],[50,137],[40,132],[35,145],[34,172]],
 [[14,137],[16,109],[25,89],[32,71],[44,63],[52,63],[57,70],[62,73],[68,64],[85,60],[101,67],[113,83],[119,111],[117,138],[105,147],[93,142],[93,168],[87,179],[64,179],[42,175],[29,167],[29,145],[26,134]]
];
const shirtSeatedGeometry=[
 // cuff-lefts, the curved hem, cuff-rights; each shape has matching points.
 [[36,134],[39,108],[50,79],[58,67],[76,62],[89,69],[99,69],[113,62],[134,67],[144,93],[153,119],[156,134],[141,141],[135,133],[133,171],[124,177],[96,180],[67,177],[57,172],[58,135],[50,140]],
 [[45,126],[43,106],[46,81],[55,66],[68,61],[77,66],[88,75],[101,62],[130,63],[149,77],[160,96],[168,113],[149,124],[136,120],[134,150],[120,154],[90,165],[79,157],[64,160],[63,120],[56,127]],
 [[49,122],[47,102],[49,81],[56,65],[71,61],[80,68],[87,77],[99,62],[128,61],[148,75],[160,92],[168,109],[153,119],[136,118],[137,145],[118,149],[90,157],[81,156],[66,156],[66,116],[58,123]],
 [[35,137],[37,115],[38,88],[38,65],[57,61],[69,66],[79,76],[96,61],[120,61],[140,71],[152,97],[164,132],[152,142],[138,138],[128,153],[108,164],[91,149],[78,154],[62,158],[57,137],[53,143]]
];
function shirtMix(a,b,t){
  return a.map(([x,y],i)=>[mix(x,b[i][0],t),mix(y,b[i][1],t)]);
}
function seatedShirtShape(kind,index){
  const [standing,leaning,landing,rest]=shirtSeatedGeometry;
  if(kind==='descent')return shirtMix(standing,leaning,swingEase(clamp((index-3)/13,0,1)));
  if(kind==='plant')return shirtMix(leaning,landing,swingEase(index/24));
  return shirtMix(landing,rest,swingEase(index/19));
}
function recolorShirt(tile,makeCanvas,shape,outfit,xOffset=0,yOffset=0,faceView=true,fit=null){
  const w=tile.width,h=tile.height,ctx=tile.getContext('2d',{willReadFrequently:true});
  const data=ctx.getImageData(0,0,w,h),d=data.data;
  const mask=makeCanvas(w,h),m=mask.getContext('2d',{willReadFrequently:true});
  m.beginPath();shape.forEach(([x,y],i)=>i?m.lineTo(x-xOffset,y-yOffset):m.moveTo(x-xOffset,y-yOffset));m.closePath();m.fill();
  const weights=m.getImageData(0,0,w,h).data, sums=new Uint32Array((w+1)*(h+1)),counts=new Uint32Array(sums.length);
  const lumas=new Uint8Array(w*h),blend=new Uint8Array(w*h), stride=w+1;
  const collarX=fit?.center??shape[6][0],collarY=fit?.collarY??shape[6][1];
  const center=faceView?collarX:(Math.min(...shape.map(a=>a[0]))+Math.max(...shape.map(a=>a[0])))/2;
  const tail=fit?.tail??Math.max(...shape.map(a=>a[1]));
  const minX=Math.min(...shape.map(a=>a[0])),maxX=Math.max(...shape.map(a=>a[0]));
  for(let y=0;y<h;y++){
    let run=0,count=0;
    for(let x=0;x<w;x++){
      const i=y*w+x,p=i*4,r=d[p],g=d[p+1],b=d[p+2];
      let a=weights[p+3],X=x+xOffset,Y=y+yOffset;
      const l=lumas[i]=Math.round(r*.30+g*.56+b*.14);
      if(a&&d[p+3]>9){
        let protect;
        if(fit?.collar){
          // Beneath the face is a narrow strip of the original
          // collar. Respect both the skin and the olive undershirt.
          const inOpening=X>49&&X<88;
          const skin=inOpening?clamp((r-110)/31,0,1)*clamp((r-g-19)/15,0,1):0;
          const tee=inOpening&&Y>60?clamp((16-(r-g))/12,0,1)*clamp((g-b-6)/13,0,1):0;
          protect=Math.max(skin,tee);
        }else{
          const edge=Math.abs(X-center);
          const nearCuff=fit?.seated?
            Y>111&&(X<shape[20][0]+8||X>shape[12][0]-13||
              (Y>shape[12][1]&&X>shape[14][0]-13)):
            Y>111&&(faceView?edge>(Y<126?34:27):Math.min(X-minX,maxX-X)<(maxX-minX)*.22);
          const skin=nearCuff?clamp((r-153)/21,0,1)*clamp((r-g-22)/12,0,1):0;
          const neck=faceView&&Y<=collarY+4&&Math.abs(X-collarX)<15?clamp((14-(r-g))/9,0,1):0;
          const denim=Y>tail-17?clamp((4-(r-g))/8,0,1)*clamp((6-(r-b))/12,0,1):0;
          const olive=faceView&&Y>tail-25&&Math.abs(X-center)<17?clamp((8-(r-g))/8,0,1)*clamp((g-b-8)/15,0,1):0;
          protect=Math.max(skin,neck,denim,olive);
        }
        a=Math.round(a*(1-protect));
        blend[i]=a;
        if(a>145){run+=l;count++;}
      }
      const j=(y+1)*stride+x+1;sums[j]=sums[j-stride]+run;counts[j]=counts[j-stride]+count;
    }
  }
  const color=outfit.color.match(/.{2}/g).map(x=>parseInt(x,16));
  const mean=.30*color[0]+.56*color[1]+.14*color[2],pattern=outfit.pattern;
  const peak=Math.max(...color),intensity=clamp((peak-Math.min(...color)-148)/95,0,1);
  const roof=mix(232,206,intensity),scale=peak>roof?roof/peak:1;
  const weaveLift=20*intensity;
  const integral=(a,x0,y0,x1,y1)=>a[y1*stride+x1]-a[y1*stride+x0]-a[y0*stride+x1]+a[y0*stride+x0];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,a=blend[i]/255;if(!a)continue;
    const p=i*4,X=x+xOffset,Y=y+yOffset,l=lumas[i];
    let L=l,shift=0;
    if(pattern!=='plaid'){
      const left=Math.max(0,x-5),up=Math.max(0,y-5),right=Math.min(w,x+6),down=Math.min(h,y+6);
      const n=integral(counts,left,up,right,down),s=integral(sums,left,up,right,down);
      L=n?mix(s/n,l,.15):l;
      const u=X-center+.042*(Y-collarY)+1.65*Math.sin((Y-collarY)/15);
      const v=(Y-collarY)*100/Math.max(60,tail-collarY)+2.1*Math.cos((X-center)/21);
      const stripe=t=>clamp((2.6-Math.abs(wrap(t,13)-6.5))/1.3,0,1);
      if(pattern==='stripes')shift=36*stripe(u)-5;
      if(pattern==='checks')shift=19*stripe(u)+22*stripe(v)-12;
    }
    const brightness=clamp((L-48)/68,.04,1.5),light=(brightness-.66)*(mean*.64+35)+shift;
    const strength=pattern==='plaid'?.92:.985;
    for(let k=0;k<3;k++)d[p+k]=mix(d[p+k],clamp(color[k]*scale+light+(1-color[k]/255)*weaveLift,0,248),a*strength);
  }
  ctx.putImageData(data,0,0);return tile;
}
const collarFabric=[[17,76],[24,66],[40,60],[47,57],[53,53],[58,52],[60,60],
  [67,65],[72,65],[78,61],[80,54],[84,53],[90,58],[102,63],[116,68],[124,76]];
function shadeSeatedCollar(dye,head){
  if(!dye||!head)return head;
  if(dye.collars.has(head))return dye.collars.get(head);
  const tile=dye.makeCanvas(head.width,head.height);
  tile.getContext('2d',{willReadFrequently:true}).drawImage(head,0,0);
  recolorShirt(tile,dye.makeCanvas,collarFabric,dye.outfit,0,0,true,{center:70,collarY:62,tail:162,collar:true});
  dye.collars.set(head,tile);
  return tile;
}
function shirtFrame(frame,outfit,makeCanvas){
  if(!outfit||frame.viewIndex==null)return frame;
  const tile=makeCanvas(frame.base.width,frame.base.height);
  tile.getContext('2d',{willReadFrequently:true}).drawImage(frame.base,0,0);
  const view=frame.viewIndex,polygon=standingShirts[view];
  recolorShirt(tile,makeCanvas,polygon,outfit,0,0,[0,1,7].includes(view));
  return {...frame,base:tile,pixels:tile.getContext('2d').getImageData(0,0,tile.width,tile.height),sprites:new Map(),walk:new Map()};
}
function shirtTile(atlas,kind,index,dye,shoulder=null){
  if(!dye)return null;
  const key=kind+':'+index;
  if(dye.cache.has(key))return dye.cache.get(key);
  const height={descent:348,plant:300,clean:252}[kind];
  const width=188,columns=kind==='descent'?6:5,h=Math.min(164,height-66);
  const x=(index%columns)*width,y=Math.floor(index/columns)*height+66;
  const tile=dye.makeCanvas(width,h),g=tile.getContext('2d',{willReadFrequently:true});
  g.drawImage(atlas,x,y,width,h,0,0,width,h);
  if(shoulder&&index>2){
    g.clearRect(30,0,58,44);
    g.drawImage(shoulder,58*(index%columns),44*Math.floor(index/columns),58,44,30,0,58,44);
  }
  recolorShirt(tile,dye.makeCanvas,seatedShirtShape(kind,index),dye.outfit,0,66,true,{seated:true});
  dye.cache.set(key,tile);
  return tile;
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
// Articulated walk: the hip stays attached, the knee flexes, and the
// shoe follows a separate path without rotating the entire leg or torso.
function walkingFootfall(frame,action,makeCanvas){
  if(action.step==null)return frame.base;
  const key=(action.forward?38:0)+action.step*19+Math.round(action.phase*18);
  const cache=frame.walk??=new Map();
  if(cache.has(key))return cache.get(key);
  const w=frame.base.width,h=frame.base.height;
  const out=makeCanvas(w,h+45),c=out.getContext('2d');
  const pix=c.createImageData(w,h+45),src=frame.pixels.data,d=pix.data;
  const sole=frame.foot, hip=action.forward?sole*.56:193, knee=action.forward?sole*.744:256, ankle=action.forward?sole*.932:320;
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
const riseDuration=1550,returnPause=180,returnStepDuration=690;
function returnApproach(elapsed,riseEnd){
  const ms=elapsed-riseEnd-returnPause;
  if(ms<0)return {angle:0,depth:approachDepth};
  if(ms>=2*returnStepDuration)return {angle:0,depth:0};
  const step=ms<returnStepDuration?0:1;
  const phase=Math.round(clamp(ms/returnStepDuration-step,0,1)*18)/18;
  const z=(1-swingEase(phase))*approachDepth;
  const lift=Math.sin(phase*Math.PI)**1.25*.025;
  const left=step===0?z:0,right=step===0?approachDepth:z;
  return {angle:0,depth:(left+right)/2,left,right,lift,step,phase,forward:true};
}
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
function videoDescent(c,frame,head,shoes,atlas,planted,x,ground,scale,progress,dye=null){
  const lock=.43;
  let height,dx;
  if(planted&&progress>=lock){
    const i=Math.round(clamp((progress-lock)/(1-lock),0,1)*(plantedAnchors.length-1));
    [height,dx]=plantedAnchors[i];
    const top=ground-height*scale;
    const span=Math.max(0,height-66-17);
    const sx=188*(i%5),sy=300*Math.floor(i/5)+66;
    const fabric=shirtTile(planted,'plant',i,dye),tall=Math.min(span,fabric?.height??0);
    if(tall)c.drawImage(fabric,0,0,188,tall,x-94*scale,top+66*scale,188*scale,tall*scale);
    if(span>tall)c.drawImage(planted,sx,sy+tall,188,span-tall,x-94*scale,top+(66+tall)*scale,188*scale,(span-tall)*scale);
  }else{
    const i=Math.round((planted?clamp(progress/lock,0,1)*16:clamp(progress,0,1)*(descentAnchors.length-1)));
    [height,dx]=descentAnchors[i];
    const top=ground-height*scale;
    const span=Math.max(0,height-66-17);
    const sx=188*(i%6),sy=348*Math.floor(i/6)+66;
    const fabric=shirtTile(atlas,'descent',i,dye),tall=Math.min(span,fabric?.height??0);
    if(tall)c.drawImage(fabric,0,0,188,tall,x-94*scale,top+66*scale,188*scale,tall*scale);
    if(span>tall)c.drawImage(atlas,sx,sy+tall,188,span-tall,x-94*scale,top+(66+tall)*scale,188*scale,(span-tall)*scale);
  }
  drawSneakers(c,shoes,x,ground,scale,swingEase(clamp(progress/.43,0,1)));
  c.drawImage(head,x+(dx-frame.anchor)*scale,ground-height*scale,head.width*scale,head.height*scale);
}
// The existing landing is unchanged. Ease the upper body into the backrest
// afterwards while retaining the exact pelvis, shoes and original face.
function restBack(c,frame,head,shoes,atlas,shoulder,x,ground,scale,progress,dye=null){
  const i=Math.round(clamp(progress,0,1)*19),t=swingEase(i/19),top=ground-252*scale;
  const col=i%5,row=Math.floor(i/5),left=x-94*scale;
  const fabric=shirtTile(atlas,'clean',i,dye,shoulder);
  const part=(a,sx,sy,w,h,dx,dy)=>{
    if(fabric&&a===atlas){
      const from=sy-(252*row+66),tall=Math.min(h,Math.max(0,fabric.height-from));
      if(tall)c.drawImage(fabric,sx-188*col,from,w,tall,left+dx*scale,top+dy*scale,w*scale,tall*scale);
      if(h>tall)c.drawImage(a,sx,sy+tall,w,h-tall,left+dx*scale,top+(dy+tall)*scale,w*scale,(h-tall)*scale);
    }else if(fabric&&a===shoulder)c.drawImage(fabric,30,0,w,h,left+dx*scale,top+dy*scale,w*scale,h*scale);
    else c.drawImage(a,sx,sy,w,h,left+dx*scale,top+dy*scale,w*scale,h*scale);
  };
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
function scene(canvas,frames,makeCanvas,toolbar,headAngles=null,backdrop=null,walkButton=null,seat=null,descent=null,planted=null,settledAtlas=null,shoulder=null,line=null,speakButton=null,concert=null,stopAudio=null,stopButton=null,shoePalette=null,shirtPalette=null,standButton=null,photo=null,viewSwitch=null,doorArt=null){
  const c=canvas.getContext('2d'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,queued=0,w=0,h=0,base=1,view={zoom:1,x:0,y:0};
  let eyes=false, avatarView=null, eyeView={zoom:1,x:0,y:0}, eyePaintKey='';
  const avatarCamera=viewSwitch?.querySelector('[data-camera="avatar"]'),eyesCamera=viewSwitch?.querySelector('[data-camera="eyes"]');
  const originalLabel=canvas.getAttribute('aria-label');
  const doorWalk=document.querySelector('[data-door-walk]'),doorOpen=document.querySelector('[data-door-open]'),
    doorBack=document.querySelector('[data-door-back]'),doorStatus=document.querySelector('[data-door-status]');
  const doorWalkMs=2550,doorSwingMs=735;
  let doorway=null,doorStarted=0,doorSwingAt=0,doorWasSeated=false,doorOpenGoal=false;
  const headToDoor=()=>doorway==='walking'||doorway==='arrived';
  const announceDoor=message=>{if(doorStatus)doorStatus.textContent=message;};
  function arriveAtDoor(){
    doorway='arrived';doorSwingAt=-Infinity;updateSpeech();
    announceDoor('At the front door. Open Door is available.');
    if(document.activeElement===doorBack||document.activeElement===document.body)doorOpen?.focus({preventScroll:true});
  }
  function leaveDoor(){
    if(!doorway)return;
    doorway=null;doorOpenGoal=false;standAt=Infinity;walkAt=Infinity;
    seated=doorWasSeated;position=seated?approachDepth:0;angle=0;
    if(walkButton)walkButton.disabled=false;
    eyePaintKey='';updateSpeech();redraw(performance.now());
    announceDoor('Back in the room.');doorWalk?.focus({preventScroll:true});
  }
  doorWalk?.addEventListener('click',()=>{
    if(!doorArt||doorway||walkAt!==Infinity||standAt!==Infinity)return;
    const now=performance.now();
    doorWasSeated=seated;doorOpenGoal=false;doorSwingAt=now;
    pointers.clear();pinch=null;initial=null;mode=null;
    doorway=seated&&!quiet.matches?'rising':'walking';
    doorStarted=now;seated=false;
    if(doorway==='rising'){standAt=now;position=approachDepth;}
    updateSpeech();announceDoor('Walking to the front door.');
    doorBack?.focus({preventScroll:true});
    if(quiet.matches)arriveAtDoor();
    redraw(now);
  });
  doorOpen?.addEventListener('click',()=>{
    if(doorway!=='arrived'||(!quiet.matches&&performance.now()-doorSwingAt<doorSwingMs))return;
    doorOpenGoal=!doorOpenGoal;doorSwingAt=performance.now();
    updateSpeech();
    announceDoor(doorOpenGoal?'The door is open. Look out onto the path and lawn.':'The front door is closed.');
    redraw(doorSwingAt);
  });
  doorBack?.addEventListener('click',leaveDoor);

  let shoeColor='',variants=new Map(),dyedSneakers=null,dye=null;
  const shoeFrame=i=>{
    if(!shoeColor&&!dye)return frames[i];
    if(!variants.has(i))variants.set(i,shirtFrame(dyeShoes(frames[i],shoeColor,makeCanvas),dye?.outfit,makeCanvas));
    return variants.get(i);
  };
  const floor=makeCanvas(1,1),room=backdrop?makeCanvas(1,1):null,glance=occasionalGlance(performance.now());let floorInfo=null,floorKey='';
  const pointers=new Map(),anglePatches=isolateAngles(headAngles,makeCanvas),sitTile=seat?makeCanvas(seatWidth,348):null,headSprite=descent?originalHead(frames[0],makeCanvas):null,shoes=descent?originalSneakers(frames[0],makeCanvas):null;
  const seatedHeads=headSprite&&anglePatches?anglePatches.map(art=>originalHead(frames[0],makeCanvas,art)):null;
  let mode=null,initial=null,pinch=null,position=0,seated=false;
  let walkAt=Infinity,standAt=Infinity,focusWalkOnReturn=false;
  const unwindDuration=settledAtlas?650:0, riseEnd=unwindDuration+riseDuration;
  function finishReturn(){
    standAt=Infinity;position=0;angle=0;seated=false;
    updateSpeech();
    if(focusWalkOnReturn&&(document.activeElement===standButton||document.activeElement===document.body))walkButton?.focus({preventScroll:true});
    focusWalkOnReturn=false;
  }
  let speaking=false,stopping=false,stopReturnAt=-Infinity,stopRun=0;
  const mouths=new Map();
  const fromCouch=()=>seated||standAt!==Infinity;
  const eyesLabel=()=>`His view ${fromCouch()?'from the couch':'while standing'}: TV and cabinet to the left, open doorway to the right. Use plus and minus to zoom.`;
  const updateSpeech=()=>{
    if(viewSwitch)viewSwitch.hidden=!photo;
    if(headToDoor())document.body.dataset.doorShot=doorway;
    else delete document.body.dataset.doorShot;
    if(doorWalk){doorWalk.hidden=!doorArt||!!doorway;doorWalk.disabled=walkAt!==Infinity||standAt!==Infinity;}
    if(doorBack)doorBack.hidden=!doorway;
    if(doorOpen){doorOpen.hidden=doorway!=='arrived';doorOpen.textContent=doorOpenGoal?'Close Door':'Open Door';doorOpen.setAttribute('aria-expanded',String(doorOpenGoal));}
    canvas.setAttribute('aria-label',headToDoor()?(doorOpenGoal?'View through the open front door.':'Behind him, facing the front door.'):eyes?eyesLabel():originalLabel);
    if(walkButton)walkButton.hidden=!!doorway||!backdrop||seated||standAt!==Infinity;
    if(standButton){
      standButton.hidden=!!doorway||(!seated&&standAt===Infinity);
      standButton.disabled=!seated;
    }
    const musicActive=stopping||!!concert?.active?.(), focus=document.activeElement;
    if(speakButton){
      speakButton.hidden=!line||!concert||musicActive;
      speakButton.disabled=speakButton.hidden;
      speakButton.setAttribute('aria-disabled',String(speaking));
    }
    if(stopButton){
      stopButton.hidden=!musicActive;
      stopButton.setAttribute('aria-disabled',String(stopping));
    }
    if(musicActive&&focus===speakButton)stopButton?.focus({preventScroll:true});
    if(!musicActive&&focus===stopButton&&!speakButton?.hidden)speakButton?.focus({preventScroll:true});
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
      if(!stopAudio){concert.close();return;}
      // Stop must never move him back to the couch during a return.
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
  if(line&&speakButton){
    line.addEventListener('ended',()=>{
      if(concert?.active?.()){concert.next();return;}
      const finished=speaking;
      finishLine();
      if(finished)concert?.open();
    });
    line.addEventListener('error',()=>{
      if(concert?.active?.())concert.failedStream();
      else finishLine();
    });
    speakButton.addEventListener('click',()=>{
      if(speaking||stopping||!concert||concert.active())return;
      try{
        stopReturnAt=-Infinity;
        line.currentTime=0;speaking=true;updateSpeech();
        line.play()?.catch(finishLine);
        redraw(performance.now());
      }catch{finishLine();}
    });
  }
  updateSpeech();

  standButton?.addEventListener('click',()=>{
    if(!seated||standAt!==Infinity)return;
    const now=performance.now();
    focusWalkOnReturn=document.activeElement===standButton;
    stopReturnAt=-Infinity;
    seated=false;
    if(quiet.matches)finishReturn();
    else {standAt=now;updateSpeech();}
    redraw(now);
  });

  const cancelWalk=(now)=>{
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
      if(!backdrop||seated||standAt!==Infinity)return;
      const now=performance.now();
      position=0;angle=0;seated=false;
      if(quiet.matches){position=approachDepth;seated=!!seat;walkAt=Infinity;}
      else {walkAt=now+280;walkButton.disabled=true;}
      updateSpeech();redraw(now);
    });
  }
  const smaller=toolbar?.querySelector('[data-zoom="out"]'),larger=toolbar?.querySelector('[data-zoom="in"]');
  const reset=toolbar?.querySelector('[data-zoom="reset"]');
  function paintDoor(now){
    const walking=doorway==='walking';
    const distance=walking?clamp((now-doorStarted)/doorWalkMs,0,1):1;
    const p=swingEase(distance),beat=distance*Math.PI*7.0;
    const step=quiet.matches?0:Math.sin(Math.PI*distance),rock=Math.sin(beat)*step;
    const swing=swingEase(quiet.matches?1:clamp((now-doorSwingAt)/doorSwingMs,0,1));
    const opened=walking?0:doorOpenGoal?swing:1-swing;
    const {wall,outside}=doorArt;
    // Place the actor in the same scale and coordinate system as the
    // jamb. A behind-the-shoulder camera follows him to the latch side.
    const xl=.661,xr=.914,yt=.094,yb=.927,latch=.683,kDoor=yb-yt;
    const narrow=w<h*.90,fit=Math.max(w/wall.width,h/wall.height);
    const startZoom=fit,nearZoom=Math.max(fit,(narrow?1.52:1.69)*h/wall.height);
    const reframe=swingEase(clamp((opened-.36)/.64,0,1));
    const zoom=mix(mix(startZoom,nearZoom,p),fit*1.26,reframe);
    const aw=wall.width*zoom,ah=wall.height*zoom;
    const back=shoeFrame(4),crop=Math.round(back.foot*mix(.53,.605,p));
    const characterHeight=.89*kDoor*ah,nearTorso=characterHeight*crop/back.foot;
    const nearHead=h+9-nearTorso;
    const nearTop=nearHead-(1-.89+.024)*kDoor*ah;
    const nearX=narrow?.708:.757;
    const ox=clamp(w*.52-aw*mix(mix(.57,nearX,p),.785,reframe),w-aw,0);
    const oy=clamp(mix(mix(h*.52-ah*.51,nearTop-ah*yt,p),h*.52-ah*.51,reframe),h-ah,0);
    c.drawImage(wall,ox,oy,aw,ah);
    if(opened>0){
      // Match the jamb on the exact wall plate; only the moving slab and
      // the space behind it change, so the window and banjo never jump.
      const x=ox+aw*xl,y=oy+ah*yt,dw=aw*(xr-xl),dh=ah*(yb-yt);
      c.save();c.beginPath();c.rect(x,y,dw,dh);c.clip();
      const fit=Math.max(dw/outside.width,dh/outside.height);
      c.drawImage(outside,x+(dw-outside.width*fit)/2,y+(dh-outside.height*fit)/2,outside.width*fit,outside.height*fit);
      const shade=c.createLinearGradient(x,y,x+dw,y);
      shade.addColorStop(0,'#26191465');shade.addColorStop(.12,'#26191400');shade.addColorStop(.86,'#26191400');shade.addColorStop(1,'#26191460');
      c.fillStyle=shade;c.fillRect(x,y,dw,dh);
      c.restore();
      const leaf=Math.max(.055,Math.cos(opened*1.515)),skew=opened*.063*dh;
      c.save();c.translate(x+dw,y);
      c.transform(1,-skew/(dw*leaf),0,1,0,0);
      c.drawImage(wall,wall.width*xl,wall.height*yt,wall.width*(xr-xl),wall.height*(yb-yt),-dw*leaf,0,dw*leaf,dh);
      c.fillStyle='rgba(32,19,17,'+(opened*.15)+')';c.fillRect(-dw*leaf,0,dw*leaf,dh);c.restore();
    }
    const alpha=1-swingEase(clamp((opened-.11)/.51,0,1));
    if(alpha<=.005)return;
    const img=walking&&!quiet.matches?poseOf(back,(beat/(Math.PI*2))*.72,makeCanvas):back.base;
    const actorH=mix(Math.min(h*.61,w*1.03),nearTorso,p);
    const sz=actorH/crop;
    const handleX=ox+aw*latch,shoulderOffset=(xr-xl)*aw*.18;
    const actorX=mix(w*.53,handleX+shoulderOffset,p)+rock*Math.min(w,h)*.014;
    // Draw the shoulder-and-waist crop through the bottom of the screen,
    // never as a floating cutout. Nothing from the leg animation is used.
    c.save();c.globalAlpha=alpha;c.translate(actorX,h+9+rock*2);c.rotate(rock*.016);
    c.drawImage(img,0,0,img.width,crop,-back.anchor*sz,-actorH,img.width*sz,actorH);
    c.restore();
  }
  function redraw(now){
    if(doorway==='rising'&&(quiet.matches||now>=doorStarted+riseEnd)){
      standAt=Infinity;doorStarted=now;doorway='walking';updateSpeech();
    }
    if(doorway==='walking'&&(quiet.matches||now>=doorStarted+doorWalkMs))arriveAtDoor();
    if(headToDoor()){paintDoor(now);return;}
    if(walkAt!==Infinity&&now>=walkAt+(seat?sitStart+sitDuration+(settledAtlas?settleDuration:0):approachEnd)){
      walkAt=Infinity;position=approachDepth;angle=0;seated=!!seat;
      if(walkButton)walkButton.disabled=false;
      updateSpeech();
    }
    if(standAt!==Infinity&&now>=standAt+riseEnd+returnPause+2*returnStepDuration)finishReturn();
    if(eyes&&doorway!=='rising'){paintEyes();return;}
    c.fillStyle=cream;c.fillRect(0,0,w,h);
    const standMs=standAt!==Infinity?now-standAt:Infinity;
    const rising=standMs<riseEnd;
    const walkMs=now-walkAt;
    const poseMs=rising?sitStart+sitDuration*(1-clamp((standMs-unwindDuration)/riseDuration,0,1)):walkMs;
    const returning=now-stopReturnAt;
    let talkingFace=null;
    if(seatedHeads&&!quiet.matches){
      if(speaking){
        const t=line.currentTime,pose=speakingPose(t);
        if(pose===3)talkingFace=speakingHead(seatedHeads[5],makeCanvas,t,mouths);
        else if(pose)talkingFace=seatedHeads[pose+2];
      }else if(stopping){
        const t=stopAudio.currentTime;
        if(t>=.34)talkingFace=speakingHead(seatedHeads[5],makeCanvas,t,mouths,stopMouthTrack);
        else if(t>=.10)talkingFace=seatedHeads[t>=.21?4:3];
      }else if(returning<270)talkingFace=seatedHeads[returning<66?5:returning<165?4:3];
    }
    const canLook=!speaking&&!stopping&&returning>=270&&!quiet.matches&&!pointers.size&&seated&&settledAtlas&&seatedHeads;
    const seatedCue=walkButton?glance(now,canLook):0;
    const headIndex=seatedCue<0?seatedCue+3:seatedCue+2;
    const sitT=seated?1:seat&&(rising||walkAt!==Infinity)?sitProgress(poseMs):0;
    const videoT=seated?1:clamp((poseMs-sitStart)/sitDuration,0,1);
    const settleT=seated?1:rising&&unwindDuration?1-clamp(standMs/unwindDuration,0,1):clamp((poseMs-sitStart-sitDuration)/settleDuration,0,1);
    const action=standAt!==Infinity?returnApproach(standMs,riseEnd):walkAt!==Infinity?couchApproach(walkMs):null;
    const depth=action?.depth??position,heading=whichView(action?.angle??angle);
    const frame=shoeFrame(heading),image=action?.step!=null?walkingFootfall(frame,action,makeCanvas):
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
      const activeShoes=shoeColor&&shoes?(dyedSneakers??=originalSneakers(dyeShoes(frames[0],shoeColor,makeCanvas),makeCanvas)):shoes;
      const spread=swingEase(clamp((sitT-.038)/.51,0,1));
      const ls=planted?33:mix(29,49,spread),rs=planted?34:mix(30,49,spread);
      shadow(x-ls*scale,actorY-2*scale,Math.max(3,20*scale),Math.max(2,4*scale),.61);
      shadow(x+rs*scale,actorY,Math.max(3,20*scale),Math.max(2,4*scale),.63);
      shadow(x,actorY-size*.205,Math.max(3,size*.122),Math.max(2,size*.022),.67*swingEase(clamp((sitT-.36)/.64,0,1)));
      if(settledAtlas&&headSprite&&settleT>0){
        const touch=swingEase(clamp((settleT-.45)/.55,0,1));
        if(touch>0)shadow(x-72*scale,actorY-83*scale,15*scale,3*scale,.39*touch);
        const face=seated?(talkingFace??(seatedCue?seatedHeads[headIndex]:headSprite)):headSprite;
        restBack(c,frames[0],shadeSeatedCollar(dye,face),activeShoes,settledAtlas,shoulder,x,actorY,scale,settleT,dye);
      }
      else if(descent)videoDescent(c,frames[0],shadeSeatedCollar(dye,headSprite),activeShoes,descent,planted,x,actorY,scale,videoT,dye);
      else articulatedSit(c,shoeFrame(0),seat,sitTile,x,actorY,scale,sitT);
      return;
    }
    const cue=!walkButton&&anglePatches&&!quiet.matches?glance(now,heading===0&&walkAt===Infinity&&!pointers.size):0;
    const left=x-frame.anchor*scale,top=actorY-frame.foot*scale;
    if(talkingFace&&heading===0&&walkAt===Infinity&&standAt===Infinity&&!pointers.size){
      const cut=65;
      const face=shadeSeatedCollar(dye,talkingFace);
      c.drawImage(image,0,cut,image.width,image.height-cut,left,top+cut*scale,image.width*scale,(image.height-cut)*scale);
      c.drawImage(face,left,top,face.width*scale,face.height*scale);
    }else if(cue){
      const index=cue<0?cue+3:cue+2,rawToScreen=frame.rawScale*scale;
      const cut=Math.min(image.height,Math.max(0,(126-frame.srcY)*frame.rawScale));
      c.drawImage(anglePatches[index],
        left+(84-frame.srcX)*rawToScreen,top+(12-frame.srcY)*rawToScreen,190*rawToScreen,114*rawToScreen);
      c.drawImage(image,0,cut,image.width,image.height-cut,left,top+cut*scale,image.width*scale,(image.height-cut)*scale);
    }else c.drawImage(image,left,top,image.width*scale,image.height*scale);
  }
  // While a walk plays, hold the previous eye view until he reaches the
  // next pose. Both viewpoints use matching room art at their eye height.
  function eyeFrame(){
    const room=fromCouch()?photo.seat:photo.standing;
    const art=w<h*.96?(room.portrait??room.wide):(room.wide??room.portrait);
    const portrait=w<h*.96&&art===room.portrait;
    const aspect=(w/h)/(art.width/art.height);
    const xScale=portrait?clamp(aspect/(fromCouch()?.82:.86),.70,1):1;
    const fit=Math.max(w/(art.width*xScale),h/art.height);
    return {art,width:art.width*fit*xScale,height:art.height*fit};
  }
  function capCamera(camera){
    if(!eyes)return capView(camera,w,h,base);
    const zoom=clamp(camera.zoom,1,3),frame=eyeFrame();
    const x=Math.max(0,(frame.width*zoom-w)/2),y=Math.max(0,(frame.height*zoom-h)/2);
    return {zoom,x:clamp(camera.x,-x,x),y:clamp(camera.y,-y,y)};
  }
  function paintEyes(){
    const key=[fromCouch(),w,h,view.zoom,view.x,view.y].join('/');
    if(key===eyePaintKey)return;
    eyePaintKey=key;
    const {art,width,height}=eyeFrame(),dw=width*view.zoom,dh=height*view.zoom;
    c.drawImage(art,(w-dw)/2+view.x,(h-dh)/2+view.y,dw,dh);
  }
  function setCamera(next){
    if(doorway||eyes===next||(next&&!photo))return;
    if(next)avatarView=view;else eyeView=view;
    eyes=next;eyePaintKey='';
    pointers.clear();mode=null;initial=null;pinch=null;
    document.body.dataset.camera=eyes?'eyes':'avatar';
    canvas.setAttribute('aria-label',eyes?eyesLabel():originalLabel);
    avatarCamera?.setAttribute('aria-pressed',String(!eyes));
    eyesCamera?.setAttribute('aria-pressed',String(eyes));
    show(capCamera(eyes?eyeView:avatarView));
    if(!quiet.matches)canvas.animate?.([{filter:'brightness(.82)'},{filter:'brightness(1)'}],
      {duration:215,easing:'ease-out'});
  }
  avatarCamera?.addEventListener('click',()=>setCamera(false));
  eyesCamera?.addEventListener('click',()=>setCamera(true));
  function show(next){
    view=next;
    if(smaller)smaller.disabled=view.zoom<=1;
    if(larger)larger.disabled=view.zoom>=3;
    if(reset){const pct=Math.round(view.zoom*100);reset.textContent=pct+'%';reset.setAttribute('aria-label','Reset zoom, currently '+pct+' percent');}
    redraw(performance.now());
  }
  const zoomBy=(factor,ax=w/2,ay=h/2,bx=ax,by=ay)=>{
    if(!eyes){show(zoomViewAbout(view,factor,w,h,base,ax,ay,bx,by));return;}
    const zoom=clamp(view.zoom*factor,1,3),r=zoom/view.zoom;
    show(capCamera({zoom,x:bx-w/2-(ax-w/2-view.x)*r,y:by-h/2-(ay-h/2-view.y)*r}));
  };
  const panBy=(x,y)=>show(capCamera({...view,x:view.x+x,y:view.y+y}));
  const resetZoom=()=>show({zoom:1,x:0,y:0});
  const spin=steps=>{if(standAt!==Infinity)return;const now=performance.now();cancelWalk(now);angle=wrap(angle+steps,angles);redraw(now);};
  function resize(){
    w=innerWidth;h=innerHeight;const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    c.setTransform(dpr,0,0,dpr,0,0);base=Math.max(24,Math.min(h*.70,w*1.30,530));eyePaintKey='';show(capCamera(view));
  }
  function animate(now){redraw(now);queued=requestAnimationFrame(animate);}
  const currentPinch=()=>{
    const [a,b]=pointers.values();if(!a||!b)return null;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(doorway||pointers.size>=2||e.button>0)return;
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
      mode=eyes||view.zoom>1&&(e.shiftKey||Math.abs(totalY)>Math.abs(totalX))?'pan':'spin';
      dx=totalX;dy=totalY;
    }
    if(mode==='pan')panBy(dx,dy);
    if(mode==='spin')spin(dx*angles/Math.max(235,w*.76));
  });
  const end=e=>{pointers.delete(e.pointerId);if(!pointers.size){mode=null;pinch=null;initial=null;}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end);
  canvas.addEventListener('wheel',e=>{
    if(doorway)return;
    const units=e.deltaMode===1?17:e.deltaMode===2?110:1;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta)return;e.preventDefault();
    if(eyes||e.ctrlKey||e.metaKey)zoomBy(Math.exp(clamp(-delta*units*.003,-.42,.42)),e.clientX,e.clientY);
    else spin(clamp(delta*units/94,-1.5,1.5));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(doorway){if(e.key==='Escape'){e.preventDefault();leaveDoor();}return;}
    if(eyes&&e.key==='Escape'){setCamera(false);avatarCamera?.focus({preventScroll:true});}
    else if(eyes&&e.key==='Home')resetZoom();
    else if(eyes&&e.key.startsWith('Arrow')){
      panBy(e.key==='ArrowLeft'?52:e.key==='ArrowRight'?-52:0,e.key==='ArrowUp'?52:e.key==='ArrowDown'?-52:0);
    }
    else if(e.key==='+'||e.key==='=')zoomBy(1.25);
    else if(e.key==='-')zoomBy(1/1.25);
    else if(e.key==='0')resetZoom();
    else if(e.key==='Home'){if(standAt!==Infinity)return;const now=performance.now();cancelWalk(now);angle=0;redraw(now);}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')spin(Math.round(angle)-angle+(e.key==='ArrowLeft'?-1:1));
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      if(view.zoom>1)panBy(0,e.key==='ArrowUp'?52:-52);
      else spin(Math.round(angle)-angle+(e.key==='ArrowUp'?-1:1));
    }else return;
    e.preventDefault();
  });
  document.querySelector('.viewActions')?.addEventListener('keydown',e=>{if(doorway&&e.key==='Escape'){e.preventDefault();leaveDoor();}});
  smaller?.addEventListener('click',()=>zoomBy(1/1.25));
  larger?.addEventListener('click',()=>zoomBy(1.25));reset?.addEventListener('click',resetZoom);
  addEventListener('resize',resize);
  const setIdle=()=>{cancelAnimationFrame(queued);queued=0;if(quiet.matches&&!doorway){if(standAt!==Infinity)finishReturn();else if(walkAt!==Infinity)cancelWalk(performance.now());}if(!document.hidden&&!quiet.matches)queued=requestAnimationFrame(animate);else if(!document.hidden)redraw(performance.now());};
  document.addEventListener('visibilitychange',setIdle);quiet.addEventListener?.('change',setIdle);
  resize();setIdle();
  bindShirtPalette(shirtPalette,outfit=>{
    dye=outfit?{outfit,makeCanvas,cache:new Map(),collars:new WeakMap()}:null;
    variants=new Map();
    redraw(performance.now());
  });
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
  async function imageData(data){
    const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
    try {const img=new Image();img.src=url;await img.decode();return img;}
    finally {URL.revokeObjectURL(url);}
  }
  const imageAt=async path=>imageData(await unpack(path));
  async function doorAssets(){
    const response=await fetch('./door-room.enc.json',{referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Door scene unavailable.');
    const data=await response.json();
    async function decode(value){
      const packed=Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));
      return imageData(await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(0,12)},key,packed.slice(12)));
    }
    const [wall,outside]=await Promise.all([decode(data.wall),decode(data.outside)]);
    return {wall,outside};
  }
  const [sprite,headAngles,backdrop,seat,descent,planted,settledAtlas,shoulder,lineData,stopData,portrait,wide,standPortrait,standWide,doorArt]=await Promise.all([imageAt('./turn-subtle.enc'),imageAt('./head-angles.enc').catch(()=>null),imageAt('./couch-wall.enc').catch(()=>null),imageAt('./couch-legged.enc').catch(()=>null),imageAt('./couch-descent.enc').catch(()=>null),imageAt('./couch-plant.enc').catch(()=>null),imageAt('./couch-clean.enc').catch(()=>null),imageAt('./couch-shoulder.enc').catch(()=>null),line?unpack('./couch-line.enc').catch(()=>null):null,stopAudio?unpack('./couch-stop.enc').catch(()=>null):null,imageAt('./room-pov-portrait.enc').catch(()=>null),imageAt('./room-pov-wide.enc').catch(()=>null),imageAt('./room-stand-portrait.enc').catch(()=>null),imageAt('./room-stand-wide.enc').catch(()=>null),doorAssets().catch(()=>null)]);
  if(line&&lineData){
    line.src=URL.createObjectURL(new Blob([lineData],{type:'audio/mpeg'}));
  }
  if(stopAudio&&stopData)stopAudio.src=URL.createObjectURL(new Blob([stopData],{type:'audio/mpeg'}));
  return {frames:artFrames(sprite,makeCanvas),backdrop,doorArt,photo:portrait||wide?{seat:{portrait,wide},standing:{portrait:standPortrait??portrait,wide:standWide??wide}}:null,line:lineData?line:null,stopAudio:stopData?stopAudio:null,shoulder:shoulder?.width===290&&shoulder?.height===176?shoulder:null,settledAtlas:settledAtlas?.width===940&&settledAtlas?.height===1008?settledAtlas:null,planted:planted?.width===940&&planted?.height===1500?planted:null,descent:descent?.width===1128&&descent?.height===2088?descent:null,seat:seat?.width===seatWidth&&seat?.height===sitHeight+1?seat:null,headAngles:headAngles?.width===570&&headAngles?.height===228?headAngles:null};
}
async function start(){
  const canvas=document.querySelector('canvas'),form=document.querySelector('form'),input=form.querySelector('input'),status=form.querySelector('[role=status]');
  const button=form.querySelector('button'),toolbar=document.querySelector('.viewZoom'),walkButton=document.querySelector('[data-walk]'),standButton=document.querySelector('[data-stand]'),audio=document.querySelector('[data-line]'),speakButton=document.querySelector('[data-speak]'),stopButton=document.querySelector('[data-stop]'),stopMedia=document.querySelector('[data-stop-line]'),shoePalette=document.querySelector('[data-shoe-palette]'),shirtPalette=document.querySelector('[data-shirt-palette]'),viewSwitch=document.querySelector('[data-view-switch]');let opening=false;
  async function unlock(key){
    if(opening)return;opening=true;button.disabled=true;status.textContent='';
    try{const {frames,headAngles,backdrop,seat,descent,planted,settledAtlas,shoulder,line,stopAudio,photo,doorArt}=await openSprite(key.trim(),audio,stopMedia);input.value='';form.hidden=true;canvas.hidden=false;if(toolbar)toolbar.hidden=false;const concert=concertPlayer(line);scene(canvas,frames,makeCanvas,toolbar,headAngles,backdrop,walkButton,seat,descent,planted,settledAtlas,shoulder,line,speakButton,concert,stopAudio,stopButton,shoePalette,shirtPalette,standButton,photo,viewSwitch,doorArt);}
    catch{form.hidden=false;status.textContent='Could not open the viewer. Use the access code from your private link.';}
    finally{opening=false;button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();unlock(input.value);});
  const key=location.hash.slice(1);
  if(key)await unlock(key);else form.hidden=false;
}
if(typeof document!=='undefined')start();
