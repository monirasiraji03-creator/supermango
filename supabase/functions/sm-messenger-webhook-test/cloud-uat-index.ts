// Temporary cloud UAT adapter for the dedicated TEST webhook, never for production.
import { handler } from './handler.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
const get=(n:string)=>Deno.env.get(n);
Deno.serve(req=>{
 if(req.method!=='POST')return handler(req,get);
 const ctx=req.headers.get('x-sm-cloud-window')||'';
 const proof=req.headers.get('x-sm-cloud-proof')||'';
 const sig=req.headers.get('x-hub-signature-256')||'';
 const secret=get('SM_MESSENGER_TEST_APP_SECRET')||'';
 if(!/^\d{13}:\d{13}$/.test(ctx)||!/^sha256=[a-f0-9]{64}$/.test(sig)||! /^[a-f0-9]{64}$/.test(proof)||secret.length<32)
   return new Response('{"error":"CLOUD_UAT_ONLY"}',{status:403,headers:{'content-type':'application/json','cache-control':'no-store'}});
 const expected=createHmac('sha256',secret).update('SM-CLOUD-UAT\n'+ctx+'\n'+sig).digest('hex');
 if(!timingSafeEqual(Buffer.from(proof),Buffer.from(expected)))return new Response('{"error":"CLOUD_CONTEXT_DENIED"}',{status:401,headers:{'content-type':'application/json','cache-control':'no-store'}});
 const [start,end]=ctx.split(':');
 return handler(req,(name:string)=>name==='SM_MESSENGER_TEST_MODE'?'owner_test':name==='SM_MESSENGER_TEST_START_MS'?start:name==='SM_MESSENGER_TEST_END_MS'?end:get(name));
});