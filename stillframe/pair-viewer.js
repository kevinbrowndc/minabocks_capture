(function(){
'use strict';
const S=window.StillframePair;
const $=id=>document.getElementById(id);
const button=$('connect-phone'),panel=$('pair-panel'),status=$('pair-status'),qr=$('pair-qr'),link=$('pair-link'),last=$('show-saved'),remove=$('remove-saved');
let run=null,lastBlob=null;
const paidTest=new URLSearchParams(location.search).get('paid-test')==='1';
function say(msg){status.textContent=msg;}
function stash(blob){lastBlob=blob;last.hidden=!blob;remove.hidden=!blob;}
function reset() {qr.replaceChildren();link.hidden=true;link.removeAttribute('href');}
function close(entry=run){
 if(!entry)return;
 if(run===entry)run=null;
 entry.abort.abort();entry.pc.close();
 if(entry.registered)S.api('close',entry.id,entry.viewer).catch(()=>{});
 reset();
}
$('cancel-pair').onclick=()=>{close();panel.hidden=true;button.focus();};
last.onclick=()=>{if(lastBlob)window.stillframeShowUpload(lastBlob,true);};
remove.onclick=async()=>{
 try{await S.artStore('delete');stash(null);$('upload-note').textContent='Saved art removed from this screen.';}
 catch{$('upload-note').textContent='Could not remove saved art. Check this browser’s storage settings.';}
};
// Reopen to the last painting on this display without another phone pairing.
// An explicit setup visit, or interacting before storage opens, always wins.
let startupTouched=false;
const bypassRestore=new URLSearchParams(location.search).has('setup');
const touchStartup=()=>{startupTouched=true;};
document.addEventListener('pointerdown',touchStartup,{capture:true,once:true});
document.addEventListener('keydown',touchStartup,{capture:true,once:true});
S.artStore('get').then(async blob=>{
 if(!(blob instanceof Blob)||lastBlob)return;
 stash(blob);
 if(!startupTouched&&!bypassRestore&&!run){
  await window.stillframeShowUpload(blob,false);
 }
}).catch(()=>{}).finally(()=>{
 document.removeEventListener('pointerdown',touchStartup,true);
 document.removeEventListener('keydown',touchStartup,true);
});
function drawCode(href){
 if(typeof window.qrcode!=='function')return;
 const code=window.qrcode(0,'M');code.addData(href);code.make();
 const n=code.getModuleCount(),canvas=document.createElement('canvas');canvas.width=canvas.height=(n+8)*6;canvas.setAttribute('aria-label','QR code for the private upload link');canvas.setAttribute('role','img');
 const x=canvas.getContext('2d');if(!x)return;x.fillStyle='white';x.fillRect(0,0,canvas.width,canvas.height);x.fillStyle='black';
 for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(code.isDark(row,col))x.fillRect((col+4)*6,(row+4)*6,6,6);
 qr.replaceChildren(canvas);
}
button.onclick=async()=>{
 close();panel.hidden=false;reset();say('Creating a private pairing link…');panel.focus();
 if(paidTest){
  try{const r=await fetch('/stillframe/api/checkout-test',{cache:'no-store',credentials:'same-origin'});const state=await r.json();if(!state.unlocked){say('Your Art is locked in this test. Open test checkout to continue.');$('pair-upgrade').hidden=false;return;}}
  catch{say('Could not verify the test purchase. Try opening test checkout again.');$('pair-upgrade').hidden=false;return;}
 }
 if(!S.available()){say('Pairing needs a secure browser with local device connections. Try current Chrome or Safari.');return;}
 const entry={id:S.random(16),viewer:S.random(24),sender:S.random(24),abort:new AbortController(),pc:new RTCPeerConnection({iceServers:[]}),registered:false};
 run=entry;
 const active=()=>run===entry&&!entry.abort.signal.aborted;
 const fail=e=>{if(!active())return;close(entry);say(e.message||'Pairing failed. Try again.');};
 const channel=entry.pc.createDataChannel('stillframe-art-v1');
 S.receiveArt(channel,async blob=>{
  if(!active())throw Error('Pairing closed.');
  const save=await S.artStore('put',blob).then(()=>true,()=>false);
  if(!active())throw Error('Pairing closed.');
  stash(blob);
  const displayed=await window.stillframeShowUpload(blob,false);
  if(!displayed)throw Error('This screen could not open the artwork.');
  $('upload-note').textContent=save?'Your art is saved on this screen.':'Art shown. This browser could not save it.';
  panel.hidden=true;
  setTimeout(()=>{if(run===entry)close(entry)},1800);
  return save;
 },fail);
 try{
  await entry.pc.setLocalDescription(await entry.pc.createOffer());
  const offer=await S.gather(entry.pc);if(!active())return;
  await S.api('create',entry.id,entry.viewer,{offer,senderHash:await S.digest(entry.sender),paidTest},entry.abort.signal);
  if(!active()){S.api('close',entry.id,entry.viewer).catch(()=>{});return;}
  entry.registered=true;
  const href=new URL('/stillframe/send/',location.origin);href.hash=entry.id+'.'+entry.sender;
  link.href=href.href;link.hidden=false;
  try{drawCode(href.href)}catch{}
  say('Scan this code on a phone on the same Wi-Fi. It expires in 5 minutes.');
  for(const until=Date.now()+280000;active()&&Date.now()<until;){
   let ans;
   try{ans=await S.api('poll',entry.id,entry.viewer,{},entry.abort.signal)}catch(e){if(!active())return;if(e.http&&e.http<500)throw e;await S.sleep(2800);continue;}
   if(!active())return;
   if(ans.answer){
    say('Phone found. Connecting…');
    await entry.pc.setRemoteDescription(ans.answer);
    await S.onceOpen(channel);
    if(!active())return;
    reset();say('Connected. Choose a painting on your phone.');
    S.api('close',entry.id,entry.viewer).catch(()=>{});
    channel.addEventListener('close',()=>{if(active()&&!panel.hidden)fail(new Error('Phone disconnected. Start a new pairing.'))},{once:true});
    return;
   }
   await S.sleep(1750);
  }
  if(active())throw Error('The code expired. Select “Upload from phone” again.');
 }catch(e){fail(e);}
};
window.addEventListener('pagehide',()=>{if(run){run.abort.abort();run.pc.close();}});
})();