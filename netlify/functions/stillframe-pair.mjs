import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { testUploadUnlocked } from '../lib/stillframe-checkout-test.mjs';

const storeName='stillframe-signaling-v1';
const TTL=5*60*1000;
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const digest=s=>createHash('sha256').update(s).digest('hex');
const match=(token,hash)=>hex(token,48)&&hex(hash,64)&&timingSafeEqual(Buffer.from(digest(token),'hex'),Buffer.from(hash,'hex'));
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const desc=(d,type)=>d&&d.type===type&&typeof d.sdp==='string'&&d.sdp.startsWith('v=0')&&d.sdp.length<14000;
const roomKey=id=>'room/'+id;
const answerKey=id=>'answer/'+id;
async function drop(store,id){ await Promise.all([store.delete(roomKey(id)),store.delete(answerKey(id))]); }
async function jsonLimit(req){
 const reader=req.body?.getReader(); if(!reader)throw Error('Bad body');
 const td=new TextDecoder();let body='',bytes=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>20000){await reader.cancel();throw Error('Too large');}body+=td.decode(value,{stream:true});}return JSON.parse(body+td.decode());}
 finally{reader.releaseLock();}
}
export function handlerFor(makeStore,now=Date.now){
 return async (req)=>{
  if(req.method==='GET')return reply(200,{ready:true,version:1});
  if(req.method!=='POST')return reply(405,{error:'Method not allowed.'});
  const url=new URL(req.url);
  const origin=req.headers.get('origin');
  if(origin!==url.origin&&origin!=='https://minabocks.com'&&origin!=='https://www.minabocks.com')return reply(403,{error:'Open Stillframe directly on Minabocks.'});
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reply(415,{error:'Expected JSON.'});
  let b;
  try{b=await jsonLimit(req);}catch{return reply(400,{error:'Invalid pairing request.'});}
  if(!b||!hex(b.id,32)||!hex(b.token,48))return reply(400,{error:'Invalid pairing link.'});
  const id=b.id;
  try{
   const store=makeStore();
   if(b.action==='create'){
    if((b.paidTest===true||process.env.STILLFRAME_ENFORCE_TEST_UNLOCK==='true')&&!await testUploadUnlocked(req))return reply(402,{error:'Complete the test checkout on this display before pairing.'});
    if(!hex(b.senderHash,64)||!desc(b.offer,'offer')||b.senderHash===digest(b.token))return reply(400,{error:'Invalid pairing request.'});
    const expiresAt=now()+TTL;
    const r=await store.setJSON(roomKey(id),{viewerHash:digest(b.token),senderHash:b.senderHash,offer:{type:'offer',sdp:b.offer.sdp},expiresAt},{onlyIfNew:true});
    return r.modified===false?reply(409,{error:'Create a fresh pairing link.'}):reply(201,{expiresAt});
   }
   const room=await store.get(roomKey(id),{type:'json'});
   const viewer=room&&match(b.token,room.viewerHash),sender=room&&match(b.token,room.senderHash);
   if(!room||(!viewer&&!sender))return reply(404,{error:'Pairing link is invalid or expired.'});
   if(room.expiresAt<=now()){
    await drop(store,id);
    return reply(410,{error:'Pairing expired. Create a new code on the screen.'});
   }
   if(b.action==='offer'&&sender)return reply(200,{offer:room.offer});
   if(b.action==='answer'&&sender){
    if(!desc(b.answer,'answer'))return reply(400,{error:'Invalid screen connection.'});
    const r=await store.setJSON(answerKey(id),{type:'answer',sdp:b.answer.sdp,expiresAt:room.expiresAt},{onlyIfNew:true});
    return r.modified===false?reply(409,{error:'This code was already used. Generate a new one on the screen.'}):reply(201,{ok:true});
   }
   if(b.action==='poll'&&viewer){
    const a=await store.get(answerKey(id),{type:'json'});
    return reply(200,{answer:a&&a.expiresAt>now()?{type:a.type,sdp:a.sdp}:null});
   }
   if(b.action==='close'&&viewer){await drop(store,id);return reply(200,{ok:true});}
   return reply(403,{error:'This device is not allowed to do that.'});
  }catch{return reply(503,{error:'Pairing is unavailable right now. Built-in art still works.'});}
 };
}
export default handlerFor(()=>getStore({name:storeName,consistency:'strong'}));
export const config={path:'/stillframe/api/pair',rateLimit:{windowLimit:100,windowSize:60,aggregateBy:['ip','domain']}};
