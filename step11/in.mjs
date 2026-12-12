import {backfillLeadAds,importLeadAds,readLeadChanges} from "./leadgen.mjs";
import {createHmac,timingSafeEqual} from "node:crypto";import {Buffer} from "node:buffer";
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...headers,"Content-Type":"application/json"}});
const same=(a,b)=>{if(typeof a!=="string"||typeof b!=="string")return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const id=x=>typeof x==="string"&&/^[0-9]{1,30}$/.test(x);
const kinds=new Set(["image","audio","video","document","sticker","location"]);
async function readBounded(req){const reader=req.body?.getReader();if(!reader)throw Error("body");let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();throw Error("size")}chunks.push(Buffer.from(value))}return Buffer.concat(chunks)}finally{reader.releaseLock()}}
export async function handle(req,env,fetcher=fetch,now=Date.now){
 const u=new URL(req.url),channel=u.pathname.split("/").filter(Boolean).at(-1);
 if(channel==="leadgen-backfill"){
  if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  const key=env("SUPABASE_SERVICE_ROLE_KEY");
  const backfillKey=env("SM_LIVE_LEADGEN_BACKFILL_KEY");
  const serviceAuthorized=Boolean(key)&&same(req.headers.get("authorization"),"Bearer "+key);
  const backfillAuthorized=/^[a-f0-9]{64}$/.test(backfillKey||"")&&same(req.headers.get("x-sm-backfill-key"),backfillKey);
  if(!serviceAuthorized&&!backfillAuthorized)return json({error:"NOT_AUTHORIZED"},401);
  let ids;
  try{ids=JSON.parse((await readBounded(req)).toString("utf8")).lead_ids}catch{return json({error:"INVALID_BODY"},400)}
  try{return json(await backfillLeadAds(ids,env,fetcher))}catch{return json({error:"LEADGEN_BACKFILL_UNAVAILABLE"},503)}
 }
 if(!["messenger","whatsapp"].includes(channel))return json({error:"NOT_FOUND"},404);
 const prefix=channel==="messenger"?"SM_LIVE_MESSENGER_":"SM_LIVE_WHATSAPP_";
 const secret=env(prefix+"APP_SECRET"),verify=env(prefix+"VERIFY_TOKEN"),account=env(prefix+"ACCOUNT_REF"),waba=env(prefix+"WABA_REF");
 if(!secret||secret.length<16||!verify||verify.length<32||!id(account)||(channel==="whatsapp"&&!id(waba)))return json({error:"CONFIG_REQUIRED"},503);
 if(req.method==="GET"){const q=u.searchParams,c=q.get("hub.challenge");if(q.getAll("hub.mode").length!==1||q.getAll("hub.verify_token").length!==1||q.getAll("hub.challenge").length!==1||q.get("hub.mode")!=="subscribe"||!same(q.get("hub.verify_token"),verify)||!c||!/^\d{1,128}$/.test(c))return json({error:"VERIFICATION_DENIED"},403);return new Response(c,{headers:{...headers,"Content-Type":"text/plain"}})}
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return json({error:"INVALID_CONTENT_TYPE"},415);
 const sig=req.headers.get("x-hub-signature-256")||"";if(!/^sha256=[a-f0-9]{64}$/.test(sig))return json({error:"SIGNATURE_REQUIRED"},401);
 let raw;try{raw=await readBounded(req)}catch{return json({error:"INVALID_BODY"},413)}
 if(!same(sig,"sha256="+createHmac("sha256",secret).update(raw).digest("hex")))return json({error:"INVALID_SIGNATURE"},401);
 let data;try{data=JSON.parse(raw.toString("utf8"))}catch{return json({error:"INVALID_JSON"},400)}
 if(data?.object!==(channel==="messenger"?"page":"whatsapp_business_account")||!Array.isArray(data.entry)||data.entry.length>50)return json({error:"INVALID_OBJECT"},400);
 const rows=[],receipts=[];
 const row=(sender,event_ref,ms,kind,body)=>{if(!id(sender)||sender===account||typeof event_ref!=="string"||!event_ref.length||event_ref.length>512||!Number.isSafeInteger(ms)||ms<now()-7*86400000||ms>now()+300000)throw Error("INVALID_MESSAGE");rows.push({sender,event_ref,occurred_at:new Date(ms).toISOString(),kind,body:kind==="text"&&typeof body==="string"?Array.from(body).slice(0,4000).join(""):null});if(rows.length>50)throw Error("BATCH_LIMIT")};
 try{for(const e of data.entry){if(channel==="messenger"){if(e.id!==account)continue;for(const m of e.messaging||[]){if(!m.message||m.message.is_echo||m.recipient?.id!==account)continue;const x=m.message,type=typeof x.text==="string"?"text":x.attachments?.[0]?.type;row(m.sender?.id,x.mid,m.timestamp,type==="text"?"text":kinds.has(type)?type:"other",x.text)}}else{if(e.id!==waba)continue;for(const c of e.changes||[]){const v=c.value;if(c.field!=="messages"||v?.metadata?.phone_number_id!==account)continue;if(Array.isArray(v.statuses))for(const s of v.statuses){
 if(typeof s?.id==="string"&&s.id.startsWith("wamid.")&&s.id.length<=512&&id(s.recipient_id)&&["sent","failed","delivered","read"].includes(s.status)&&/^\d{10}$/.test(s.timestamp))
 receipts.push({id:s.id,recipient_id:s.recipient_id,status:s.status,timestamp:s.timestamp});
}
for(const m of v.messages||[]){const type=m.type,kind=type==="text"&&typeof m.text?.body==="string"?"text":kinds.has(type)?type:"other";if(typeof m.timestamp!=="string"||!/^\d{1,12}$/.test(m.timestamp))throw Error("INVALID_TIMESTAMP");row(m.from,m.id,Number(m.timestamp)*1000,kind,m.text?.body)}}}}}catch{return json({error:"INVALID_EVENT"},400)}
 const persistLeads=async()=>{
  if(channel!=="messenger")return null;
  const changes=readLeadChanges(data.entry,account);
  return changes.length?await importLeadAds(changes,account,env,fetcher):null;
 };
 const finish=async(accepted,duplicates)=>{
  try{
   if(receipts.length&&channel==="whatsapp"&&env(prefix+"ENABLED")==="true"){
    try{
     const service=env("SUPABASE_SERVICE_ROLE_KEY");
     for(let i=0;i<receipts.length;i+=100){
      const res=await fetcher(env("SUPABASE_URL")+"/rest/v1/rpc/sm_wa_status_v1",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_account:account,p_events:receipts.slice(i,i+100)}),redirect:"error",signal:AbortSignal.timeout(5000)});
      if(!res.ok||await res.json()!==true)throw Error("STATUS");
     }
    }catch{return json({error:"STATUS_UNAVAILABLE"},503)}
   }
   const leads=await persistLeads();
   return json(leads?{accepted,duplicates,leads}:{accepted,duplicates});
  }catch{return json({error:"LEADGEN_UNAVAILABLE"},503)}
 };
 if(!rows.length)return finish(0,0);
 if(env(prefix+"ENABLED")!=="true")return json({error:"INGESTION_DISABLED"},403);
 const base=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY");if(!base||!key)return json({error:"SERVER_CONFIG_REQUIRED"},503);
 try{const r=await fetcher(base+"/rest/v1/rpc/sm_live_inbox_ingest_v22",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_channel:channel,p_account:account,p_rows:rows}),signal:AbortSignal.timeout(8000)});if(!r.ok)return json({error:"PERSISTENCE_UNAVAILABLE"},503);const v=await r.json();if(!Number.isSafeInteger(v.accepted)||!Number.isSafeInteger(v.duplicates)||v.accepted<0||v.duplicates<0||v.accepted+v.duplicates!==rows.length)return json({error:"PERSISTENCE_UNVERIFIED"},503);return finish(v.accepted,v.duplicates)}catch{return json({error:"PERSISTENCE_UNAVAILABLE"},503)}
}
