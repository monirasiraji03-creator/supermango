import {Buffer} from 'node:buffer';
import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
const LIMIT=65536;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(v,status)=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json'}});
const valid=x=>typeof x==='string'&&x.length>=32&&x.length<=256;
function eq(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
async function bounded(req){
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>LIMIT))throw Error();
 if(!req.body)throw Error();const reader=req.body.getReader(),chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMIT){await reader.cancel();throw Error()}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
 return Buffer.concat(chunks,total)
}
const PAGE='328899030304755';
const id=x=>typeof x==='string'&&/^\d{5,32}$/.test(x);
// Owner-only receipt test. No raw payload, sender, message content or outbound messaging.
export async function handler(req,env,fetcher=fetch,clock=()=>Date.now(),trace=()=>{}){
 const verify=env('SM_MESSENGER_TEST_VERIFY_TOKEN'),secret=env('SM_MESSENGER_TEST_APP_SECRET');
 if(!valid(verify)||!valid(secret)){trace('CONFIG_MISSING');return json({error:'TEST_CONFIGURATION_REQUIRED'},503);}
 if(req.method==='GET'){
  const q=new URL(req.url).searchParams;
  if(['hub.mode','hub.verify_token','hub.challenge'].some(k=>q.getAll(k).length!==1)||q.get('hub.mode')!=='subscribe'||!eq(q.get('hub.verify_token'),verify)||!/^\d{1,128}$/.test(q.get('hub.challenge')||''))return json({error:'VERIFICATION_DENIED'},403);
  return new Response(q.get('hub.challenge'),{status:200,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}})
 }
 if(req.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')){trace('CONTENT_TYPE_REJECTED');return json({error:'JSON_REQUIRED'},415);}
 const sig=req.headers.get('x-hub-signature-256')||'';if(!sig){trace('SIG_ABSENT');return json({error:'SIGNATURE_REQUIRED'},401);}trace('SIG_PRESENT');if(!/^sha256=[a-f0-9]{64}$/.test(sig)){trace('SIG_FORMAT_REJECTED');return json({error:'SIGNATURE_REQUIRED'},401);}trace('SIG_FORMAT_OK');
 let raw;try{raw=await bounded(req)}catch{trace('BODY_REJECTED');return json({error:'BODY_REJECTED'},413)}
 const expected='sha256='+createHmac('sha256',secret).update(raw).digest('hex');
 if(!eq(sig,expected)){trace('HMAC_REJECTED');return json({error:'SIGNATURE_INVALID'},401);}trace('HMAC_OK');
 if(env('SM_MESSENGER_TEST_MODE')!=='owner_test'){trace('MODE_CLOSED');return json({error:'MESSAGE_PROCESSING_DISABLED',signature_verified:true,test_only:true},403);}
 const owner=env('SM_MESSENGER_TEST_OWNER_PSID'),phrase=env('SM_MESSENGER_TEST_PHRASE'),token=env('SM_MESSENGER_TEST_INGEST_TOKEN'),key=env('SM_MESSENGER_TEST_PUBLISHABLE_KEY');
 const start=Number(env('SM_MESSENGER_TEST_START_MS')),end=Number(env('SM_MESSENGER_TEST_END_MS')),now=clock();
 if(!id(owner)||owner===PAGE||typeof phrase!=='string'||!/^SM_OWNER_UAT_[a-f0-9]{32}$/.test(phrase)||!valid(token)||typeof key!=='string'||!key.startsWith('sb_publishable_')||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<=start||end-start>1800000||now<start||now>=end){trace('OWNER_CONFIG_OR_WINDOW_REJECTED');return json({error:'OWNER_TEST_CONFIGURATION_OR_WINDOW_REQUIRED'},503);}trace('WINDOW_OK');
 let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{return json({error:'PAYLOAD_REJECTED'},400)}
 if(data?.object!=='page'||!Array.isArray(data.entry)||data.entry.length>20)return json({error:'PAYLOAD_REJECTED'},400);
 const rows=new Map();let count=0;
 for(const entry of data.entry){
  if(entry?.id!==PAGE)continue;trace('PAGE_MATCH');
  if(!Array.isArray(entry.messaging)||entry.messaging.length>100)return json({error:'PAYLOAD_REJECTED'},400);
  for(const e of entry.messaging){
   if(++count>100)return json({error:'PAYLOAD_REJECTED'},400);
   const m=e?.message;
   if(e?.sender?.id!==owner||e?.recipient?.id!==PAGE)continue;trace('OWNER_MATCH');if(!m||m.is_echo!==undefined&&m.is_echo!==false||m.attachments!==undefined||m.quick_reply!==undefined)continue;if(m.text!==phrase){trace('OWNER_PHRASE_REJECTED');continue;}trace('PHRASE_MATCH');
   if(typeof m.mid!=='string'||m.mid.length<1||m.mid.length>512||!Number.isSafeInteger(e.timestamp)||e.timestamp<start||e.timestamp>end||e.timestamp>now+60000)return json({error:'INVALID_OWNER_TEST_EVENT'},400);
   const event_key=createHash('sha256').update(PAGE+'\0'+m.mid).digest('hex');
   rows.set(event_key,{event_key,kind:'text'});
  }
 }
 if(rows.size===0){trace('FILTERED');return json({accepted:0,test_only:true},200);}if(rows.size!==1){trace('MULTIPLE_MATCHES_REJECTED');return json({error:'INVALID_OWNER_TEST_EVENT'},400);}trace('ONE_MATCH');
 // Fixed narrow RPC; no service-role key. Database token and disabled config remain an independent gate.
 try{
  const r=await fetcher('https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_ingest',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_token:token,p_rows:[...rows.values()]}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!r.ok){trace('PERSISTENCE_REJECTED');return json({error:'PERSISTENCE_UNAVAILABLE'},503);}
  const v=await r.json();
  if(!v||!Number.isInteger(v.inserted)||!Number.isInteger(v.duplicates)||v.inserted<0||v.duplicates<0||v.inserted+v.duplicates!==rows.size||v.test_only!==true)return json({error:'PERSISTENCE_UNVERIFIED'},503);
  trace(v.inserted===1?'RECEIPT_ACCEPTED':'DUPLICATE');return json({accepted:v.inserted,duplicates:v.duplicates,test_only:true},200)
 }catch{trace('PERSISTENCE_ERROR');return json({error:'PERSISTENCE_UNAVAILABLE'},503)}
}
