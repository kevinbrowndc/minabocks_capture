const {OAuth2Client,GoogleAuth}=require('google-auth-library');
exports.handler=async(event)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 const reply=(statusCode,data)=>({statusCode,headers,body:JSON.stringify(data)});
 if(event.httpMethod!=='GET')return reply(405,{error:'Method not allowed'});
 const env=process.env;
 if(event.queryStringParameters?.action==='config')return env.GOOGLE_CLIENT_ID?reply(200,{clientId:env.GOOGLE_CLIENT_ID}):reply(503,{error:'Authentication not configured'});
 try{
 const token=(event.headers.authorization||'').match(/^Bearer (.+)$/i)?.[1];
 if(!token||!env.GOOGLE_CLIENT_ID||!env.DASHBOARD_ALLOWED_EMAILS)return reply(401,{error:'Sign in required'});
 let user;try{user=(await new OAuth2Client(env.GOOGLE_CLIENT_ID).verifyIdToken({idToken:token,audience:env.GOOGLE_CLIENT_ID})).getPayload()}catch{return reply(401,{error:'Invalid or expired sign-in'})}
 if(!user.email_verified||![env.DASHBOARD_ALLOWED_EMAILS, env.DASHBOARD_ADDITIONAL_ALLOWED_EMAILS || ''].join(',').split(',').map(x=>x.trim().toLowerCase()).includes(user.email.toLowerCase()))return reply(403,{error:'Access denied'});
 const days=Number(event.queryStringParameters?.days||7);if(![7,30,90].includes(days))return reply(400,{error:'Invalid range'});
 const analytics=async()=>{const auth=new GoogleAuth({credentials:JSON.parse(env.GA4_CREDENTIALS_JSON),scopes:['https://www.googleapis.com/auth/analytics.readonly']});const client=await auth.getClient();const url='https://analyticsdata.googleapis.com/v1beta/properties/'+env.GA4_PROPERTY_ID+':runReport';const dateRanges=[{startDate:days+'daysAgo',endDate:'yesterday'}];const [daily,total,previous]=await Promise.all([client.request({url,method:'POST',data:{dateRanges,dimensions:[{name:'date'}],metrics:[{name:'sessions'}],orderBys:[{dimension:{dimensionName:'date'}}]}}),client.request({url,method:'POST',data:{dateRanges,metrics:[{name:'sessions'},{name:'activeUsers'}]}}),client.request({url,method:'POST',data:{dateRanges:[{startDate:(days*2)+'daysAgo',endDate:(days+1)+'daysAgo'}],metrics:[{name:'sessions'},{name:'activeUsers'}]}})]);return {previousSessions:Number(previous.data.rows?.[0]?.metricValues[0]?.value||0),previousUsers:Number(previous.data.rows?.[0]?.metricValues[1]?.value||0),daily:(daily.data.rows||[]).map(r=>({date:r.dimensionValues[0].value,sessions:Number(r.metricValues[0].value)})),sessions:Number(total.data.rows?.[0]?.metricValues[0]?.value||0),users:Number(total.data.rows?.[0]?.metricValues[1]?.value||0)}};
 const conversions=async()=>{
   const trackingStart='2026-12-10';
   const cyprusDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
   const now=new Date();
   const end=cyprusDate(now);
   const start=[trackingStart,cyprusDate(new Date(now.getTime()-6*86400000))].sort().at(-1);
   if(end<start)return {status:'pending',trackingStart};
   const auth=new GoogleAuth({credentials:JSON.parse(env.GA4_CREDENTIALS_JSON),scopes:['https://www.googleapis.com/auth/analytics.readonly']});
   const client=await auth.getClient();
   const url='https://analyticsdata.googleapis.com/v1beta/properties/'+env.GA4_PROPERTY_ID+':runReport';
   const events=['application_submit','enquiry_submit'];
   const {data}=await client.request({url,method:'POST',timeout:4000,data:{
     dateRanges:[{startDate:start,endDate:end}],
     dimensions:[{name:'eventName'},{name:'sessionDefaultChannelGroup'}],
     metrics:[{name:'eventCount'}],
     dimensionFilter:{filter:{fieldName:'eventName',inListFilter:{values:events,caseSensitive:true}}},
     limit:100
   }});
   const raw=data.rows||[];
   const channels=new Map(),totals={applications:0,enquiries:0};
   const limited=Boolean(data.metadata?.subjectToThresholding||data.metadata?.dataLossFromOtherRow||data.metadata?.samplingMetadatas?.length||Number(data.rowCount||0)>raw.length);
   for(const row of raw){
     const eventName=row.dimensionValues?.[0]?.value;
     const key=eventName===events[0]?'applications':eventName===events[1]?'enquiries':null;
     const n=Number(row.metricValues?.[0]?.value);
     if(!key||!Number.isSafeInteger(n)||n<0)throw Error('Invalid conversion report');
     const label=row.dimensionValues?.[1]?.value||'(not set)';
     if(!channels.has(label))channels.set(label,{label,applications:0,enquiries:0});
     channels.get(label)[key]+=n;
     totals[key]+=n;
   }
   return {status:raw.length?'ok':'pending',trackingStart,start,end,limited,totals,channels:[...channels.values()].sort((a,b)=>(b.applications+b.enquiries)-(a.applications+a.enquiries)||a.label.localeCompare(b.label))};
 };
 const archive=async()=>{
   const base='https://api.github.com/repos/'+env.FORECAST_ARCHIVE_REPO+'/contents/';
   const cyprusDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
   const today=new Date(cyprusDate(new Date())+'T00:00:00Z');
   const addDays=(d,n)=>new Date(d.getTime()+n*86400000);
   const iso=d=>d.toISOString().slice(0,10);
   const monday=addDays(today,-((today.getUTCDay()+6)%7));
   const candidates=today.getUTCDay()===0?[addDays(monday,7),monday]:[monday];
   // Only the current or already-issued next week can be shown as a current outlook.
   // The historical scoring reader remains separately bound to the original study.
   for(const start of candidates){
     const target=iso(start);
     const expected=Array.from({length:7},(_,i)=>iso(addDays(start,i)));
     const production=target>'2027-01-18';
     const folders=production?['production-v3/forecasts']:['prospective-2026-11-16/forecasts','prospective-2026-11-16/late-forecasts'];
     for(const folder of folders){
       const r=await fetch(base+folder+'/'+target+'.json',{headers:{Authorization:'Bearer '+env.FORECAST_ARCHIVE_TOKEN,Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(5000)});
       if(r.status===404)continue;
       if(!r.ok)throw Error('Archive unavailable');
       const f=await r.json();
       const d=JSON.parse(Buffer.from(f.content,'base64').toString('utf8'));
       const late=folder.endsWith('/late-forecasts');
       const issued=new Date(d.created_at);
       if(!Array.isArray(d.dates)||d.dates.length!==7||!d.dates.every((date,i)=>date===expected[i])||
           !Array.isArray(d.predicted)||d.predicted.length!==7||d.predicted.some(n=>!Number.isFinite(n)||n<0)||
           !Number.isFinite(issued.getTime())||(!late&&cyprusDate(issued)>=target))throw Error('Invalid forecast provenance');
       if(production&&(d.kind!=='production-v3'||d.excluded_from_pilot_scoring!==true))throw Error('Invalid production forecast');
       return {dates:d.dates,predicted:d.predicted,lower:d.lower,upper:d.upper,created_at:d.created_at,status:d.status||d.kind||folder,runtime_drift:!!d.runtime_drift_from_frozen_pilot,late,production};
     }
   }
   return null;
 };
 const evaluate=async()=>{const auth=new GoogleAuth({credentials:JSON.parse(env.GA4_CREDENTIALS_JSON),scopes:['https://www.googleapis.com/auth/analytics.readonly']});const client=await auth.getClient();const base='https://api.github.com/repos/'+env.FORECAST_ARCHIVE_REPO+'/contents/prospective-2026-11-16/forecasts';const get=async p=>{const r=await fetch(base+p,{headers:{Authorization:'Bearer '+env.FORECAST_ARCHIVE_TOKEN,Accept:'application/vnd.github+json'}});if(!r.ok)throw Error('Archive unavailable');return r.json()};const cutoff=new Date(Date.now()-72*3600000).toLocaleDateString('en-CA',{timeZone:'Asia/Nicosia'});const weeks=[];for(const file of (await get('')).filter(x=>/^\d{4}-\d{2}-\d{2}\.json$/.test(x.name))){const f=await get('/'+file.name);const d=JSON.parse(Buffer.from(f.content,'base64').toString('utf8'));if(d.kind!=='pilot'||d.excluded_from_pilot_scoring||d.dates?.length!==7||d.predicted?.length!==7||d.dates[6]>=cutoff)continue;const report=await client.request({url:'https://analyticsdata.googleapis.com/v1beta/properties/'+env.GA4_PROPERTY_ID+':runReport',method:'POST',data:{dateRanges:[{startDate:d.dates[0],endDate:d.dates[6]}],dimensions:[{name:'date'}],metrics:[{name:'sessions'}],keepEmptyRows:true}});const actualMap=new Map((report.data.rows||[]).map(r=>[r.dimensionValues[0].value,Number(r.metricValues[0].value)]));const actual=d.dates.map(x=>actualMap.get(x.replaceAll('-','')));if(actual.some(x=>!Number.isFinite(x))||d.predicted.some(x=>!Number.isFinite(x)))continue;const a=actual.reduce((x,y)=>x+y,0),p=d.predicted.reduce((x,y)=>x+y,0),absolute=actual.reduce((s,x,i)=>s+Math.abs(x-d.predicted[i]),0);weeks.push({dates:d.dates,actual,predicted:d.predicted,actualTotal:a,predictedTotal:p,absoluteError:absolute,error:a?Math.abs(p-a)/a*100:null})}const a=weeks.reduce((s,w)=>s+w.actualTotal,0),p=weeks.reduce((s,w)=>s+w.predictedTotal,0),e=weeks.reduce((s,w)=>s+w.absoluteError,0);return {weeks,aggregateError:a?Math.abs(p-a)/a*100:null,wape:a?e/a*100:null,mae:weeks.length?e/(weeks.length*7):null}};
 const adsAudit=async()=>{
   const url='https://api.github.com/repos/'+env.FORECAST_ARCHIVE_REPO+'/contents/dashboard/google-ads-october-2026.json';
   const response=await fetch(url,{headers:{Authorization:'Bearer '+env.FORECAST_ARCHIVE_TOKEN,Accept:'application/vnd.github.raw+json'},signal:AbortSignal.timeout(4000)});
   if(!response.ok)throw Error('Ads audit unavailable');
   return response.json();
 };
 const liveAds=async()=>{
   const customerId=(env.GOOGLE_ADS_CUSTOMER_ID||'').replaceAll('-','');
   if(!/^\d{10}$/.test(customerId))return {status:'setup_required'};
   const auth=new GoogleAuth({
     credentials:JSON.parse(env.GOOGLE_ADS_CREDENTIALS_JSON||env.GA4_CREDENTIALS_JSON),
     scopes:['https://www.googleapis.com/auth/adwords']
   });
   const client=await auth.getClient();
   const url='https://googleads.googleapis.com/v26/customers/'+customerId+'/googleAds:search';
   const search=async(query)=>{
     const rows=[];
     let pageToken;
     do{
       const {data}=await client.request({url,method:'POST',data:{query,pageToken},timeout:4000});
       rows.push(...(data.results||[]));
       pageToken=data.nextPageToken;
     }while(pageToken);
     return rows;
   };
   const [account,campaigns,searchTerms]=await Promise.all([
     search('SELECT customer.currency_code FROM customer'),
     search('SELECT campaign.id, campaign.name, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS'),
     search('SELECT campaign.name, smart_campaign_search_term_view.search_term, metrics.cost_micros, metrics.impressions, metrics.clicks FROM smart_campaign_search_term_view WHERE segments.date DURING LAST_30_DAYS ORDER BY metrics.cost_micros DESC, metrics.clicks DESC').catch(()=>null)
   ]);
   const currency=account[0]?.customer?.currencyCode;
   if(!currency)throw Error('Google Ads currency unavailable');
   const brandedSearchCost=searchTerms?.reduce((sum,row)=>{
     const term=row.smartCampaignSearchTermView.searchTerm;
     return /\bhr[ ._-]*innovate\b/i.test(term)?sum+Number(row.metrics?.costMicros||0):sum;
   },0);
   const termSpend=new Map();
   for(const row of searchTerms||[]){
     const term=row.smartCampaignSearchTermView.searchTerm;
     if(Number(row.metrics?.clicks)>0){
       termSpend.set(term,(termSpend.get(term)||0)+Number(row.metrics?.costMicros||0));
     }
   }
   const topTerms=[...termSpend]
     .sort(([termA,spendA],[termB,spendB])=>spendB-spendA||termA.localeCompare(termB))
     .slice(0,5)
     .map(([term,micros])=>({term,cost:micros/1e6}));
   return {status:'connected',currency,topTerms,brandedSearchSpend:brandedSearchCost==null?null:brandedSearchCost/1e6,searchTerms:searchTerms?.filter(row=>Number(row.metrics?.clicks)>0).slice(0,25).map(row=>({
     term:row.smartCampaignSearchTermView.searchTerm,
     campaign:row.campaign.name,
     cost:Number(row.metrics?.costMicros||0)/1e6,
     impressions:Number(row.metrics?.impressions||0),
     clicks:Number(row.metrics?.clicks||0)
   }))??null,campaigns:campaigns.map(({campaign,metrics})=>({
     name:campaign.name,
     cost:Number(metrics?.costMicros||0)/1e6,
     impressions:Number(metrics?.impressions||0),
     clicks:Number(metrics?.clicks||0),
     conversions:Number(metrics?.conversions||0)
   }))};
 };
 const searchPerformance=async()=>{
   const auth=new GoogleAuth({
     credentials:JSON.parse(env.GA4_CREDENTIALS_JSON),
     scopes:['https://www.googleapis.com/auth/webmasters.readonly']
   });
   const client=await auth.getClient();
   const base='https://www.googleapis.com/webmasters/v3/sites';
   const {data}=await client.request({url:base,timeout:4000});
   const sites=new Set((data.siteEntry||[]).filter(site=>site.permissionLevel!=='siteUnverifiedUser').map(site=>site.siteUrl));
   const property=['sc-domain:hrinnovate.org','https://hrinnovate.org/','https://www.hrinnovate.org/'].find(site=>sites.has(site));
   if(!property)return {status:'setup_required'};
   const pacificToday=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const dateAt=offset=>new Date(Date.parse(pacificToday+'T00:00:00Z')-offset*86400000).toISOString().slice(0,10);
   const current={startDate:dateAt(32),endDate:dateAt(3)};
   const previous={startDate:dateAt(62),endDate:dateAt(33)};
   const query=async(range,options={})=>{
     const response=await client.request({url:base+'/'+encodeURIComponent(property)+'/searchAnalytics/query',method:'POST',data:{...range,type:'web',dataState:'final',...options},timeout:4000});
     return response.data.rows||[];
   };
   const brandFilter=operator=>[{filters:[{dimension:'query',operator,expression:'(?i)hr[ ._-]*innovate'}]}];
   const [totals,prior,queries,pages,branded,nonBranded]=await Promise.all([
     query(current),
     query(previous),
     query(current,{dimensions:['query'],rowLimit:10}),
     query(current,{dimensions:['page'],rowLimit:10}),
     query(current,{dimensionFilterGroups:brandFilter('includingRegex')}),
     query(current,{dimensionFilterGroups:brandFilter('excludingRegex')})
   ]);
   return {status:'connected',property,current,previous,
     totals:totals[0]||null,prior:prior[0]||null,queries,pages,
     branded:branded[0]?.clicks||0,nonBranded:nonBranded[0]?.clicks||0
   };
 };
 const websiteHealth=async()=>{const r=await fetch('https://api.github.com/repos/'+env.FORECAST_ARCHIVE_REPO+'/contents/data/website-health.json',{headers:{Authorization:'Bearer '+env.FORECAST_ARCHIVE_TOKEN,Accept:'application/vnd.github.raw+json'},signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('Website health unavailable');const d=await r.json();return {records:d.records.map(({message_id,...row})=>row)};};
 const [a,f,m,ads,live,seo,wh,cv]=await Promise.allSettled([analytics(),archive(),evaluate(),adsAudit(),liveAds(),searchPerformance(),websiteHealth(),conversions()]);return reply(200,{conversions:cv.status==='fulfilled'?cv.value:{status:'unavailable'},websiteHealth:wh.status==='fulfilled'?wh.value:null,analytics:a.status==='fulfilled'?a.value:null,forecast:f.status==='fulfilled'?f.value:null,searchPerformance:seo.status==='fulfilled'?seo.value:{status:'unavailable'},liveAds:live.status==='fulfilled'?live.value:{status:'unavailable'},adsAudit:ads.status==='fulfilled'?ads.value:null,performance:m.status==='fulfilled'?m.value:null,updatedAt:new Date().toISOString()});
 }catch{return reply(503,{error:'Dashboard service unavailable'})}
};