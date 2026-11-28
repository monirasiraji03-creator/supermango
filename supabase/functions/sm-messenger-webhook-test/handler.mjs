import {Buffer} from 'node:buffer';
import {createHmac,timingSafeEqual} from 'node:crypto';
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
// Verification-only endpoint. No database client, network client, message parsing,
// payload logging, message storage, send API or production release path.
export async function handler(req,env){
 const verify=env('SM_MESSENGER_TEST_VERIFY_TOKEN'),secret=env('SM_MESSENGER_TEST_APP_SECRET');
 if(!valid(verify)||!valid(secret))return json({error:'TEST_CONFIGURATION_REQUIRED'},503);
 if(req.method==='GET'){
  const q=new URL(req.url).searchParams;
  if(['hub.mode','hub.verify_token','hub.challenge'].some(k=>q.getAll(k).length!==1)||q.get('hub.mode')!=='subscribe'||!eq(q.get('hub.verify_token'),verify)||!/^\d{1,128}$/.test(q.get('hub.challenge')||''))return json({error:'VERIFICATION_DENIED'},403);
  return new Response(q.get('hub.challenge'),{status:200,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}})
 }
 if(req.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return json({error:'JSON_REQUIRED'},415);
 const sig=req.headers.get('x-hub-signature-256')||'';if(!/^sha256=[a-f0-9]{64}$/.test(sig))return json({error:'SIGNATURE_REQUIRED'},401);
 let raw;try{raw=await bounded(req)}catch{return json({error:'BODY_REJECTED'},413)}
 const expected='sha256='+createHmac('sha256',secret).update(raw).digest('hex');
 if(!eq(sig,expected))return json({error:'SIGNATURE_INVALID'},401);
 // Deliberately reject even valid signed POSTs. No live subscription until separate approval.
 return json({error:'MESSAGE_PROCESSING_DISABLED',signature_verified:true,test_only:true},403);
}
