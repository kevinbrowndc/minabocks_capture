import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const SITE='https://minabocks.com',PRICE=1999,CURRENCY='usd',PRODUCT='stillframe-your-art-v1';
const COOKIE='__Host-stillframe_test_display';
const OPEN_MS=31*60*1000;
const validId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const validSession=x=>typeof x==='string'&&/^cs_test_[A-Za-z0-9_]{8,240}$/.test(x);
const getKey=()=>process.env.STILLFRAME_STRIPE_TEST_SECRET_KEY||'';
const testKey=key=>typeof key==='string'&&/^(sk|rk)_test_[A-Za-z0-9_]{12,}$/.test(key);
const configured=()=>testKey(getKey());
const getDB=()=>getStore({name:'stillframe-checkout-test-v1',consistency:'strong'});
const mac=(key,x)=>createHmac('sha256',key).update(x).digest('hex');
function same(a,b){
 if(typeof a!=='string'||typeof b!=='string'||! /^[0-9a-f]{64}$/i.test(a)||! /^[0-9a-f]{64}$/i.test(b))return false;
 return timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
}
const parseCookie=req=>req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
function signId(id,key){return mac(key,'stillframe-test-display:'+id);}
function readId(req,key){
 const [id,signature,...rest]=parseCookie(req).split('.');
 return !rest.length&&validId(id)&&same(signature,signId(id,key))?id:null;
}
function setCookie(id,key){
 return COOKIE+'='+id+'.'+signId(id,key)+'; Path=/; Max-Age=34560000; Secure; HttpOnly; SameSite=Lax';
}
function respond(status,data,cookie){
 const headers={'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 if(cookie)headers['Set-Cookie']=cookie;
 return Response.json(data,{status,headers});
}
const pendingKey=id=>'pending/'+id, grantKey=id=>'grant/'+id;
const isGrant=row=>row?.product===PRODUCT&&row?.test===true&&validSession(row?.session);
function checkPaid(session,id){
 return session?.object==='checkout.session'&&validSession(session.id)&&session.livemode===false&&session.mode==='payment'&&session.status==='complete'&&session.payment_status==='paid'&&session.amount_total===PRICE&&session.currency===CURRENCY&&session.metadata?.product===PRODUCT&&session.metadata?.display===id;
}
async function grant(db,id,session){
 if(!validId(id)||!checkPaid(session,id))return false;
 const pending=await db.get(pendingKey(id),{type:'json'});
 if(pending?.session!==session.id)return false;
 await db.setJSON(grantKey(id),{product:PRODUCT,session:session.id,test:true,grantedAt:Date.now()},{onlyIfNew:true});
 return true;
}
async function retrieveStripe(key,method,suffix,params,idem){
 const headers={Authorization:'Bearer '+key};
 if(method==='POST')headers['Content-Type']='application/x-www-form-urlencoded';
 if(idem)headers['Idempotency-Key']=idem;
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions'+suffix,{method,headers,body:params,signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Stripe request failed');
 return r.json();
}
function urlOK(u){try{const x=new URL(u);return x.protocol==='https:'&&x.hostname==='checkout.stripe.com'&&!x.username&&!x.password;}catch{return false;}}
const checkoutURL=s=>s?.livemode===false&&validSession(s.id)&&urlOK(s.url);
const allowedOrigin=req=>[SITE,'https://www.minabocks.com',new URL(req.url).origin].includes(req.headers.get('origin'));
export function makeHandler({db=getDB,key=getKey,stripe=retrieveStripe,now=Date.now}={}){
 return async(req)=>{
  if(!['GET','POST'].includes(req.method))return respond(405,{error:'Method not allowed.'});
  if(req.method==='POST'&&!allowedOrigin(req))return respond(403,{error:'Open the checkout directly on Minabocks.'});
  const k=key();
  if(!testKey(k))return respond(req.method==='GET'?200:503,{mode:'test',configured:false,unlocked:false,error:'Stripe test checkout is not configured.'});
  let id=readId(req,k);
  if(req.method==='GET'&&!id)id=randomBytes(16).toString('hex');
  if(!id)return respond(409,{error:'Reload the checkout page and try again.'});
  const cookie=setCookie(id,k);
  try{
   const store=db();
   if(isGrant(await store.get(grantKey(id),{type:'json'})))return respond(200,{mode:'test',configured:true,unlocked:true},cookie);
   const keyPending=pendingKey(id);
   const read=await store.getWithMetadata(keyPending,{type:'json'});
   const pending=read?.data;
   // Stripe is authoritative; a return URL never grants access.
   if(pending&&validSession(pending.session)){
    const old=await stripe(k,'GET','/'+pending.session);
    if(await grant(store,id,old))return respond(200,{mode:'test',configured:true,unlocked:true},cookie);
    if(req.method==='GET'){
     return respond(200,{mode:'test',configured:true,unlocked:false,pending:old.status==='open'},cookie);
    }
    if(old.status==='open'&&checkoutURL(old))return respond(200,{mode:'test',configured:true,unlocked:false,url:old.url},cookie);
    if(old.status==='complete')return respond(409,{error:'This test payment has not cleared yet.'},cookie);
   }
   if(req.method==='GET')return respond(200,{mode:'test',configured:true,unlocked:false,pending:false},cookie);
   const inProgress=pending?.attempt&&typeof pending.createdAt==='number'&&now()-pending.createdAt<120000&&!pending.session;
   const attempt=inProgress?pending.attempt:randomBytes(12).toString('hex');
   const createdAt=inProgress?pending.createdAt:now();
   if(!inProgress){
    // One pending checkout per display, even if it is opened in several tabs.
    const claim=await store.setJSON(keyPending,{attempt,createdAt},{...(read?{onlyIfMatch:read.etag}:{onlyIfNew:true})});
    if(claim.modified===false)return respond(409,{error:'Another checkout is starting. Try again in a moment.'},cookie);
   }
   const params=new URLSearchParams({
    mode:'payment','payment_method_types[0]':'card','line_items[0][quantity]':'1',
    'line_items[0][price_data][currency]':CURRENCY,'line_items[0][price_data][unit_amount]':String(PRICE),
    'line_items[0][price_data][product_data][name]':'Stillframe · Your Art (test)',
    'metadata[product]':PRODUCT,'metadata[display]':id,expires_at:String(Math.floor(createdAt/1000)+Math.round(OPEN_MS/1000)+120),
    success_url:SITE+'/stillframe/upgrade/?result=complete',cancel_url:SITE+'/stillframe/upgrade/?result=canceled'
   });
   const session=await stripe(k,'POST','',params,'stillframe-test-'+id+'-'+attempt);
   if(!checkoutURL(session))throw Error('Non-test Stripe session was rejected');
   const current=await store.getWithMetadata(keyPending,{type:'json'});
   if(current?.data?.attempt!==attempt)return respond(409,{error:'The checkout changed. Open it again.'},cookie);
   if(!current.data.session){
    const finished=await store.setJSON(keyPending,{attempt,createdAt,session:session.id,expiresAt:session.expires_at*1000},{onlyIfMatch:current.etag});
    if(finished.modified===false){
     const updated=await store.get(keyPending,{type:'json'});
     if(updated?.session!==session.id)return respond(409,{error:'The checkout changed. Open it again.'},cookie);
    }
   }
   return respond(201,{mode:'test',configured:true,unlocked:false,url:session.url},cookie);
  }catch{return respond(503,{mode:'test',configured:true,unlocked:false,error:'Test checkout is temporarily unavailable.'},cookie);}
 };
}
export default makeHandler();
export const config={path:'/stillframe/api/checkout-test',rateLimit:{windowLimit:75,windowSize:60,aggregateBy:['ip','domain']}};

