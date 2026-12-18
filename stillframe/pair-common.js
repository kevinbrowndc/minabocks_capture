(function(){
'use strict';
const endpoint='/stillframe/api/pair';
const HEX=/^[a-f0-9]+$/;
const MAX=3*1024*1024;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hex=arr=>Array.from(arr,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const available=()=>typeof RTCPeerConnection==='function'&&window.isSecureContext&&!!window.crypto?.subtle;
function parse(hash){const [id,token,...other]=hash.replace(/^#/,'').split('.');return !other.length&&id?.length===32&&token?.length===48&&HEX.test(id)&&HEX.test(token)?{id,token}:null;}
async function api(action,id,token,extra={},signal){
 const deadline=new AbortController();const timer=setTimeout(()=>deadline.abort(),9000);
 const abort=()=>deadline.abort();if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 try{const r=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},credentials:action==='create'?'same-origin':'omit',body:JSON.stringify({action,id,token,...extra}),signal:deadline.signal});
 let b={};try{b=await r.json()}catch{}
 if(!r.ok){const e=new Error(b.error||'Could not reach Stillframe pairing.');e.http=r.status;throw e;}return b;
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
async function gather(pc){
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const stop=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);resolve()};
  const change=()=>{if(pc.iceGatheringState==='complete')stop()};
  const timer=setTimeout(stop,5000);pc.addEventListener('icegatheringstatechange',change);change();
 });
 const d=pc.localDescription;
 if(!d||!/^a=candidate:/m.test(d.sdp))throw new Error('No local connection. Try Safari or Chrome on the same Wi-Fi.');
 return {type:d.type,sdp:d.sdp};
}
function onceOpen(channel,ms){
 return new Promise((ok,fail)=>{
  if(channel.readyState==='open')return ok();
  let timer;const clear=()=>{clearTimeout(timer);channel.removeEventListener('open',open);channel.removeEventListener('close',closed);channel.removeEventListener('error',closed)};
  const open=()=>{clear();ok()};const closed=()=>{clear();fail(new Error('Could not connect. Keep both devices on the same Wi-Fi and generate a new code.'))};
  timer=setTimeout(closed,30000);channel.addEventListener('open',open);channel.addEventListener('close',closed);channel.addEventListener('error',closed);
 });
}
function loadImage(url){
 return new Promise((ok,fail)=>{const img=new Image();let timer; const clear=()=>{clearTimeout(timer);img.onload=img.onerror=null};timer=setTimeout(()=>{clear();fail(new Error('The image took too long to open.'));},14000);
 img.onload=()=>{clear();ok(img)};img.onerror=()=>{clear();fail(new Error('That image could not be opened. Try a JPG or PNG.'));};img.src=url;});
}
async function jpeg(file){
 if(!file||file.size>35*1024*1024)throw Error('Choose an image under 35 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=await loadImage(url);
  if(!im.naturalWidth||!im.naturalHeight)throw Error('No image found.');
  const scale=Math.min(1,1920/Math.max(im.naturalWidth,im.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('This browser cannot prepare the image.');
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
  if(!result||result.size>MAX)throw Error('That image is too large to transfer. Try a smaller one.');
  return result;
 }finally{URL.revokeObjectURL(url);}
}
async function sendArt(channel,blob){
 const bytes=await blob.arrayBuffer();const timeout=Date.now()+30000;
 channel.send(JSON.stringify({type:'art',size:bytes.byteLength}));
 for(let i=0;i<bytes.byteLength;i+=12288){
  while(channel.bufferedAmount>196608){if(Date.now()>timeout||channel.readyState!=='open')throw Error('Transfer interrupted.');await sleep(35);}
  channel.send(bytes.slice(i,i+12288));
 }
}
function receiveArt(channel,onImage,onError){
 let size=0,received=0,parts=[],done=false;channel.binaryType='arraybuffer';
 channel.addEventListener('message',async({data})=>{
  if(done)return;
  try{
   if(typeof data==='string'){
    const msg=JSON.parse(data);if(size||msg.type!=='art'||!Number.isInteger(msg.size)||msg.size<4||msg.size>MAX)throw Error('Invalid image transfer.');
    size=msg.size;return;
   }
   if(!size||!(data instanceof ArrayBuffer)||!data.byteLength||data.byteLength>16384||received+data.byteLength>size)throw Error('Invalid image transfer.');
   const part=new Uint8Array(data);if(!parts.length&&(part[0]!==255||part[1]!==216||part[2]!==255))throw Error('Expected a JPEG artwork file.');
   parts.push(data);received+=data.byteLength;
   if(received===size){
    done=true;const blob=new Blob(parts,{type:'image/jpeg'});parts=[];
    const temp=URL.createObjectURL(blob);
    try{const im=await loadImage(temp);if(im.naturalWidth>1920||im.naturalHeight>1920||!im.naturalWidth||!im.naturalHeight)throw Error('Image dimensions are unsupported.');}
    finally{URL.revokeObjectURL(temp);}
    const saved=await onImage(blob);
    if(channel.readyState==='open')channel.send(JSON.stringify({type:'shown',saved:!!saved}));
   }
  }catch(e){
   done=true;parts=[];
   if(channel.readyState==='open')channel.send(JSON.stringify({type:'error'}));onError(e);
  }
 });
}
function dbOpen(){
 return new Promise((ok,fail)=>{if(!window.indexedDB)return fail(Error('Storage unavailable.'));
  const req=indexedDB.open('stillframe-art',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('images'))req.result.createObjectStore('images')};
  req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);req.onblocked=()=>fail(Error('Storage is busy.'));
 });
}
async function artStore(action,blob){
 const db=await dbOpen();
 try{return await new Promise((ok,fail)=>{
  const tx=db.transaction('images',action==='get'?'readonly':'readwrite'),store=tx.objectStore('images');
  const req=action==='get'?store.get('last'):action==='put'?store.put(blob,'last'):store.delete('last');
  tx.oncomplete=()=>ok(req.result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error||Error('Storage interrupted.'));
 });}finally{db.close();}
}
window.StillframePair={api,available,parse,random,digest,gather,onceOpen,loadImage,jpeg,sendArt,receiveArt,artStore,sleep};
})();