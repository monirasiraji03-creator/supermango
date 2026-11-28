// Temporary diagnostics only. No raw headers, signatures, payloads, secrets or IDs are logged.
import { handler } from './diagnostic-handler.mjs';
const START='1795897644656', END='1795899444656';
const env=(name:string)=>name==='SM_MESSENGER_TEST_MODE'?'owner_test':
 name==='SM_MESSENGER_TEST_START_MS'?START:
 name==='SM_MESSENGER_TEST_END_MS'?END:Deno.env.get(name);
const ownerFetch=(input:string,init?:RequestInit)=>{
 if(input!=='https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_ingest') throw new Error('UNEXPECTED_TARGET');
 return fetch('https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_owner_ingest',init);
};
const allowed=new Set(['CONFIG_MISSING','CONTENT_TYPE_REJECTED','SIG_ABSENT','SIG_PRESENT','SIG_FORMAT_REJECTED','SIG_FORMAT_OK','BODY_REJECTED','HMAC_REJECTED','HMAC_OK','MODE_CLOSED','OWNER_CONFIG_OR_WINDOW_REJECTED','WINDOW_OK','PAGE_MATCH','OWNER_MATCH','OWNER_PHRASE_REJECTED','PHRASE_MATCH','FILTERED','MULTIPLE_MATCHES_REJECTED','ONE_MATCH','PERSISTENCE_REJECTED','PERSISTENCE_ERROR','RECEIPT_ACCEPTED','DUPLICATE']);
Deno.serve(async req=>{
 const active=req.method==='POST'&&Date.now()>=Number(START)&&Date.now()<Number(END);
 const stages=new Set<string>();
 try{
  const response=await handler(req,env,ownerFetch,()=>Date.now(),(stage:string)=>{if(active&&allowed.has(stage))stages.add(stage)});
  if(active)console.info('SM_OWNER_DIAG status='+response.status+' stages='+[...stages].join(','));
  return response;
 }catch{
  if(active)console.info('SM_OWNER_DIAG status=500 stages=HANDLER_ERROR');
  return new Response('{"error":"HANDLER_ERROR"}',{status:500,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 }
});
