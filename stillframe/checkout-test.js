(function(){
'use strict';
const $=id=>document.getElementById(id);
const start=$('start'),status=$('status'),pay=$('pay'),back=$('back'),qr=$('qr');
const endpoint='/stillframe/api/checkout-test';
let timer=null,pending=false,busy=false;
const returned=new URLSearchParams(location.search).get('result');
const fromCheckout=returned==='complete'||returned==='canceled';
const say=x=>{status.textContent=x};
function draw(url){
 if(typeof window.qrcode!=='function')return;
 const c=window.qrcode(0,'M');c.addData(url);c.make();const n=c.getModuleCount(),canvas=document.createElement('canvas');
 canvas.width=canvas.height=(n+8)*5;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','QR code for Stripe test checkout');
 const x=canvas.getContext('2d');if(!x)return;
 x.fillStyle='#fff';x.fillRect(0,0,canvas.width,canvas.height);x.fillStyle='#000';
 for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(c.isDark(r,col))x.fillRect((col+4)*5,(r+4)*5,5,5);
 qr.replaceChildren(canvas);
}
async function request(method){
 const r=await fetch(endpoint,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Test checkout is unavailable.');
 return data;
}
function unlocked(){
 clearTimeout(timer);pay.hidden=true;start.hidden=true;back.hidden=false;qr.replaceChildren();
 say('Test payment verified. Your Art is unlocked for this display.');
}
function schedule(){clearTimeout(timer);if(pending&&!document.hidden)timer=setTimeout(refresh,6500);}
async function refresh(){
 try{
  const state=await request('GET');if(state.unlocked){unlocked();return;}
  pending=state.pending||!!pay.href&&pay.href.startsWith('https://checkout.stripe.com/');
  if(!state.configured){
   say('Checkout is disabled until the Stripe test account is connected.');start.hidden=true;return;
  }
  if(fromCheckout){
   start.hidden=true;
   say(returned==='complete'?'Return to the original display. It will unlock after Stripe confirms payment.':'Test checkout was canceled. You can open it again from the display.');
   if(state.pending)schedule();
   return;
  }
  start.hidden=false;start.textContent=state.pending?'Resume $19.99 test checkout':'Start $19.99 test checkout';
  if(pay.hidden)say(state.pending?'Waiting for Stripe to confirm the test payment.':'Ready for a test payment.');
  schedule();
 }catch(e){say(e.message);schedule();}
}
start.onclick=async()=>{
 if(busy)return;busy=true;start.disabled=true;
 try{
  const state=await request('POST');
  if(state.unlocked){unlocked();return;}
  if(!state.url||new URL(state.url).origin!=='https://checkout.stripe.com')throw Error('Could not open Stripe test checkout.');
  pay.href=state.url;pay.hidden=false;pending=true;
  try{draw(state.url);}catch{}
  say('Scan the code or open Stripe Checkout. Keep this screen open while we verify the test payment.');
  schedule();
 }catch(e){say(e.message);}finally{start.disabled=false;busy=false;}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();else clearTimeout(timer);});
refresh();
})();