export async function testUploadUnlocked(req){
 if(!configured())return false;
 const id=readId(req,getKey());
 return !!id&&isGrant(await getDB().get(grantKey(id),{type:'json'}));
}

export function verifyWebhook(header,raw,secret,now=Date.now()){
 if(!secret||!secret.startsWith('whsec_')||!header)return false;
 const parts=header.split(',').map(part=>part.trim().split('='));
 const t=parts.find(([k])=>k==='t')?.[1];
 if(!/^\d{9,11}$/.test(t||'')||Math.abs(now/1000-Number(t))>300)return false;
 const expected=mac(secret,t+'.'+raw);
 return parts.filter(([k])=>k==='v1').some(([,v])=>same(v,expected));
}
export async function webhook(req){
 if(req.method!=='POST')return respond(405,{error:'Method not allowed.'});
 if(!configured()||!process.env.STILLFRAME_STRIPE_TEST_WEBHOOK_SECRET)return respond(503,{error:'Test webhook is not configured.'});
 const reader=req.body?.getReader();if(!reader)return respond(400,{error:'Missing payload.'});
 let raw='',count=0;const td=new TextDecoder();
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>120000){await reader.cancel();return respond(413,{error:'Payload too large.'});}raw+=td.decode(value,{stream:true});}
  raw+=td.decode();
 }finally{reader.releaseLock();}
 if(!verifyWebhook(req.headers.get('stripe-signature'),raw,process.env.STILLFRAME_STRIPE_TEST_WEBHOOK_SECRET))return respond(400,{error:'Invalid signature.'});
 let e;try{e=JSON.parse(raw);}catch{return respond(400,{error:'Invalid event.'});}
 if(e.livemode!==false||!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(e.type))return respond(200,{received:true});
 const session=e.data?.object,id=session?.metadata?.display;
 if(!validId(id)||!checkPaid(session,id))return respond(200,{received:true});
 try{if(!await grant(getDB(),id,session))return respond(503,{error:'Test checkout record not ready.'});return respond(200,{received:true});}
 catch{return respond(503,{error:'Temporary verification error.'});}
}