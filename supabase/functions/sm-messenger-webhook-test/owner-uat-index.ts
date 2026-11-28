// Temporary owner-only reception UAT. The existing handler retains HMAC,
// Page, sender, phrase, timestamp and payload validation.
import { handler } from './handler.mjs';
const START='1795895948060', END='1795897748060';
const env=(name:string)=>name==='SM_MESSENGER_TEST_MODE'?'owner_test':
 name==='SM_MESSENGER_TEST_START_MS'?START:
 name==='SM_MESSENGER_TEST_END_MS'?END:Deno.env.get(name);
const ownerFetch=(input:string,init?:RequestInit)=>{
 if(input!=='https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_ingest') throw new Error('UNEXPECTED_TARGET');
 return fetch('https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_preview_messenger_owner_ingest',init);
};
Deno.serve(req=>handler(req,env,ownerFetch));
