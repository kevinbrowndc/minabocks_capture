(function(){
'use strict';
const S=window.StillframePair,$=id=>document.getElementById(id);
const status=$('status'),form=$('form'),input=$('art'),send=$('send');
const key=S.parse(location.hash);
if(!key||!S.available()){status.textContent='Scan a fresh code on the display screen using Safari or Chrome.';return;}
form.hidden=false;status.textContent='Choose the artwork to send. Keep this page open until it appears.';
let working=false,consumed=false,pc;
form.onsubmit=async e=>{
 e.preventDefault();if(working||consumed)return;const file=input.files?.[0];if(!file)return;
 working=true;send.disabled=true;input.disabled=true;
 try{
  status.textContent='Preparing your artwork…';const art=await S.jpeg(file);
  status.textContent='Connecting directly to your screen…';
  const {offer}=await S.api('offer',key.id,key.token);
  pc=new RTCPeerConnection({iceServers:[]});
  const incoming=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('No connection. Use the same Wi-Fi and scan a new code.')),32000);pc.addEventListener('datachannel',ev=>{clearTimeout(timer);resolve(ev.channel)},{once:true});});
  incoming.catch(()=>{});
  await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());
  const answer=await S.gather(pc);
  await S.api('answer',key.id,key.token,{answer});consumed=true;history.replaceState(null,'',location.pathname);
  const channel=await incoming;await S.onceOpen(channel);
  status.textContent='Sending straight to your screen…';
  const confirmation=new Promise((ok,fail)=>{
   let timer;const clear=()=>{clearTimeout(timer);channel.removeEventListener('message',rec);channel.removeEventListener('close',closed);};
   function closed(){clear();fail(Error('The screen did not confirm the transfer.'))}
   function rec(e){try{const result=JSON.parse(e.data);clear();if(result.type==='shown')ok(result);else fail(Error('The screen could not open the image.'));}catch{closed();}}
   timer=setTimeout(closed,30000);channel.addEventListener('message',rec);channel.addEventListener('close',closed);
  });confirmation.catch(()=>{});
  await S.sendArt(channel,art);
  const result=await confirmation;
  status.textContent=result.saved?'Your art is on the screen and saved there. You can close this page.':'Your art is on the screen. This display could not save it for next time.';
  form.hidden=true;
 }catch(e){
  status.textContent=(e.message||'Could not send the art.')+(consumed?' Go back to the display and generate a new code.':'');
  if(consumed)form.hidden=true;
 }finally{pc?.close();if(!consumed){working=false;send.disabled=false;input.disabled=false;}}
};
window.addEventListener('pagehide',()=>pc?.close());
})();