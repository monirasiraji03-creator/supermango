import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
const PAGE='328899030304755', LIMIT=65536;
const out=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const validSecret=x=>typeof x==='string'&&x.length>=32&&x.length<=256;
const validId=x=>typeof x==='string'&&/^\d{5,32}$/.test(x);
async function readLimited(req){
 const len=req.headers.get('content-length');
 if(len!==null&&(!/^\d+$/.test(len)||Number(len)>LIMIT))throw Error('BODY_LIMIT');
 if(!req.body)throw Error('BODY_REQUIRED');
 const r=req.body.getReader();let n=0,parts=[];
 try{while(true){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>LIMIT){await r.cancel();throw Error('BODY_LIMIT')}parts.push(Buffer.from(value))}}finally{r.releaseLock()}
 return Buffer.concat(parts,n);
}
export function parseOwnerMessages(payload,owner,now){
 if(!payload||payload.object!=='page'||!Array.isArray(payload.entry)||payload.entry.length>20)throw Error('INVALID_PAYLOAD');
 const rows=new Map();let ignored=0;
 for(const entry of payload.entry){
  if(!entry||typeof entry!=='object')throw Error('INVALID_ENTRY');
  if(entry.id!==PAGE){ignored++;continue}
  if(!Array.isArray(entry.messaging)||entry.messaging.length>100)throw Error('INVALID_MESSAGING');
  for(const event of entry.messaging){
   if(!event||typeof event!=='object')throw Error('INVALID_EVENT');
   const m=event.message;
   if(!m||m.is_echo===true||event.sender?.id!==owner||event.recipient?.id!==PAGE){ignored++;continue}
   if(typeof m.mid!=='string'||!m.mid.length||m.mid.length>512||!Number.isSafeInteger(event.timestamp)||event.timestamp>now+60000||now-event.timestamp>86400000)throw Error('INVALID_OWNER_MESSAGE');
   if(m.text!==undefined&&typeof m.text!=='string')throw Error('INVALID_MESSAGE');
   const kind=Array.isArray(m.attachments)&&m.attachments.length?'attachment':typeof m.text==='string'?'text':'other';
   const key=createHash('sha256').update(PAGE+'\0'+m.mid).digest('hex');
   rows.set(key,{event_key:key,kind});
   if(rows.size>100)throw Error('EVENT_LIMIT');
  }
 }
 return {rows:[...rows.values()],ignored};
}
// Restricted owner-test callback. No outbound messages, customer text, PSID or raw payload stored.
// Production is denied unconditionally. A separate owner-approved grant and dedicated ingestion
// token must be provisioned before external persistence is possible.
export async function handler(req,env=process.env,fetcher=fetch,clock=()=>Date.now()){
 if(env.VERCEL_ENV!=='preview')return out({error:'PREVIEW_ONLY'},403);
 if(env.MESSENGER_WEBHOOK_MODE!=='owner_test')return out({error:'WEBHOOK_DISABLED'},503);
 if(env.MESSENGER_PAGE_ID!==PAGE||!validId(env.MESSENGER_TEST_SENDER_ID)||env.MESSENGER_TEST_SENDER_ID===PAGE||!validSecret(env.MESSENGER_APP_SECRET)||!validSecret(env.MESSENGER_VERIFY_TOKEN)||!validSecret(env.MESSENGER_INGEST_TOKEN)||typeof env.MESSENGER_SUPABASE_PUBLISHABLE_KEY!=='string'||!env.MESSENGER_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_'))return out({error:'CONFIGURATION_REQUIRED'},503);
 if(req.method==='GET'){
  const q=new URL(req.url).searchParams;
  if(q.getAll('hub.mode').length!==1||q.getAll('hub.verify_token').length!==1||q.getAll('hub.challenge').length!==1||q.get('hub.mode')!=='subscribe'||!equal(q.get('hub.verify_token'),env.MESSENGER_VERIFY_TOKEN)||!/^\d{1,128}$/.test(q.get('hub.challenge')||''))return out({error:'VERIFICATION_DENIED'},403);
  return new Response(q.get('hub.challenge'),{status:200,headers:{'Content-Type':'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(req.method!=='POST')return out({error:'METHOD_NOT_ALLOWED'},405);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return out({error:'JSON_REQUIRED'},415);
 const sig=req.headers.get('x-hub-signature-256')||'';
 if(!/^sha256=[a-f0-9]{64}$/.test(sig))return out({error:'SIGNATURE_REQUIRED'},401);
 let bytes;try{bytes=await readLimited(req)}catch{return out({error:'BODY_REJECTED'},413)}
 const expected='sha256='+createHmac('sha256',env.MESSENGER_APP_SECRET).update(bytes).digest('hex');
 if(!equal(sig,expected))return out({error:'SIGNATURE_INVALID'},401);
 let parsed;try{parsed=parseOwnerMessages(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),env.MESSENGER_TEST_SENDER_ID,clock())}catch{return out({error:'PAYLOAD_REJECTED'},400)}
 if(!parsed.rows.length)return out({accepted:0,ignored:parsed.ignored,test_only:true});
 // Atomic, idempotent database function; a successful response is required before acknowledgment.
 try{
  const r=await fetcher('https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_ingest',{method:'POST',headers:{apikey:env.MESSENGER_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:env.MESSENGER_INGEST_TOKEN,p_rows:parsed.rows}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!r.ok)return out({error:'PERSISTENCE_UNAVAILABLE'},503);
  const v=await r.json();
  if(!v||!Number.isInteger(v.inserted)||!Number.isInteger(v.duplicates)||v.inserted<0||v.duplicates<0||v.inserted+v.duplicates!==parsed.rows.length||v.test_only!==true)return out({error:'PERSISTENCE_UNVERIFIED'},503);
  return out({accepted:v.inserted,duplicates:v.duplicates,ignored:parsed.ignored,test_only:true});
 }catch{return out({error:'PERSISTENCE_UNAVAILABLE'},503)}
}
export default {fetch(req){return handler(req)}};
