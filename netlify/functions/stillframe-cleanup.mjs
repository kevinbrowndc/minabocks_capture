import { getStore } from '@netlify/blobs';
export const config={schedule:'24 9 * * *'};
export default async ()=>{
 const store=getStore({name:'stillframe-signaling-v1',consistency:'strong'});
 let processed=0,deleted=0;const now=Date.now();
 for(const prefix of ['room/','answer/']){
  for await(const page of store.list({prefix,paginate:true})){
   for(let i=0;i<page.blobs.length&&processed<1200;i+=20){
    const batch=page.blobs.slice(i,i+20);processed+=batch.length;
    await Promise.all(batch.map(async ({key})=>{
     const data=await store.get(key,{type:'json'});
     if(data&&Number.isFinite(data.expiresAt)&&data.expiresAt<now){await store.delete(key);deleted++;}
    }));
   }
   if(processed>=1200)break;
  }
 }
 return new Response(JSON.stringify({processed,deleted}),{headers:{'Content-Type':'application/json'}});
};