import {handle} from './in.mjs';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
let log=[];
const secret='a'.repeat(40),env=k=>k.endsWith('ENABLED')?'true':k.endsWith('ACCOUNT_REF')?'123':k.endsWith('WABA_REF')?'456':k==='SUPABASE_URL'?'https://example.invalid':secret;
const mock=async(url,o)=>{log.push(url.split('/').pop());return Response.json(url.endsWith('status_v1')?true:{accepted:1,duplicates:0})};
async function run(channel,data,valid=true){
 log=[];let body=JSON.stringify(data);
 return (await handle(new Request('https://example.invalid/'+channel,{method:'POST',body,headers:{'content-type':'application/json','x-hub-signature-256':'sha256='+createHmac('sha256',secret).update(valid?body:'wrong').digest('hex')}}),env,mock)).status;
}
let timestamp=String(Math.floor(Date.now()/1000)),v={metadata:{phone_number_id:'123'},statuses:[{id:'wamid.mock',recipient_id:'789',timestamp,status:'delivered'}]},data={object:'whatsapp_business_account',entry:[{id:'456',changes:[{field:'messages',value:v}]}]};
assert.equal(await run('whatsapp',data,false),401);assert.equal(log.length,0);
assert.equal(await run('whatsapp',data),200);assert.deepEqual(log,['sm_wa_status_v1']);
v.metadata.phone_number_id='999';await run('whatsapp',data);assert.equal(log.length,0);
v.metadata.phone_number_id='123';data.entry[0].id='999';await run('whatsapp',data);assert.equal(log.length,0);
data.entry[0].id='456';v.messages=[{from:'789',id:'wamid.mock2',timestamp,type:'text',text:{body:'QA'}}];
assert.equal(await run('whatsapp',data),200);assert.deepEqual(log,['sm_live_inbox_ingest_v22','sm_wa_status_v1']);
assert.equal(await run('messenger',{object:'page',entry:[{id:'123',messaging:[{sender:{id:'789'},recipient:{id:'123'},timestamp:Date.now(),message:{mid:'mock',text:'QA'}}]}]}),200);assert.deepEqual(log,['sm_live_inbox_ingest_v22']);
console.log('HMAC, WA, wrong phone/WABA, mixed message and status, Messenger passed')