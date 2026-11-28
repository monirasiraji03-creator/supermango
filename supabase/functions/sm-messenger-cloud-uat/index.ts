// Test-only cloud runner: authenticated one-shot claim, real signed HTTP, exact replay, close on failure.
import {createHmac} from 'node:crypto';
const HOST='https://zxrysizswqabcuoknxwl.supabase.co';
const PAGE='328899030304755';
const get=(n:string)=>Deno.env.get(n)||'';
const originOK=(o:string)=>/^https:\/\/super-mango-[a-z0-9-]+-monira-team\.vercel\.app$/.test(o);
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin')||'';
 const headers:Record<string,string>={'Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
 if(originOK(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='POST, OPTIONS';headers['Access-Control-Allow-Headers']='authorization, apikey, content-type';}
 const out=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers});
 if(!originOK(origin))return out({error:'PREVIEW_ORIGIN_REQUIRED'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return out({error:'POST_REQUIRED'},405);
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9_.-]{50,8000}$/.test(auth))return out({error:'OWNER_SESSION_REQUIRED'},401);
 const key=get('SM_MESSENGER_TEST_PUBLISHABLE_KEY'),secret=get('SM_MESSENGER_TEST_APP_SECRET'),owner=get('SM_MESSENGER_TEST_OWNER_PSID'),phrase=get('SM_MESSENGER_TEST_PHRASE'),verify=get('SM_MESSENGER_TEST_VERIFY_TOKEN'),ingest=get('SM_MESSENGER_TEST_INGEST_TOKEN');
 if(!key.startsWith('sb_publishable_')||secret.length<32||secret.length>256||verify.length<32||ingest.length<32||!/^\d{5,32}$/.test(owner)||owner===PAGE||!/^SM_OWNER_UAT_[a-f0-9]{32}$/.test(phrase))return out({error:'TEST_CONFIG_REQUIRED'},503);
 // RPC uses the caller's user JWT, not a service role. Database verifies exact owner and active admin, atomically claims.
 async function control(p_op:string,p_run:string|null){
   const r=await fetch(HOST+'/rest/v1/rpc/sm_preview_messenger_cloud_control',{method:'POST',headers:{apikey:key,authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({p_op,p_run}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(!r.ok)throw Error('CONTROL_DENIED_OR_UNAVAILABLE');return await r.json();
 }
 let run:string|null=null,first:null|Record<string,unknown>=null,replay:null|Record<string,unknown>=null,closed=false,receipts:null|number=null,error:string|null=null;
 try{
  const c=await control('claim',null);
  if(typeof c?.run_id!=='string'||!/^[0-9a-f-]{36}$/.test(c.run_id))throw Error('CLAIM_UNCERTAIN');
  run=c.run_id;
  if(c.test_only!==true||c.mid!=='sm-cloud-synthetic-'+run||!Number.isSafeInteger(c.start_ms)||!Number.isSafeInteger(c.end_ms)||c.end_ms<=c.start_ms||c.end_ms-c.start_ms>300000)throw Error('CLAIM_UNCERTAIN');
  const now=Date.now();if(now<c.start_ms||now>=c.end_ms)throw Error('WINDOW_CLOSED');
  const body=JSON.stringify({object:'page',entry:[{id:PAGE,messaging:[{sender:{id:owner},recipient:{id:PAGE},timestamp:now,message:{mid:c.mid,text:phrase}}]}]});
  const sig='sha256='+createHmac('sha256',secret).update(body).digest('hex');
  const window=c.start_ms+':'+c.end_ms;
  const proof=createHmac('sha256',secret).update('SM-CLOUD-UAT\n'+window+'\n'+sig).digest('hex');
  async function send(){
   const r=await fetch(HOST+'/functions/v1/sm-messenger-webhook-test',{method:'POST',headers:{'Content-Type':'application/json','x-hub-signature-256':sig,'x-sm-cloud-window':window,'x-sm-cloud-proof':proof},body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
   const v=await r.json().catch(()=>null);
   return {http:r.status,accepted:v?.accepted??null,duplicates:v?.duplicates??null,test_only:v?.test_only===true};
  }
  first=await send();
  if(first.http!==200||first.accepted!==1||first.duplicates!==0||first.test_only!==true)throw Error('FIRST_RECEIPT_UNVERIFIED_NO_REPLAY');
  replay=await send();
  if(replay.http!==200||replay.accepted!==0||replay.duplicates!==1||replay.test_only!==true)throw Error('REPLAY_UNVERIFIED');
 }catch(e){error=e instanceof Error&&['CONTROL_DENIED_OR_UNAVAILABLE','CLAIM_UNCERTAIN','WINDOW_CLOSED','FIRST_RECEIPT_UNVERIFIED_NO_REPLAY','REPLAY_UNVERIFIED'].includes(e.message)?e.message:'CLOUD_REQUEST_FAILED_NO_RETRY';}
 finally{
  if(run)try{const v=await control('finish',run);closed=v?.closed===true&&v?.test_only===true;receipts=Number.isInteger(v?.receipt_count)?v.receipt_count:null;}catch{error=error||'CLEANUP_UNVERIFIED_EXPIRY_ENFORCED';}
 }
 const pass=!error&&closed&&receipts===1&&first?.accepted===1&&replay?.duplicates===1;
 return out({pass,first,replay,closed,receipt_count:receipts,test_only:true,error:pass?null:error||'VERIFICATION_INCOMPLETE'},pass?200:503);
});